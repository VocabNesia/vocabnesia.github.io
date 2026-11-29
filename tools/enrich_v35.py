#!/usr/bin/env python3
"""Reproducible, conservative lexical enrichment for the VocabNesia V3.5 master.

The script only adds sourced fields. It leaves every V3.4 field, stable ID, and
Indonesian meaning untouched. It requires the licensed source files under
sources/ and rebuilds JSON, CSV, SQLite, the embedded app seed, and an audit.
"""
from __future__ import annotations

import csv
import gzip
import hashlib
import json
import re
import sqlite3
import unicodedata
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOCAB_JSON = ROOT / 'data/vocabulary.json'
VOCAB_CSV = ROOT / 'data/vocabulary.csv'
VOCAB_DB = ROOT / 'data/vocabnesia.sqlite'
INDEX_HTML = ROOT / 'index.html'
AUDIT_JSON = ROOT / 'docs/LEXICAL_ENRICHMENT_AUDIT.json'
OEWN_FILE = ROOT / 'sources/oewn/english-wordnet-2025.xml.gz'
CMU_FILE = ROOT / 'sources/cmudict/cmudict.dict'
OANC_FILE = ROOT / 'sources/lingevo/oanc_collocations.json'

BASE_COLUMNS = [
    'id', 'word', 'part_of_speech', 'meaning_id', 'category_id', 'category_en',
    'category_idn', 'category_tags', 'category_legacy', 'usage_en', 'spelling_variants', 'definition_en',
    'example_en', 'example_id', 'source', 'source_status',
    'legacy_meaning_id', 'legacy_pos',
]
NEW_COLUMNS = [
    'ipa_us', 'ipa_us_variants', 'ipa_uk', 'synonyms_wn', 'antonyms_wn',
    'word_family', 'collocations', 'lexical_provenance', 'lexical_status',
    'cefr', 'cefr_method',
]
POS_TO_WN = {
    'noun': ('n',), 'verb': ('v',), 'phrasal verb': ('v',),
    'adjective': ('a', 's'), 'adverb': ('r',),
}
WN_TO_POS = {'n': 'noun', 'v': 'verb', 'a': 'adjective', 's': 'adjective', 'r': 'adverb'}
OANC_POS = {'noun': 'NOUN', 'verb': 'VERB', 'phrasal verb': 'VERB', 'adjective': 'ADJ', 'adverb': 'ADV'}

VOWELS = {'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'}
ARPABET_IPA = {
    'AA': 'ɑ', 'AE': 'æ', 'AH': 'ʌ', 'AO': 'ɔ', 'AW': 'aʊ', 'AY': 'aɪ',
    'B': 'b', 'CH': 'tʃ', 'D': 'd', 'DH': 'ð', 'EH': 'ɛ', 'ER': 'ɝ',
    'EY': 'eɪ', 'F': 'f', 'G': 'ɡ', 'HH': 'h', 'IH': 'ɪ', 'IY': 'i',
    'JH': 'dʒ', 'K': 'k', 'L': 'l', 'M': 'm', 'N': 'n', 'NG': 'ŋ',
    'OW': 'oʊ', 'OY': 'ɔɪ', 'P': 'p', 'R': 'ɹ', 'S': 's', 'SH': 'ʃ',
    'T': 't', 'TH': 'θ', 'UH': 'ʊ', 'UW': 'u', 'V': 'v', 'W': 'w',
    'Y': 'j', 'Z': 'z', 'ZH': 'ʒ',
}


def norm(value: object) -> str:
    value = unicodedata.normalize('NFKC', str(value or '')).casefold().replace('_', ' ')
    return ' '.join(value.split())


def variants(value: object) -> set[str]:
    key = norm(value)
    if not key:
        return set()
    return {key, key.replace('-', ' '), key.replace(' ', '-')}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def git_blob_sha(path: Path) -> str:
    data = path.read_bytes()
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


def ipa_from_arpabet(pronunciation: str) -> str:
    result: list[str] = []
    for phone in pronunciation.split():
        match = re.fullmatch(r'([A-Z]+)([012])?', phone)
        if not match:
            raise ValueError(f'Unknown CMUdict phoneme: {phone}')
        phoneme, stress = match.groups()
        if phoneme not in ARPABET_IPA:
            raise ValueError(f'Unknown CMUdict phoneme: {phoneme}')
        if phoneme in VOWELS:
            if stress == '1':
                result.append('ˈ')
            elif stress == '2':
                result.append('ˌ')
        if phoneme == 'AH' and stress == '0':
            result.append('ə')
        elif phoneme == 'ER' and stress == '0':
            result.append('ɚ')
        else:
            result.append(ARPABET_IPA[phoneme])
    return '/' + ''.join(result) + '/'


