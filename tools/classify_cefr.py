#!/usr/bin/env python3
"""Apply source-backed and explicitly estimated CEFR levels to the master list.

Direct matches use CEFR-J 1.5 and the Octanove C1/C2 profile. Unmatched entries
receive a reproducible, indicative estimate from OANC frequency neighbours or
conservative lexical-complexity rules. The method is saved per vocabulary row.
"""
from __future__ import annotations

import collections
import csv
import json
import math
import re
import sqlite3
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOCAB_JSON = ROOT / 'data/vocabulary.json'
VOCAB_CSV = ROOT / 'data/vocabulary.csv'
VOCAB_DB = ROOT / 'data/vocabnesia.sqlite'
INDEX_HTML = ROOT / 'index.html'
MANIFEST = ROOT / 'data/cefr-classification.csv'
CEFRJ = ROOT / 'sources/cefr/cefrj-vocabulary-profile-1.5.csv'
OCTANOVE = ROOT / 'sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv'
OANC = ROOT / 'sources/lingevo/oanc_collocations.json'
LEVELS = ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
RANK = {level: index for index, level in enumerate(LEVELS)}
LEVEL_NAMES = {
    'A1': 'Beginner', 'A2': 'Elementary', 'B1': 'Intermediate',
    'B2': 'Upper Intermediate', 'C1': 'Advanced', 'C2': 'Proficient',
}
BASE_COLUMNS = [
    'id', 'word', 'part_of_speech', 'meaning_id', 'category_id', 'category_en',
    'category_idn', 'category_tags', 'category_legacy', 'usage_en',
    'spelling_variants', 'definition_en', 'example_en', 'example_id',
    'source', 'source_status', 'legacy_meaning_id', 'legacy_pos', 'ipa_us',
    'ipa_us_variants', 'ipa_uk', 'synonyms_wn', 'antonyms_wn', 'word_family',
    'collocations', 'lexical_provenance', 'lexical_status',
]
CEFR_COLUMNS = ['cefr', 'cefr_method']
POS_ALIASES = {
    'adj': 'adjective', 'adv': 'adverb', 'phrasal verb': 'verb',
    'modal auxiliary': 'verb', 'be-verb': 'verb', 'do-verb': 'verb',
    'have-verb': 'verb', 'infinitive-to': 'verb', 'vern': 'verb',
}
OANC_POS = {
    'noun': 'NOUN', 'verb': 'VERB', 'phrasal verb': 'VERB',
    'adjective': 'ADJ', 'adverb': 'ADV',
}
STOP = {
    'a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'by',
    'for', 'from', 'with', 'as', 'that', 'this', 'is', 'be', 'are', 'was',
    'were', 'over', 'under', 'up', 'down', 'off', 'out', 'into', 'about',
    'than', 'after', 'before',
}
C1_SUFFIX = (
    'ization', 'isation', 'ability', 'ibility', 'ology', 'onomy', 'phobia',
    'philia', 'ography', 'ological', 'aceous', 'escence', 'tious', 'uous',
)


def norm(value: object) -> str:
    value = unicodedata.normalize('NFKC', str(value or '')).casefold()
    value = value.replace('’', "'").replace('_', ' ')
    return ' '.join(value.split())


def forms(value: object) -> set[str]:
    key = norm(value)
    return {key, key.replace('-', ' '), key.replace(' ', '-')} if key else set()


def poskey(value: object) -> str:
    key = norm(value)
    return POS_ALIASES.get(key, key)


def read_profiles() -> tuple[dict, dict]:
    by_word_pos: dict[tuple[str, str], list[tuple[int, str]]] = collections.defaultdict(list)
    by_word: dict[str, list[tuple[int, str, str]]] = collections.defaultdict(list)
    for path, provider in ((CEFRJ, 'CEFR-J 1.5'), (OCTANOVE, 'Octanove 1.0')):
        with path.open(encoding='utf-8-sig', newline='') as stream:
            for row in csv.DictReader(stream):
                level = str(row.get('CEFR', '')).upper().strip()
                if level not in RANK:
                    continue
                pos = poskey(row.get('pos', ''))
                for headword in str(row.get('headword', '')).split('/'):
                    for key in forms(headword):
                        by_word_pos[(key, pos)].append((RANK[level], provider))
                        by_word[key].append((RANK[level], provider, pos))
    return by_word_pos, by_word


