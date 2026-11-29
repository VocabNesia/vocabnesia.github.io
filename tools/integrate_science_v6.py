#!/usr/bin/env python3
"""Integrate the reviewed-shape Science candidate set as seed version 6.

The script is deterministic. It preserves the existing embedded records and
adds only SCI-* rows with introduced_version=6 so syncMaster can migrate the
new collection additively for existing users.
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
NEW_VERSION = 6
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
        "introduced_version": NEW_VERSION,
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
    html, version_count = re.subn(r"const MASTER_VERSION=5;", "const MASTER_VERSION=6;", html, count=1)
    if version_count != 1 and "const MASTER_VERSION=6;" not in html:
        raise RuntimeError("Could not advance MASTER_VERSION from 5 to 6")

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

    html, sidebar_count = re.subn(r"VOCABNESIA 4\.5", "VOCABNESIA 4.6", html, count=1)
    if sidebar_count != 1 and "VOCABNESIA 4.6" not in html:
        raise RuntimeError("Could not update the app sidebar version")
    footer, footer_count = re.subn(r"VocabNesia 4\.5 ·", "VocabNesia 4.6 ·", html, count=1)
    if footer_count != 1 and "VocabNesia 4.6 ·" not in html:
        raise RuntimeError("Could not update the app footer version")
    HTML_PATH.write_text(footer, encoding="utf-8")

    sw = SW_PATH.read_text(encoding="utf-8")
    sw, cache_count = re.subn(r"vocabnesia-v45-\d+", "vocabnesia-v46-1", sw, count=1)
    if cache_count != 1:
        raise RuntimeError("Could not bump the service worker cache key")
    SW_PATH.write_text(sw, encoding="utf-8")

    if len(merged) != OLD_SEED_COUNT + NEW_SEED_COUNT:
        raise RuntimeError("Final seed row count is incorrect")
    if len({norm(word["word"]) for word in merged}) != len(merged):
        raise RuntimeError("Final seed contains duplicate normalized words")
    audit = {
        "app_version": "4.6",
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
        "migration_policy": "Add SCI-* records once when seedVersion advances to 6; preserve current records and never re-add old missing seed IDs; Science remains in category Science.",
    }
    AUDIT_PATH.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(audit, ensure_ascii=False))


if __name__ == "__main__":
    main()