def load_cmudict() -> dict[str, list[str]]:
    result: dict[str, list[str]] = defaultdict(list)
    with CMU_FILE.open(encoding='utf-8') as stream:
        for line_no, line in enumerate(stream, 1):
            parts = line.split('#', 1)[0].strip().split()
            if len(parts) < 2:
                continue
            spelling = re.sub(r'\(\d+\)$', '', parts[0]).casefold()
            try:
                pronunciation = ipa_from_arpabet(' '.join(parts[1:]))
            except ValueError as exc:
                raise ValueError(f'{CMU_FILE}:{line_no}: {exc}') from exc
            if pronunciation not in result[spelling]:
                result[spelling].append(pronunciation)
    return result


class OpenEnglishWordNet:
    def __init__(self, path: Path):
        self.senses: dict[str, dict] = {}
        self.by_lemma_pos: dict[tuple[str, str], list[str]] = defaultdict(list)
        self.synsets: dict[str, dict] = {}
        self.members: dict[str, list[dict]] = defaultdict(list)
        self.sense_relations: dict[str, list[tuple[str, str]]] = defaultdict(list)
        stack: list[ET.Element] = []
        with gzip.open(path, 'rb') as stream:
            for event, elem in ET.iterparse(stream, events=('start', 'end')):
                tag = elem.tag.split('}')[-1]
                if event == 'start':
                    stack.append(elem)
                    continue
                if tag == 'LexicalEntry':
                    lemma = elem.find('Lemma')
                    if lemma is not None:
                        written = lemma.get('writtenForm', '')
                        pos = WN_TO_POS.get(lemma.get('partOfSpeech', ''))
                        if written and pos:
                            for sense in elem.findall('Sense'):
                                sense_id = sense.get('id')
                                synset_id = sense.get('synset')
                                if not sense_id or not synset_id:
                                    continue
                                record = {'lemma': written.replace('_', ' '), 'pos': pos, 'synset': synset_id}
                                self.senses[sense_id] = record
                                self.by_lemma_pos[(norm(written), pos)].append(sense_id)
                                for relation in sense.findall('SenseRelation'):
                                    relation_type = relation.get('relType', '')
                                    target = relation.get('target', '')
                                    if relation_type in {'antonym', 'derivation'} and target:
                                        self.sense_relations[sense_id].append((relation_type, target))
                elif tag == 'Synset':
                    synset_id = elem.get('id')
                    raw_pos = elem.get('partOfSpeech', '')
                    pos = WN_TO_POS.get(raw_pos)
                    if synset_id:
                        self.synsets[synset_id] = {'pos': pos}
                if tag in {'LexicalEntry', 'Synset'}:
                    if len(stack) > 1:
                        stack[-2].remove(elem)
                    elem.clear()
                stack.pop()
        for sense_id, record in self.senses.items():
            self.members[record['synset']].append({**record, 'sense_id': sense_id})

    def candidates(self, word: dict) -> tuple[list[str], str]:
        pos = word.get('part_of_speech', '')
        wn_pos = POS_TO_WN.get(pos, ())
        if not wn_pos:
            return [], 'unsupported_pos'
        keys: set[str] = set()
        for form in [word.get('word', ''), *(word.get('spelling_variants') or [])]:
            keys.update(variants(form))
        senses: set[str] = set()
        for key in keys:
            for candidate_pos in wn_pos:
                mapped_pos = WN_TO_POS[candidate_pos]
                senses.update(self.by_lemma_pos.get((key, mapped_pos), []))
        if not senses:
            return [], 'no_exact_pos_match'
        synset_ids = sorted({self.senses[sense_id]['synset'] for sense_id in senses})
        if len(synset_ids) > 1:
            return sorted(senses), 'ambiguous_senses'
        return sorted(senses), 'unique_synset'

    def relations(self, word: dict, sense_ids: list[str]) -> tuple[list[dict], list[dict], list[dict], str | None]:
        synset_ids = sorted({self.senses[sense_id]['synset'] for sense_id in sense_ids})
        if len(synset_ids) != 1:
            return [], [], [], None
        synset_id = synset_ids[0]
        head_keys = set().union(*(variants(x) for x in [word.get('word', ''), *(word.get('spelling_variants') or [])]))
        synonyms, antonyms, family = [], [], []
        seen_synonyms: set[str] = set()
        for member in self.members.get(synset_id, []):
            key = norm(member['lemma'])
            if member['pos'] != word.get('part_of_speech') or key in head_keys or key in seen_synonyms:
                continue
            seen_synonyms.add(key)
            synonyms.append({'word': member['lemma'], 'part_of_speech': member['pos'], 'synset_id': synset_id})
        seen_antonyms: set[str] = set()
        seen_family: set[tuple[str, str]] = set()
        for sense_id in sense_ids:
            if self.senses[sense_id]['synset'] != synset_id:
                continue
            for relation_type, target_id in self.sense_relations.get(sense_id, []):
                target = self.senses.get(target_id)
                if not target:
                    continue
                target_key = norm(target['lemma'])
                if target_key in head_keys:
                    continue
                if relation_type == 'antonym':
                    if target['pos'] != word.get('part_of_speech') or target_key in seen_antonyms:
                        continue
                    seen_antonyms.add(target_key)
                    antonyms.append({'word': target['lemma'], 'part_of_speech': target['pos'],
                                     'source_sense_id': sense_id, 'target_sense_id': target_id})
                elif relation_type == 'derivation':
                    pair = (target_key, target['pos'])
                    if pair in seen_family:
                        continue
                    seen_family.add(pair)
                    family.append({'word': target['lemma'], 'part_of_speech': target['pos'],
                                   'relation': 'derivation', 'source_sense_id': sense_id,
                                   'target_sense_id': target_id})
        synonyms.sort(key=lambda x: norm(x['word']))
        antonyms.sort(key=lambda x: norm(x['word']))
        family.sort(key=lambda x: (norm(x['word']), x['part_of_speech']))
        return synonyms[:30], antonyms[:20], family[:30], synset_id