def lookup(word: object, pos: object, by_word_pos: dict, by_word: dict,
           allow_pos_fallback: bool = True):
    exact = [item for key in forms(word) for item in by_word_pos.get((key, poskey(pos)), [])]
    if exact:
        rank, provider = min(exact, key=lambda item: (item[0], item[1]))
        return rank, f'source:{provider}; word+POS match'
    if not allow_pos_fallback:
        return None
    fallback = [item for key in forms(word) for item in by_word.get(key, [])]
    if fallback:
        rank, provider, _ = min(fallback, key=lambda item: (item[0], item[1], item[2]))
        return rank, f'source:{provider}; headword match, POS differs'
    return None


def frequency(word: object, pos: object, oanc: dict) -> int:
    record = next((oanc[key] for key in forms(word) if key in oanc), None)
    if not record:
        return 0
    wanted = OANC_POS.get(poskey(pos))
    if wanted:
        return int(record.get(wanted, {}).get('freq', 0))
    return sum(int(item.get('freq', 0)) for item in record.values())


def train_neighbours(words: list[dict], by_word_pos: dict, by_word: dict, oanc: dict):
    train = []
    for word in words:
        match = lookup(word['word'], word.get('part_of_speech'), by_word_pos, by_word)
        count = frequency(word['word'], word.get('part_of_speech'), oanc)
        if match and count:
            train.append((match[0], count, len(norm(word['word'])), poskey(word.get('part_of_speech'))))
    return train


def knn(word: object, pos: object, count: int, train: list[tuple]) -> int:
    target = poskey(pos)
    candidates = [item for item in train if item[3] == target]
    if len(candidates) < 10:
        candidates = train
    if not candidates:
        return RANK['B2']
    x = math.log1p(count)
    neighbors = sorted(
        candidates,
        key=lambda item: abs(math.log1p(item[1]) - x) + 0.04 * abs(item[2] - len(norm(word))),
    )[:25]
    weights = [1 / (0.3 + abs(math.log1p(item[1]) - x) + 0.04 * abs(item[2] - len(norm(word)))) for item in neighbors]
    estimate = sum(item[0] * weight for item, weight in zip(neighbors, weights)) / sum(weights)
    return max(RANK['B1'], min(RANK['C1'], round(estimate + 0.15)))


def estimate(word: object, pos: object, train: list[tuple], oanc: dict,
             by_word_pos: dict, by_word: dict) -> tuple[int, str]:
    count = frequency(word, pos, oanc)
    if count:
        return knn(word, pos, count, train), 'estimate:OANC frequency-neighbour model'
    key = norm(word)
    tokens = [token for token in re.findall(r"[a-z]+(?:'[a-z]+)?", key) if token not in STOP]
    if poskey(pos) == 'phrase' or len(tokens) > 1:
        component_levels = []
        for token in tokens:
            match = lookup(token, None, by_word_pos, by_word)
            if match:
                component_levels.append(match[0])
                continue
            count = frequency(token, 'noun', oanc) or frequency(token, 'verb', oanc) or frequency(token, 'adjective', oanc)
            if count:
                component_levels.append(knn(token, 'noun', count, train))
            else:
                component_levels.append(RANK['C1'] if len(token) >= 9 or token.endswith(C1_SUFFIX) else RANK['B2'])
        result = max(component_levels, default=RANK['B2'])
        if key in {
            'in contrast', 'in particular', 'in spite of', 'on the other hand',
            'in terms of', 'as a result', 'for instance', 'in addition',
        }:
            result = max(result, RANK['B2'])
        return max(RANK['B1'], min(RANK['C1'], result + 1)), 'estimate:phrase components and lexical complexity'
    if key.endswith(C1_SUFFIX) or len(key) >= 12:
        return RANK['C1'], 'estimate:derivational morphology and lexical complexity'
    if len(key) >= 9:
        return RANK['C1'], 'estimate:word length and lexical complexity'
    return RANK['B2'], 'estimate:lexical complexity and IELTS vocabulary context'


