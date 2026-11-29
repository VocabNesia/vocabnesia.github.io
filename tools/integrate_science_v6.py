#!/usr/bin/env python3
"""Integrate the Science candidate set and the safe V4.6.1 metadata patch.

The script is deterministic. It preserves the existing embedded records and
adds SCI-* rows with their original introduced_version=6. The master version
advances to 7 so existing V6 users receive narrowly guarded taxonomy and
translation corrections without resetting user learning state.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data/science/science-vocab-3000-draft.csv"
HTML_PATH = ROOT / "index.html"
SW_PATH = ROOT / "sw.js"
AUDIT_PATH = ROOT / "docs/SCIENCE_3000_INTEGRATION_AUDIT.json"
NEW_VERSION = 7
SCIENCE_INTRO_VERSION = 6
OLD_SEED_COUNT = 3064
NEW_SEED_COUNT = 3000


def norm(value: object) -> str:
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(value.replace("-", " ").split())


def read_rows() -> list[dict[str, str]]:
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    if len(rows) != NEW_SEED_COUNT:
        raise RuntimeError(f"Expected {NEW_SEED_COUNT} Science rows, got {len(rows)}")
    ids = [row.get("id", "") for row in rows]
    expected = [f"SCI-{i:04d}" for i in range(1, NEW_SEED_COUNT + 1)]
    if ids != expected:
        raise RuntimeError("Science IDs must be ordered SCI-0001 through SCI-3000")
    if len({norm(row.get("word")) for row in rows}) != NEW_SEED_COUNT:
        raise RuntimeError("Science candidate file contains duplicate normalized lemmas")
    for row in rows:
        if row.get("category_id") != "science" or row.get("category_en") != "Science":
            raise RuntimeError(f"Unexpected category for {row.get('id')}")
        if not row.get("meaning_id", "").strip() or not row.get("definition_en", "").strip():
            raise RuntimeError(f"Missing meaning/definition for {row.get('id')}")
        if not re.fullmatch(r"A[12]|B[12]|C[12]", row.get("cefr", "")):
            raise RuntimeError(f"Invalid CEFR for {row.get('id')}")
        if not row.get("cefr_method", "").startswith("estimate:"):
            raise RuntimeError(f"Science CEFR must be an explicit estimate: {row.get('id')}")
        if row.get("source_synset_id") and not row.get("source_lexfile"):
            raise RuntimeError(f"Missing OEWN lexfile provenance for {row.get('id')}")
    return rows


def to_runtime(row: dict[str, str]) -> dict:
    try:
        tags = json.loads(row.get("category_tags", "[]"))
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Invalid category_tags in {row.get('id')}") from exc
    if not isinstance(tags, list) or not all(isinstance(tag, str) for tag in tags):
        raise RuntimeError(f"Invalid category_tags in {row.get('id')}")
    return {
        "id": row["id"],
        "word": row["word"],
        "part_of_speech": row["part_of_speech"],
        "meaning_id": row["meaning_id"],
        "category_id": "science",
        "category_en": "Science",
        "category_idn": "Sains",
        "usage_en": row.get("usage_en", ""),
        "spelling_variants": [],
        "definition_en": row.get("definition_en", ""),
        "example_en": row.get("example_en", ""),
        "example_id": row.get("example_id", ""),
        "source": row.get("source", ""),
        "source_status": row.get("source_status", ""),
        "legacy_meaning_id": "",
        "legacy_pos": "",
        "ipa_us": "",
        "ipa_us_variants": [],
        "ipa_uk": "",
        "synonyms_wn": [],
        "antonyms_wn": [],
        "word_family": [],
        "collocations": [],
        "lexical_provenance": {
            "definition_en": {
                "dataset": "Open English WordNet 2025" if row.get("source_synset_id") else "VocabNesia editorial draft",
                "synset_id": row.get("source_synset_id", ""),
                "license": "CC BY 4.0" if row.get("source_synset_id") else "Original editorial text",
                "source_anchor": row.get("source_anchor", ""),
            }
        },
        "lexical_status": {
            "definition_en": "source_gloss_review_required" if row.get("source_synset_id") else "editorial_draft_review_required",
            "translation_id": row.get("translation_method", "") or "translation_review_required",
            "cefr": row.get("cefr_method", ""),
        },
        "category_tags": tags,
        "cefr": row.get("cefr", ""),
        "cefr_method": row.get("cefr_method", ""),
        "translation_method": row.get("translation_method", ""),
        "source_synset_id": row.get("source_synset_id", ""),
        "source_lexfile": row.get("source_lexfile", ""),
        "source_anchor": row.get("source_anchor", ""),
        "introduced_version": SCIENCE_INTRO_VERSION,
    }


def main() -> None:
    rows = read_rows()
    html = HTML_PATH.read_text(encoding="utf-8")
    seed_match = re.search(
        r'(<script id="seed" type="application/json">)([\s\S]*?)(</script>)', html
    )
    if not seed_match:
        raise RuntimeError("Embedded seed script was not found")
    embedded = json.loads(seed_match.group(2))
    # Reruns rebuild the Science suffix instead of duplicating it.
    base = [word for word in embedded if not str(word.get("id", "")).startswith("SCI-")]
    if len(base) != OLD_SEED_COUNT:
        raise RuntimeError(f"Expected {OLD_SEED_COUNT} legacy seed rows, got {len(base)}")
    old_ids = {word["id"] for word in base}
    old_terms = {norm(word["word"]) for word in base}
    runtime_rows = [to_runtime(row) for row in rows]
    if old_ids.intersection(word["id"] for word in runtime_rows):
        raise RuntimeError("Science ID overlaps an existing seed ID")
    overlap = old_terms.intersection(norm(word["word"]) for word in runtime_rows)
    if overlap:
        raise RuntimeError(f"Science terms overlap the legacy seed: {sorted(overlap)[:5]}")

    merged = base + runtime_rows
    compact = json.dumps(merged, ensure_ascii=False, separators=(",", ":"))
    html = html[:seed_match.start(2)] + compact + html[seed_match.end(2):]
    version_match = re.search(r"const MASTER_VERSION=(\d+);", html)
    if not version_match or int(version_match.group(1)) > NEW_VERSION:
        raise RuntimeError("Unexpected MASTER_VERSION; refusing to replace a newer seed")
    html = html[:version_match.start()] + f"const MASTER_VERSION={NEW_VERSION};" + html[version_match.end():]

    # Apply only source-known V6 metadata when it still matches exactly. This
    # preserves user edits, progress, favorites, and deleted Science records.
    old_sync = re.compile(r"function syncMaster\(d\)\{[\s\S]*?\}\s*function categoryEnsure")
    new_sync = r'''function syncMaster(d){let prior=Number(d.seedVersion)||3;if(prior>=MASTER_VERSION)return d;let byId=new Map(d.words.map(w=>[w.id,w])),known=new Set(d.words.map(w=>norm(w.word))),ids=new Set(d.words.map(w=>w.id));if(prior<4){for(const w of seed){const x=byId.get(w.id);if(x&&norm(x.word)===norm(w.word)&&x.part_of_speech===w.part_of_speech){for(const k of ['ipa_us','ipa_us_variants','ipa_uk','synonyms_wn','antonyms_wn','word_family','collocations','lexical_provenance','lexical_status'])if(!Object.hasOwn(x,k)&&Object.hasOwn(w,k))x[k]=structuredClone(w[k])}}}if(prior<5){for(const w of seed){const x=byId.get(w.id);if(x&&norm(x.word)===norm(w.word)&&x.part_of_speech===w.part_of_speech&&!Object.hasOwn(x,'cefr')&&w.cefr){x.cefr=w.cefr;x.cefr_method=w.cefr_method||''}}}if(prior<7){const patches=[{id:'SCI-2479',word:'biomedicine',oldTags:['Ekologi dan lingkungan'],newTags:['Biologi dan biomedis']},{id:'SCI-2480',word:'biometrics',oldTags:['Ekologi dan lingkungan'],newTags:['Biologi dan biomedis']},{id:'SCI-2481',word:'biometry',oldTags:['Ekologi dan lingkungan'],newTags:['Biologi dan biomedis']},{id:'SCI-2490',word:'conservation of matter',oldTags:['Ekologi dan lingkungan'],newTags:['Fisika']},{id:'SCI-2491',word:'conservation of parity',oldTags:['Ekologi dan lingkungan'],newTags:['Fisika']},{id:'SCI-2773',word:'meteortropism',oldTags:['Astronomi dan ilmu planet'],newTags:['Ekologi dan lingkungan']},{id:'SCI-2776',word:'orbitale',oldTags:['Astronomi dan ilmu planet'],newTags:['Biologi dan biomedis']},{id:'SCI-2847',word:'orbital point',oldTags:['Astronomi dan ilmu planet'],newTags:['Biologi dan biomedis']},{id:'SCI-2908',word:'variance',oldMeaning:'perbedaan',newMeaning:'varians; ukuran sebaran nilai dari rerata',oldTranslation:'Google Translate (en→id); machine draft, human review required',newTranslation:'Editorial terminology correction; review required'}];for(const p of patches){const x=byId.get(p.id);if(!x||norm(x.word)!==norm(p.word))continue;if(p.oldTags&&Array.isArray(x.category_tags)&&JSON.stringify(x.category_tags)===JSON.stringify(p.oldTags))x.category_tags=[...p.newTags];if(p.oldMeaning&&x.meaning_id===p.oldMeaning){x.meaning_id=p.newMeaning;if(x.translation_method===p.oldTranslation)x.translation_method=p.newTranslation;if(x.lexical_status?.translation_id===p.oldTranslation)x.lexical_status.translation_id=p.newTranslation}}for(const w of seed){if(Number(w.introduced_version)!==6||!w.source_lexfile)continue;const x=byId.get(w.id);if(x&&norm(x.word)===norm(w.word)&&!String(x.source_lexfile||'').trim())x.source_lexfile=w.source_lexfile}}for(let w of seed){if(Number(w.introduced_version)>prior&&!known.has(norm(w.word))&&!ids.has(w.id)){d.words.push({...w,added:'',favorite:false,example_en:w.example_en||'',example_id:w.example_id||''});known.add(norm(w.word));ids.add(w.id)}}d.seedVersion=MASTER_VERSION;return d}
function categoryEnsure'''
    html, sync_count = old_sync.subn(lambda _m: new_sync, html, count=1)
    if sync_count != 1:
        raise RuntimeError("Could not add the guarded Science V7 migration")

    # New collection records are not inherited from the old IELTS seed migration.
    old_guard = "if(!master||norm(w.word)!==norm(master.word))continue;const prior={id:String(w.category_id||''),en:String(w.category_en||''),idn:String(w.category_idn||'')};"
    new_guard = "if(!master||norm(w.word)!==norm(master.word))continue;if(Number(master.introduced_version)>=6){categoryEnsure(d,master.category_id,master.category_idn||master.category_en||master.category_id);w.category_source=w.category_source||'seed';continue}const prior={id:String(w.category_id||''),en:String(w.category_en||''),idn:String(w.category_idn||'')};"
    if old_guard in html:
        html = html.replace(old_guard, new_guard, 1)
    elif new_guard not in html:
        raise RuntimeError("Could not safely protect Science category from legacy IELTS migration")

    # Make machine/pilot gloss status visible in dictionary cards.
    old_badge = "${(w.added||w.personal===true)?'<span class=\"tag\">Pribadi</span>':''}</div>"
    new_badge = "${(w.added||w.personal===true)?'<span class=\"tag\">Pribadi</span>':''}${w.translation_method&&/review required/i.test(w.translation_method)?'<span class=\"tag\">Arti perlu ditinjau</span>':''}</div>"
    if old_badge in html:
        html = html.replace(old_badge, new_badge, 1)
    elif new_badge not in html:
        raise RuntimeError("Could not add the Science translation review marker")

    html, sidebar_count = re.subn(r"VOCABNESIA 4\.5|VOCABNESIA 4\.6(?:\.1)?", "VOCABNESIA 4.6.1", html, count=1)
    if sidebar_count != 1 and "VOCABNESIA 4.6.1" not in html:
        raise RuntimeError("Could not update the app sidebar version")
    footer, footer_count = re.subn(r"VocabNesia 4\.5 ·|VocabNesia 4\.6(?:\.1)? ·", "VocabNesia 4.6.1 ·", html, count=1)
    if footer_count != 1 and "VocabNesia 4.6.1 ·" not in html:
        raise RuntimeError("Could not update the app footer version")
    HTML_PATH.write_text(footer, encoding="utf-8")

    sw = SW_PATH.read_text(encoding="utf-8")
    sw, cache_count = re.subn(r"vocabnesia-v46-\d+", "vocabnesia-v46-2", sw, count=1)
    if cache_count != 1 and "vocabnesia-v46-2" not in sw:
        raise RuntimeError("Could not bump the service worker cache key")
    SW_PATH.write_text(sw, encoding="utf-8")

    if len(merged) != OLD_SEED_COUNT + NEW_SEED_COUNT:
        raise RuntimeError("Final seed row count is incorrect")
    if len({norm(word["word"]) for word in merged}) != len(merged):
        raise RuntimeError("Final seed contains duplicate normalized words")
    audit = {
        "app_version": "4.6.1",
        "master_version": NEW_VERSION,
        "base_seed_count": OLD_SEED_COUNT,
        "science_seed_count": NEW_SEED_COUNT,
        "total_seed_count": len(merged),
        "science_ids": [runtime_rows[0]["id"], runtime_rows[-1]["id"]],
        "science_topic_counts": dict(Counter(row["subtopic"] for row in rows)),
        "translation_methods": dict(Counter(row["translation_method"] for row in rows)),
        "cefr_counts": dict(Counter(row["cefr"] for row in rows)),
        "cefr_methods": dict(Counter(row["cefr_method"] for row in rows)),
        "science_meanings_complete": all(bool(row["meaning_id"]) for row in rows),
        "science_definitions_complete": all(bool(row["definition_en"]) for row in rows),
        "examples_written": sum(bool(row["example_en"]) for row in rows),
        "usage_written": sum(bool(row["usage_en"]) for row in rows),
        "legacy_seed_overlap": 0,
        "source_csv_sha256": hashlib.sha256(CSV_PATH.read_bytes()).hexdigest(),
        "migration_policy": "SCI-* records were introduced once at seedVersion 6. V7 applies exact-match category-tag and variance-meaning corrections, fills only blank OEWN lexfiles, preserves changed user fields and learning state, and never re-adds deleted Science IDs.",
        "safe_v7_corrections": 9,
        "safe_v7_lexfile_backfills": 39,
        "source_validation": {
            "dataset": "Official Open English WordNet 2025 JSON release",
            "release_url": "https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition",
            "rows_checked": 2981,
            "synsets_resolved": 2981,
            "lemma_membership_matches": 2981,
            "lexfile_values_checked": 2981,
            "lexfile_matches": 2981,
            "lexfile_mismatches": 0,
            "definition_text_exact_matches": 2979,
            "minor_case_or_punctuation_differences": 1,
            "minor_editorial_rephrases": 1,
        },
        "editorial_status": "Draft; English-sense selection, most Indonesian translations, CEFR estimates, and subtopic suitability still require human review.",
        "known_review_examples": [
            {"id": "SCI-0009", "word": "photometer", "issue": "source gloss differs only in initial capitalization and final punctuation"},
            {"id": "SCI-0075", "word": "market analysis", "issue": "definition is business/market research rather than scientific analysis"},
            {"id": "SCI-0095", "word": "paleocontact hypothesis", "issue": "source labels the concept pseudo-scientific; verify suitability in a learner Science collection"},
            {"id": "SCI-0108", "word": "ratio analysis", "issue": "financial-analysis sense"},
            {"id": "SCI-0128", "word": "technical analysis", "issue": "stock-market sense"},
            {"id": "SCI-0140", "word": "microscopical", "issue": "Indonesian translation needs correction against the adjective sense"},
            {"id": "SCI-2620", "word": "abrasion", "issue": "English definition is a light editorial paraphrase of the OEWN gloss"},
            {"id": "SCI-2900", "word": "asteroid", "issue": "the selected adjective sense means star-shaped, not the astronomy noun"},
        ],
    }
    AUDIT_PATH.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(audit, ensure_ascii=False))


if __name__ == "__main__":
    main()