def load_oanc() -> tuple[dict, dict]:
    raw = json.loads(OANC_FILE.read_text(encoding='utf-8'))
    entries = raw.get('entries')
    if not isinstance(entries, dict):
        raise ValueError('Lingevo OANC file has no entries object.')
    normalized = {norm(key): value for key, value in entries.items()}
    return normalized, raw.get('meta') or {}


def get_ipa(word: dict, cmu: dict[str, list[str]]) -> list[str]:
    for form in [word.get('word', ''), *(word.get('spelling_variants') or [])]:
        for key in sorted(variants(form)):
            if key in cmu:
                return cmu[key][:5]
    return []


def get_collocations(word: dict, entries: dict) -> list[dict]:
    pos = OANC_POS.get(word.get('part_of_speech', ''))
    if not pos:
        return []
    entry = None
    for form in [word.get('word', ''), *(word.get('spelling_variants') or [])]:
        for key in sorted(variants(form)):
            if key in entries and isinstance(entries[key], dict) and pos in entries[key]:
                entry = entries[key][pos]
                break
        if entry is not None:
            break
    if not isinstance(entry, dict):
        return []
    candidates = []
    for relation, partners in entry.items():
        if relation == 'freq' or not isinstance(partners, list):
            continue
        for record in partners:
            if not isinstance(record, list) or len(record) < 3:
                continue
            partner, count, score = record[:3]
            if not isinstance(partner, str) or norm(partner) == norm(word['word']):
                continue
            try:
                count, score = int(count), float(score)
            except (ValueError, TypeError):
                continue
            candidates.append({'partner': partner, 'relation': relation, 'count': count,
                               'logDice': score, 'source': 'Lingevo OANC word partners'})
    candidates.sort(key=lambda x: (-x['logDice'], -x['count'], x['relation'], norm(x['partner'])))
    unique, seen = [], set()
    for item in candidates:
        key = (norm(item['partner']), item['relation'])
        if key in seen:
            continue
        seen.add(key)
        unique.append(item)
        if len(unique) == 5:
            break
    return unique