def compact(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')) if isinstance(value, (dict, list)) else str(value or '')


def update_csv(words: list[dict]) -> None:
    fields = BASE_COLUMNS + CEFR_COLUMNS
    with VOCAB_CSV.open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        for word in words:
            writer.writerow({field: compact(word.get(field, [] if field in {
                'ipa_us_variants', 'synonyms_wn', 'antonyms_wn', 'word_family', 'collocations',
            } else {} if field in {'category_legacy', 'lexical_provenance', 'lexical_status'} else '')) for field in fields})


def update_sqlite(words: list[dict]) -> None:
    with sqlite3.connect(VOCAB_DB) as db:
        columns = {row[1] for row in db.execute('PRAGMA table_info(vocabulary)')}
        for column in CEFR_COLUMNS:
            if column not in columns:
                db.execute(f"ALTER TABLE vocabulary ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        db.executemany(
            'UPDATE vocabulary SET cefr=?, cefr_method=? WHERE id=?',
            [(word['cefr'], word['cefr_method'], word['id']) for word in words],
        )
        if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('SQLite integrity_check failed.')
        if db.execute('SELECT COUNT(*) FROM vocabulary').fetchone()[0] != len(words):
            raise RuntimeError('SQLite row count changed unexpectedly.')


def update_embedded_seed(words: list[dict]) -> None:
    raw = INDEX_HTML.read_text(encoding='utf-8')
    marker = '<script id="seed" type="application/json">'
    start = raw.index(marker) + len(marker)
    end = raw.index('</script>', start)
    embedded = json.loads(raw[start:end])
    lookup_by_id = {word['id']: word for word in words}
    if len(embedded) != len(words):
        raise RuntimeError('Embedded seed and master JSON counts do not match.')
    for old in embedded:
        master = lookup_by_id.get(old['id'])
        if not master or norm(old['word']) != norm(master['word']):
            raise RuntimeError(f"Embedded seed mismatch for {old.get('id')}.")
        old.update({key: master[key] for key in CEFR_COLUMNS})
    encoded = json.dumps(embedded, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    INDEX_HTML.write_text(raw[:start] + encoded + raw[end:], encoding='utf-8')


def main() -> None:
    words = json.loads(VOCAB_JSON.read_text(encoding='utf-8'))
    if not isinstance(words, list) or len(words) != 3064:
        raise ValueError(f'Expected exactly 3,064 seed entries; got {len(words) if isinstance(words, list) else "non-list"}.')
    ids = [word['id'] for word in words]
    if len(set(ids)) != len(words):
        raise ValueError('Duplicate vocabulary IDs found.')
    before = {
        word['id']: {key: value for key, value in word.items() if key not in CEFR_COLUMNS}
        for word in words
    }
    by_word_pos, by_word = read_profiles()
    oanc = json.loads(OANC.read_text(encoding='utf-8'))['entries']
    train = train_neighbours(words, by_word_pos, by_word, oanc)
    for word in words:
        existing_level = str(word.get('cefr') or '').upper()
        existing_method = str(word.get('cefr_method') or '')
        if existing_level in RANK and existing_method and not existing_method.startswith(('source:', 'estimate:')):
            continue
        match = lookup(word['word'], word.get('part_of_speech'), by_word_pos, by_word, False)
        matched_variant = False
        if not match:
            for variant in word.get('spelling_variants') or []:
                match = lookup(variant, word.get('part_of_speech'), by_word_pos, by_word, False)
                if match:
                    matched_variant = True
                    break
        if not match:
            match = lookup(word['word'], word.get('part_of_speech'), by_word_pos, by_word)
        if not match:
            for variant in word.get('spelling_variants') or []:
                match = lookup(variant, word.get('part_of_speech'), by_word_pos, by_word)
                if match:
                    matched_variant = True
                    break
        if match:
            rank, method = match
            if matched_variant:
                method += '; spelling variant'
        else:
            rank, method = estimate(word['word'], word.get('part_of_speech'), train, oanc, by_word_pos, by_word)
        word['cefr'] = LEVELS[rank]
        word['cefr_method'] = method
    if any({key: value for key, value in word.items() if key not in CEFR_COLUMNS} != before[word['id']] for word in words):
        raise AssertionError('A field outside the CEFR classification changed.')
    if any(word.get('cefr') not in RANK or not word.get('cefr_method') for word in words):
        raise RuntimeError('Every seed entry must have a CEFR level and method.')
    VOCAB_JSON.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    update_csv(words)
    update_sqlite(words)
    update_embedded_seed(words)
    with MANIFEST.open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=['id', 'word', 'part_of_speech', 'cefr', 'level_name', 'cefr_method'])
        writer.writeheader()
        for word in words:
            writer.writerow({
                'id': word['id'], 'word': word['word'], 'part_of_speech': word['part_of_speech'],
                'cefr': word['cefr'], 'level_name': LEVEL_NAMES[word['cefr']], 'cefr_method': word['cefr_method'],
            })
    counts = collections.Counter(word['cefr'] for word in words)
    methods = collections.Counter('source' if word['cefr_method'].startswith('source:') else 'estimate' for word in words)
    print(json.dumps({
        'entries': len(words), 'levels': {level: counts[level] for level in LEVELS},
        'methods': dict(methods), 'all_ids_preserved': len(set(ids)) == 3064,
        'source_files': {
            'cefrj_v1_5': __import__('hashlib').sha256(CEFRJ.read_bytes()).hexdigest(),
            'octanove_c1c2_v1_0': __import__('hashlib').sha256(OCTANOVE.read_bytes()).hexdigest(),
        },
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