def compact(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def json_cell(value: object) -> str:
    return compact(value) if isinstance(value, (list, dict)) else str(value or '')


def enrich(words: list[dict], cmu: dict, wordnet: OpenEnglishWordNet,
           collocation_entries: dict, hashes: dict) -> tuple[list[dict], dict, list[dict]]:
    output, entry_audit = [], []
    for word in words:
        enriched = dict(word)
        pronunciations = get_ipa(word, cmu)
        sense_ids, wn_status = wordnet.candidates(word)
        if wn_status == 'unique_synset':
            synonyms, antonyms, family, synset_id = wordnet.relations(word, sense_ids)
        else:
            synonyms, antonyms, family, synset_id = [], [], [], None
        collocations = get_collocations(word, collocation_entries)

        statuses = {
            'ipa_us': 'converted_from_cmudict' if pronunciations else 'not_in_cmudict',
            'ipa_uk': 'not_provided_by_cmudict',
            'synonyms_wn': 'unique_synset' if wn_status == 'unique_synset' else wn_status,
            'antonyms_wn': ('direct_antonym_found' if antonyms else 'no_direct_antonym')
                if wn_status == 'unique_synset' else wn_status,
            'word_family': ('direct_derivation_found' if family else 'no_direct_derivation')
                if wn_status == 'unique_synset' else wn_status,
            'collocations': 'oanc_match' if collocations else 'no_oanc_word_pos_match',
        }
        provenance = {}
        if pronunciations:
            provenance['ipa_us'] = {
                'dataset': 'CMU Pronouncing Dictionary (CMUdict)',
                'source_url': 'https://github.com/cmusphinx/cmudict/blob/master/cmudict.dict',
                'source_blob_sha': hashes['cmudict_git_blob_sha'],
                'license': 'BSD-3-Clause; full notice in sources/cmudict/LICENSE',
                'method': 'Deterministic CMU ARPAbet-to-IPA conversion; US rhotic symbols',
                'conversion_status': 'converted_not_original_ipa',
            }
        if synset_id:
            common = {
                'dataset': 'Open English WordNet', 'version': '2025',
                'source_url': 'https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition',
                'source_file_sha256': hashes['oewn_sha256'], 'license': 'CC BY 4.0',
                'synset_id': synset_id,
            }
            if synonyms:
                provenance['synonyms_wn'] = dict(common)
            if antonyms:
                provenance['antonyms_wn'] = dict(common)
            if family:
                provenance['word_family'] = dict(common)
        if collocations:
            provenance['collocations'] = {
                'dataset': 'Lingevo word partners derived from the Open American National Corpus (OANC)',
                'source_url': 'https://lingevo.com/resources/',
                'source_file_sha256': hashes['oanc_sha256'],
                'license': 'OANC permits unrestricted redistribution including commercial use; credit Lingevo and OANC',
                'method': 'Corpus-derived POS/dependency partners ranked by logDice; not hand-checked',
            }

        derived = {
            'ipa_us': pronunciations[0] if pronunciations else '',
            'ipa_us_variants': pronunciations,
            'ipa_uk': '',
            'synonyms_wn': synonyms,
            'antonyms_wn': antonyms,
            'word_family': family,
            'collocations': collocations,
            'lexical_provenance': provenance,
            'lexical_status': statuses,
        }
        # Re-running the pipeline refreshes only previously generated fields.
        # Existing manually supplied values survive unless this pipeline owns them.
        existing_provenance = word.get('lexical_provenance') if isinstance(word.get('lexical_provenance'), dict) else {}
        for key, value in derived.items():
            if key not in word or key in existing_provenance or key == 'lexical_status' and 'lexical_status' in existing_provenance:
                enriched[key] = value
        output.append(enriched)
        entry_audit.append({
            'id': word['id'], 'word': word['word'], 'part_of_speech': word['part_of_speech'],
            'ipa_us_status': statuses['ipa_us'], 'wordnet_status': wn_status,
            'wordnet_synset_ids': sorted({wordnet.senses[s]['synset'] for s in sense_ids}),
            'synonyms_count': len(synonyms), 'antonyms_count': len(antonyms),
            'word_family_count': len(family), 'collocations_count': len(collocations),
        })
    counts = {
        'entries': len(words),
        'ipa_us': sum(bool(w['ipa_us']) for w in output),
        'ipa_uk': sum(bool(w['ipa_uk']) for w in output),
        'wordnet_unique_synset': sum(x['wordnet_status'] == 'unique_synset' for x in entry_audit),
        'wordnet_ambiguous_senses': sum(x['wordnet_status'] == 'ambiguous_senses' for x in entry_audit),
        'wordnet_no_exact_pos_match': sum(x['wordnet_status'] == 'no_exact_pos_match' for x in entry_audit),
        'wordnet_unsupported_pos': sum(x['wordnet_status'] == 'unsupported_pos' for x in entry_audit),
        'synonyms_wn': sum(bool(w['synonyms_wn']) for w in output),
        'antonyms_wn': sum(bool(w['antonyms_wn']) for w in output),
        'word_family': sum(bool(w['word_family']) for w in output),
        'collocations': sum(bool(w['collocations']) for w in output),
    }
    return output, counts, entry_audit


def update_sqlite(words: list[dict]) -> None:
    with sqlite3.connect(VOCAB_DB) as db:
        columns = {row[1] for row in db.execute('PRAGMA table_info(vocabulary)')}
        definitions = {
            'category_tags': "TEXT NOT NULL DEFAULT '[]'", 'category_legacy': "TEXT NOT NULL DEFAULT '{}'",
            'ipa_us': "TEXT NOT NULL DEFAULT ''", 'ipa_us_variants': "TEXT NOT NULL DEFAULT '[]'",
            'ipa_uk': "TEXT NOT NULL DEFAULT ''", 'synonyms_wn': "TEXT NOT NULL DEFAULT '[]'",
            'antonyms_wn': "TEXT NOT NULL DEFAULT '[]'", 'word_family': "TEXT NOT NULL DEFAULT '[]'",
            'collocations': "TEXT NOT NULL DEFAULT '[]'", 'lexical_provenance': "TEXT NOT NULL DEFAULT '{}'",
            'lexical_status': "TEXT NOT NULL DEFAULT '{}'",
            'cefr': "TEXT NOT NULL DEFAULT ''", 'cefr_method': "TEXT NOT NULL DEFAULT ''",
        }
        for column, definition in definitions.items():
            if column not in columns:
                db.execute(f'ALTER TABLE vocabulary ADD COLUMN {column} {definition}')
        for word in words:
            db.execute(
                'UPDATE vocabulary SET category_id=?, category_tags=?, category_legacy=?, ipa_us=?, ipa_us_variants=?, ipa_uk=?, synonyms_wn=?, '
                'antonyms_wn=?, word_family=?, collocations=?, lexical_provenance=?, lexical_status=?, cefr=?, cefr_method=? WHERE id=?',
                (word['category_id'], json_cell(word['category_tags']), json_cell(word['category_legacy'])) + tuple(json_cell(word.get(key, '')) for key in NEW_COLUMNS) + (word['id'],),
            )
        integrity = db.execute('PRAGMA integrity_check').fetchone()[0]
        if integrity != 'ok':
            raise RuntimeError(f'SQLite integrity_check failed: {integrity}')
        rows = db.execute('SELECT COUNT(*) FROM vocabulary').fetchone()[0]
        if rows != len(words):
            raise RuntimeError(f'SQLite row count changed unexpectedly: {rows} != {len(words)}')


def update_csv(words: list[dict]) -> None:
    fields = BASE_COLUMNS + NEW_COLUMNS
    with VOCAB_CSV.open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        for word in words:
            writer.writerow({field: json_cell(word.get(field, [] if field in {'ipa_us_variants','synonyms_wn','antonyms_wn','word_family','collocations'} else {} if field in {'lexical_provenance','lexical_status'} else '')) for field in fields})


def update_embedded_seed(words: list[dict]) -> None:
    raw = INDEX_HTML.read_text(encoding='utf-8')
    marker = '<script id="seed" type="application/json">'
    start = raw.index(marker) + len(marker)
    end = raw.index('</script>', start)
    encoded = json.dumps(words, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    INDEX_HTML.write_text(raw[:start] + encoded + raw[end:], encoding='utf-8')


def main() -> None:
    for path in (VOCAB_JSON, VOCAB_CSV, VOCAB_DB, INDEX_HTML, OEWN_FILE, CMU_FILE, OANC_FILE):
        if not path.is_file():
            raise FileNotFoundError(path)
    original = json.loads(VOCAB_JSON.read_text(encoding='utf-8'))
    if not isinstance(original, list) or len(original) != 3064:
        raise ValueError(f'Expected the 3,064-entry V3.4 master; found {len(original) if isinstance(original, list) else "non-list"}.')
    original_ids = [word['id'] for word in original]
    if len(set(original_ids)) != 3064 or len({norm(word['word']) for word in original}) != 3064:
        raise ValueError('Input master has duplicate IDs or normalized headwords.')
    protected = {word['id']: {key: word.get(key) for key in BASE_COLUMNS + ['cefr', 'cefr_method']} for word in original}
    before_sha = sha256(VOCAB_JSON)
    cmu = load_cmudict()
    wordnet = OpenEnglishWordNet(OEWN_FILE)
    collocations, oanc_meta = load_oanc()
    hashes = {
        'oewn_sha256': sha256(OEWN_FILE), 'cmudict_git_blob_sha': git_blob_sha(CMU_FILE),
        'cmudict_sha256': sha256(CMU_FILE), 'oanc_sha256': sha256(OANC_FILE),
    }
    enriched, coverage, entry_audit = enrich(original, cmu, wordnet, collocations, hashes)
    if [word['id'] for word in enriched] != original_ids:
        raise AssertionError('Stable ID order changed.')
    for word in enriched:
        if {key: word.get(key) for key in BASE_COLUMNS + ['cefr', 'cefr_method']} != protected[word['id']]:
            raise AssertionError(f'Protected V3.4 fields changed for {word["id"]}.')
    if len(enriched) != 3064:
        raise AssertionError('Entry count changed.')

    VOCAB_JSON.write_text(json.dumps(enriched, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    update_csv(enriched)
    update_sqlite(enriched)
    update_embedded_seed(enriched)
    audit = {
        'product': 'VocabNesia V3.5', 'generated_at_utc': datetime.now(timezone.utc).isoformat(),
        'baseline': {'version': 'V3.4', 'entries': len(original), 'vocabulary_json_sha256_before': before_sha},
        'invariants': {
            'stable_ids_preserved': True, 'entry_order_preserved': True,
            'meaning_id_preserved': True, 'legacy_source_fields_preserved': True,
            'category_pos_usage_and_examples_preserved': True, 'sqlite_integrity_check': 'ok',
        },
        'sources': {
            'oewn': {'name': 'Open English WordNet', 'version': '2025',
                     'url': 'https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition',
                     'license': 'CC BY 4.0', 'file': str(OEWN_FILE.relative_to(ROOT)), 'sha256': hashes['oewn_sha256']},
            'cmudict': {'name': 'CMU Pronouncing Dictionary', 'revision': 'cmusphinx/cmudict master at capture time',
                        'url': 'https://github.com/cmusphinx/cmudict', 'license': 'BSD-3-Clause',
                        'file': str(CMU_FILE.relative_to(ROOT)), 'git_blob_sha': hashes['cmudict_git_blob_sha'],
                        'sha256': hashes['cmudict_sha256'], 'ipa_method': 'ARPAbet-to-IPA conversion; US only'},
            'collocations': {'name': 'Lingevo OANC word partners', 'captured_at': '2026-11-28',
                             'url': 'https://lingevo.com/resources/',
                             'upstream_corpus': 'Open American National Corpus (OANC)',
                             'license': 'OANC permits unrestricted redistribution, including commercial use; credit Lingevo and OANC',
                             'method': (oanc_meta.get('measure') or 'Corpus-derived word partners ranked by logDice'),
                             'limitations': oanc_meta.get('note'), 'file': str(OANC_FILE.relative_to(ROOT)),
                             'sha256': hashes['oanc_sha256']},
        },
        'coverage': coverage,
        'rules': [
            'WordNet relations are emitted only when exact headword/spelling-variant and part-of-speech matching resolves to one synset.',
            'No antonym is inferred; only direct OEWN SenseRelation antonym links are included.',
            'Word family includes only direct OEWN SenseRelation derivation links for a unique synset.',
            'No result is left empty and status-coded; missing data are not replaced with guesses.',
            'CMUdict pronunciations are US ARPAbet transcriptions converted to IPA, not original IPA or British IPA.',
            'OANC/Lingevo word partners are automatically tagged corpus statistics and have not been editorially reviewed.',
        ],
        'entries': entry_audit,
    }
    AUDIT_JSON.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'entries': len(enriched), 'coverage': coverage, 'sources': hashes,
                      'audit': str(AUDIT_JSON.relative_to(ROOT))}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
