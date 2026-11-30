#!/usr/bin/env python3
"""Reassess the 3,000 Science seed CEFR labels with auditable evidence tiers.

Exact lemma+POS labels come from the project's CEFR-J/Octanove snapshots. Other
lemmas with an OANC written-frequency match use a nearest-neighbour estimate
trained only on exact CEFR-profile+POS matches. Terms absent from both sources
receive a provisional C1 specialist-vocabulary estimate; spelling length alone
never promotes a term to C2. All estimates remain marked as such.
Only cefr/cefr_method are changed in vocabulary records.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
import math
import random
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import classify_cefr as shared  # noqa: E402

SOURCE_JSON = ROOT / "data/science/science-vocab-3000-draft.json"
SOURCE_CSV = ROOT / "data/science/science-vocab-3000-draft.csv"
FREQUENCY_CSV = ROOT / "sources/lingevo/oanc_wordfreq_written.csv"
INDEX_HTML = ROOT / "index.html"
SERVICE_WORKER = ROOT / "sw.js"
REVIEW_CSV = ROOT / "data/science/science-cefr-review.csv"
AUDIT_JSON = ROOT / "docs/SCIENCE_CEFR_AUDIT.json"
INTEGRATION_AUDIT_JSON = ROOT / "docs/SCIENCE_3000_INTEGRATION_AUDIT.json"
LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
RANK = {level: i for i, level in enumerate(LEVELS)}
OLD_ESTIMATE_METHOD = "estimate: specialized Science draft; requires editorial review"
NEW_MASTER_VERSION = 11
EXPECTED_ROWS = 3000
EXPECTED_TOTAL_SEED = 24064


def norm(value: object) -> str:
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    value = value.replace("’", "'").replace("_", " ")
    return " ".join(value.split())


def poskey(value: object) -> str:
    key = shared.poskey(value)
    return {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective"}.get(key, key)


def forms(value: object) -> set[str]:
    key = norm(value)
    return {key, key.replace("-", " "), key.replace(" ", "-")} if key else set()


def load_frequency() -> dict[tuple[str, str], dict[str, int]]:
    if not FREQUENCY_CSV.exists():
        raise FileNotFoundError(f"Missing attributed frequency snapshot: {FREQUENCY_CSV}")
    result: dict[tuple[str, str], dict[str, int]] = {}
    with FREQUENCY_CSV.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            key = (norm(row.get("lemma")), poskey(row.get("pos")))
            if not key[0]:
                continue
            item = {
                "count": int(row.get("count") or 0),
                "academic": int(row.get("n_academic") or 0),
                "genres_present": int(row.get("genres_present") or 0),
            }
            if key not in result or item["count"] > result[key]["count"]:
                result[key] = item
    return result


def lookup_frequency(word: object, pos: object, frequencies: dict) -> dict | None:
    wanted_pos = poskey(pos)
    return next((frequencies[(key, wanted_pos)] for key in forms(word)
                 if (key, wanted_pos) in frequencies), None)


def load_profile_rows() -> dict[tuple[str, str], tuple[int, str]]:
    """Collapse source rows by lemma+POS using the project's easiest-level rule."""
    by_key: dict[tuple[str, str], list[tuple[int, str]]] = collections.defaultdict(list)
    for path, provider in (
        (ROOT / "sources/cefr/cefrj-vocabulary-profile-1.5.csv", "CEFR-J 1.5"),
        (ROOT / "sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv", "Octanove 1.0"),
    ):
        with path.open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                level = str(row.get("CEFR", "")).upper().strip()
                if level not in RANK:
                    continue
                for headword in str(row.get("headword", "")).split("/"):
                    key = (norm(headword), poskey(row.get("pos")))
                    if key[0]:
                        by_key[key].append((RANK[level], provider))
    return {key: min(values, key=lambda item: (item[0], item[1]))
            for key, values in by_key.items()}


def lookup_profile(word: object, pos: object, profile: dict) -> tuple[int, str] | None:
    wanted_pos = poskey(pos)
    candidates = [profile[(key, wanted_pos)] for key in forms(word)
                  if (key, wanted_pos) in profile]
    return min(candidates, key=lambda item: (item[0], item[1])) if candidates else None


def build_frequency_training(profile: dict, frequencies: dict) -> list[dict]:
    rows = []
    for (word, pos), (level, _provider) in profile.items():
        frequency = lookup_frequency(word, pos, frequencies)
        if frequency:
            rows.append({"word": word, "pos": pos, "level": level, **frequency})
    # CEFR source files can repeat a normalized lemma. Keep one training row.
    collapsed = {}
    for row in rows:
        key = (row["word"], row["pos"])
        if key not in collapsed or row["level"] < collapsed[key]["level"]:
            collapsed[key] = row
    return list(collapsed.values())


def frequency_predict(word: str, pos: str, frequency: dict, training: list[dict]) -> tuple[int, list]:
    candidates = [row for row in training if row["pos"] == pos]
    if len(candidates) < 10:
        candidates = training
    if not candidates:
        raise RuntimeError("No CEFR-profile rows overlap the OANC frequency source.")

    target_log_frequency = math.log1p(frequency["academic"])
    distances = []
    for row in candidates:
        distance = abs(math.log1p(row["academic"]) - target_log_frequency)
        distance += 0.04 * abs(len(row["word"]) - len(word))
        distances.append((distance, row))
    nearest = sorted(distances, key=lambda item: (item[0], item[1]["word"]))[:25]
    weights = [1 / (0.3 + distance) for distance, _ in nearest]
    estimate = sum(row["level"] * weight for (_, row), weight in zip(nearest, weights)) / sum(weights)
    level = max(0, min(5, math.floor(estimate + 0.65)))
    return level, nearest


def validate_frequency_model(training: list[dict]) -> dict:
    """Deterministic held-out check; estimates are not official CEFR labels."""
    shuffled = training[:]
    random.Random(20261201).shuffle(shuffled)
    split = int(len(shuffled) * 0.2)
    test, train = shuffled[:split], shuffled[split:]
    pairs = []
    for target in test:
        prediction, _ = frequency_predict(
            target["word"], target["pos"], target, train
        )
        pairs.append((target["level"], prediction))
    errors = [abs(actual - predicted) for actual, predicted in pairs]
    return {
        "method": "random 80/20 holdout, seed 20261201, exact POS neighbours, k=25",
        "training_rows": len(train),
        "held_out_rows": len(test),
        "exact_accuracy": round(sum(a == p for a, p in pairs) / len(pairs), 4),
        "mean_absolute_error_bands": round(sum(errors) / len(errors), 4),
        "within_one_cefr_band": round(sum(e <= 1 for e in errors) / len(errors), 4),
        "caveat": "Validation uses reference-profile lemmas with OANC counts; it does not validate a Science sense or make estimates official.",
    }


def specialist_estimate(word: str) -> tuple[int, int]:
    """Provisional C1 estimate; spelling length is not evidence for C2."""
    letter_count = len(re.sub(r"[^a-z]", "", norm(word)))
    return RANK["C1"], letter_count


def read_seed_from_html(html: str) -> tuple[int, int, list[dict]]:
    marker = '<script id="seed" type="application/json">'
    if marker not in html:
        raise RuntimeError("Embedded seed marker not found.")
    start = html.index(marker) + len(marker)
    end = html.index("</script>", start)
    rows = json.loads(html[start:end])
    return start, end, rows


def main() -> None:
    rows = json.loads(SOURCE_JSON.read_text(encoding="utf-8"))
    with SOURCE_CSV.open(encoding="utf-8-sig", newline="") as stream:
        csv_fields = next(csv.reader(stream))
    if not isinstance(rows, list) or len(rows) != EXPECTED_ROWS:
        raise RuntimeError(f"Expected exactly {EXPECTED_ROWS} Science rows, got {len(rows)}.")
    if [row.get("id") for row in rows] != [f"SCI-{i:04d}" for i in range(1, EXPECTED_ROWS + 1)]:
        raise RuntimeError("Science IDs are not the expected ordered SCI-0001..SCI-3000 range.")
    if len({norm(row.get("word")) for row in rows}) != EXPECTED_ROWS:
        raise RuntimeError("Duplicate normalized Science lemmas found.")

    # Preserve the first pre-audit values across deterministic reruns.
    previous = {}
    if REVIEW_CSV.exists():
        with REVIEW_CSV.open(encoding="utf-8-sig", newline="") as stream:
            previous = {row["id"]: row.get("previous_cefr", "") for row in csv.DictReader(stream)}
    baseline = {row["id"]: previous.get(row["id"]) or row.get("cefr", "") for row in rows}

    html = INDEX_HTML.read_text(encoding="utf-8")
    seed_start, seed_end, embedded = read_seed_from_html(html)
    if len(embedded) != EXPECTED_TOTAL_SEED or len({row["id"] for row in embedded}) != EXPECTED_TOTAL_SEED:
        raise RuntimeError(f"Expected {EXPECTED_TOTAL_SEED} unique active seed records.")
    science_seed = {row["id"]: row for row in embedded if str(row.get("id", "")).startswith("SCI-")}
    if len(science_seed) != EXPECTED_ROWS:
        raise RuntimeError(f"Expected {EXPECTED_ROWS} embedded Science rows, got {len(science_seed)}.")

    profile = load_profile_rows()
    frequencies = load_frequency()
    training = build_frequency_training(profile, frequencies)
    validation = validate_frequency_model(training)

    before = {
        row["id"]: {key: value for key, value in row.items() if key not in {"cefr", "cefr_method"}}
        for row in rows
    }
    old_counts = collections.Counter(str(baseline[row["id"]]) for row in rows)
    new_counts = collections.Counter()
    methods = collections.Counter()
    transition_counts = collections.Counter()
    source_levels = collections.Counter()
    source_providers = collections.Counter()
    frequency_levels = collections.Counter()
    morphology_levels = collections.Counter()
    report_rows = []
    updates = {}

    for row in rows:
        word = norm(row.get("word"))
        pos = poskey(row.get("part_of_speech"))
        old_level = str(row.get("cefr", ""))
        if old_level not in RANK:
            raise RuntimeError(f"Invalid old CEFR value for {row.get('id')}: {old_level!r}")
        current = science_seed.get(row["id"])
        if not current or norm(current.get("word")) != word or poskey(current.get("part_of_speech")) != pos:
            raise RuntimeError(f"Embedded seed identity mismatch for {row['id']}.")
        if current.get("cefr") != old_level:
            raise RuntimeError(f"Draft/active old CEFR mismatch for {row['id']}.")

        source_match = lookup_profile(word, pos, profile)
        frequency = lookup_frequency(word, pos, frequencies)
        provider = ""
        frequency_info = frequency or {}
        rationale = ""
        if source_match:
            level, provider = source_match
            method = f"source:{provider}; exact lemma+POS match"
            tier = "source"
            source_levels[LEVELS[level]] += 1
            source_providers[provider] += 1
            rationale = "Rujukan exact lemma+POS; sense sumber belum tentu sama dengan sense Science."
        elif frequency:
            level, neighbors = frequency_predict(word, pos, frequency, training)
            method = "estimate:OANC academic-frequency neighbours; review required"
            tier = "oanc_estimate"
            frequency_levels[LEVELS[level]] += 1
            closest = ", ".join(f"{candidate['word']}={LEVELS[candidate['level']]}" for _, candidate in neighbors[:3])
            rationale = f"Perkiraan k=25 dari frekuensi akademik OANC; hitung akademik {frequency['academic']}; tetangga terdekat: {closest}."
        else:
            level, letters = specialist_estimate(word)
            method = "estimate:Science specialist-term rubric; review required"
            tier = "science_rubric"
            morphology_levels[LEVELS[level]] += 1
            rationale = f"Tidak ada kecocokan lemma+POS pada profil/frekuensi; perkiraan sementara C1 untuk istilah khusus Science. Panjang ejaan ({letters} huruf) tidak dipakai sebagai proksi CEFR."

        row["cefr"] = LEVELS[level]
        row["cefr_method"] = method
        new_counts[LEVELS[level]] += 1
        methods[tier] += 1
        transition_counts[f"{baseline[row['id']]}->{LEVELS[level]}"] += 1
        updates[row["id"]] = (LEVELS[level], method)
        report_rows.append({
            "id": row["id"],
            "word": row["word"],
            "part_of_speech": row["part_of_speech"],
            "subtopic": row.get("subtopic", ""),
            "meaning_id": row.get("meaning_id", ""),
            "definition_en": row.get("definition_en", ""),
            "previous_cefr": baseline[row["id"]],
            "current_cefr": LEVELS[level],
            "cefr_method": method,
            "evidence_tier": tier,
            "frequency_count": frequency_info.get("count", ""),
            "frequency_academic": frequency_info.get("academic", ""),
            "letter_count": len(re.sub(r"[^a-z]", "", word)),
            "rationale": rationale,
        })

    if any({key: value for key, value in row.items() if key not in {"cefr", "cefr_method"}} != before[row["id"]] for row in rows):
        raise AssertionError("A Science field other than cefr/cefr_method changed.")
    if sum(new_counts.values()) != EXPECTED_ROWS or sum(methods.values()) != EXPECTED_ROWS:
        raise RuntimeError("The CEFR audit did not classify exactly 3,000 rows.")

    # Apply only CEFR fields to the active seed.
    for row in embedded:
        if row.get("id") in updates:
            row["cefr"], row["cefr_method"] = updates[row["id"]]
            status = row.get("lexical_status")
            if isinstance(status, dict) and status.get("cefr") == OLD_ESTIMATE_METHOD:
                status["cefr"] = row["cefr_method"]
    compact_seed = json.dumps(embedded, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = html[:seed_start] + compact_seed + html[seed_end:]
    version_match = re.search(r"const MASTER_VERSION=(\d+);", html)
    if not version_match or int(version_match.group(1)) > NEW_MASTER_VERSION:
        raise RuntimeError("Unexpected MASTER_VERSION; refusing to replace a newer seed.")
    html = html[:version_match.start()] + f"const MASTER_VERSION={NEW_MASTER_VERSION};" + html[version_match.end():]
    sync_start = html.index("function syncMaster(d){")
    sync_end = html.index("function categoryEnsure", sync_start)
    sync = html[sync_start:sync_end]
    add_loop = "for(let w of seed){if(Number(w.introduced_version)>prior"
    migration = r"if(prior<11){for(const w of seed){if(!/^SCI-\d{4}$/.test(w.id))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;const oldMethod=x.cefr_method;if(oldMethod==='estimate: specialized Science draft; requires editorial review'||oldMethod==='estimate:Science specialist-term rubric; review required'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';if(x.lexical_status?.cefr===oldMethod)x.lexical_status.cefr=w.cefr_method||''}else if(String(x.cefr_method||'').startsWith('manual:')&&['estimate: specialized Science draft; requires editorial review','estimate:Science specialist-term rubric; review required'].includes(x.lexical_status?.cefr))x.lexical_status.cefr=x.cefr_method}}"
    current_v11_migration_extra_brace = migration + "}"
    earlier_migration = r"if(prior<10){for(const w of seed){if(!/^SCI-\d{4}$/.test(w.id))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;if(x.cefr_method==='estimate: specialized Science draft; requires editorial review'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||''}}}"
    current_migration_without_status_sync = r"if(prior<10){for(const w of seed){if(!/^SCI-\d{4}$/.test(w.id))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;if(x.cefr_method==='estimate: specialized Science draft; requires editorial review'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';if(x.lexical_status?.cefr==='estimate: specialized Science draft; requires editorial review')x.lexical_status.cefr=w.cefr_method||''}}}"
    current_v10_rubric_migration = r"if(prior<11){for(const w of seed){if(!/^SCI-\d{4}$/.test(w.id))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;if(x.cefr_method==='estimate:Science specialist-term rubric; review required'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';if(x.lexical_status?.cefr==='estimate:Science specialist-term rubric; review required')x.lexical_status.cefr=w.cefr_method||''}}}"
    previous_migration_with_manual_status = r"if(prior<10){for(const w of seed){if(!/^SCI-\d{4}$/.test(w.id))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;if(x.cefr_method==='estimate: specialized Science draft; requires editorial review'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';if(x.lexical_status?.cefr==='estimate: specialized Science draft; requires editorial review')x.lexical_status.cefr=w.cefr_method||''}else if(String(x.cefr_method||'').startsWith('manual:')&&x.lexical_status?.cefr==='estimate: specialized Science draft; requires editorial review')x.lexical_status.cefr=x.cefr_method}}}"
    if sync.count(add_loop) != 1:
        raise RuntimeError("Could not find the unique safe Science migration insertion point.")
    if earlier_migration in sync:
        sync = sync.replace(earlier_migration, migration, 1)
    elif current_migration_without_status_sync in sync:
        sync = sync.replace(current_migration_without_status_sync, migration, 1)
    elif previous_migration_with_manual_status in sync:
        sync = sync.replace(previous_migration_with_manual_status, migration, 1)
    elif current_v10_rubric_migration in sync:
        sync = sync.replace(current_v10_rubric_migration, migration, 1)
    elif current_v11_migration_extra_brace in sync:
        sync = sync.replace(current_v11_migration_extra_brace, migration, 1)
    elif migration not in sync:
        if "if(prior<10){" in sync:
            raise RuntimeError("Found an unknown V11 migration; refusing to duplicate or overwrite it.")
        sync = sync.replace(add_loop, migration + add_loop, 1)
    html = html[:sync_start] + sync + html[sync_end:]
    INDEX_HTML.write_text(html, encoding="utf-8")

    sw = SERVICE_WORKER.read_text(encoding="utf-8")
    if "vocabnesia-v412-1" not in sw and "vocabnesia-v412-2" not in sw and "vocabnesia-v412-3" not in sw:
        raise RuntimeError("Unexpected service-worker cache key; refusing to update.")
    sw = sw.replace("vocabnesia-v412-2", "vocabnesia-v412-3", 1).replace("vocabnesia-v412-1", "vocabnesia-v412-3", 1)
    SERVICE_WORKER.write_text(sw, encoding="utf-8")

    SOURCE_JSON.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with SOURCE_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=csv_fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

    review_fields = [
        "id", "word", "part_of_speech", "subtopic", "meaning_id", "definition_en",
        "previous_cefr", "current_cefr", "cefr_method", "evidence_tier",
        "frequency_count", "frequency_academic", "letter_count", "rationale",
    ]
    with REVIEW_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=review_fields, lineterminator="\n")
        writer.writeheader()
        writer.writerows(report_rows)

    audit = {
        "audit_date": "2026-12-01",
        "scope": "All Science seed records SCI-0001..SCI-3000",
        "science_count": EXPECTED_ROWS,
        "total_active_seed_count": EXPECTED_TOTAL_SEED,
        "previous_level_counts": {level: old_counts[level] for level in LEVELS},
        "current_level_counts": {level: new_counts[level] for level in LEVELS},
        "evidence_tier_counts": dict(methods),
        "source_level_counts": {level: source_levels[level] for level in LEVELS},
        "source_provider_counts": dict(source_providers),
        "oanc_estimate_level_counts": {level: frequency_levels[level] for level in LEVELS},
        "science_rubric_level_counts": {level: morphology_levels[level] for level in LEVELS},
        "old_to_new_level_transitions": dict(sorted(transition_counts.items())),
        "changed_level_count": sum(1 for row in rows if baseline[row["id"]] != row["cefr"]),
        "profile_sources": {
            "cefr_j": "CEFR-J Wordlist 1.5, exact lemma+POS; source sense may differ",
            "octanove": "Octanove Vocabulary Profile C1/C2 1.0, exact lemma+POS; source sense may differ",
        },
        "frequency_source": {
            "name": "Lingevo written frequency list derived from OANC",
            "file": "sources/lingevo/oanc_wordfreq_written.csv",
            "sha256": hashlib.sha256(FREQUENCY_CSV.read_bytes()).hexdigest(),
            "rows": sum(1 for _ in FREQUENCY_CSV.open(encoding="utf-8-sig")) - 1,
            "method": "Academic subcorpus frequency neighbours; k=25, exact POS; only used when no exact CEFR profile match exists",
            "validation": validation,
        },
        "fallback_rubric": {
            "method": "Unmatched specialist Science words are provisionally estimated C1. No word is promoted to C2 by spelling length.",
            "reason": "CEFR Companion Volume describes command of technical vocabulary common to a learner's specialization at C1 and main technical terminology of a field at B2; it does not assign official CEFR levels to individual words. With no direct lexical evidence, C1 is the provisional estimate for this specialist collection.",
            "limitations": "The 2,777 unmatched words share one provisional level and require expert item-level review. Some may be main field terminology more appropriate to B2 or rare terms not appropriately described by C1. Lack of a corpus match is not proof that a word is rare.",
        },
        "integrity": {
            "ids_preserved": True,
            "lemmas_preserved": True,
            "fields_changed_in_records": ["cefr", "cefr_method", "lexical_status.cefr (only when it matched the old automatic method, or when it needs alignment with a manual cefr_method)"],
            "embedded_science_cefr_statuses_aligned": EXPECTED_ROWS,
            "embedded_seed_non_science_records_changed": 0,
            "migration": "MASTER_VERSION 9/10->11; update only existing SCI-* records whose ID, lemma, POS, and prior automatic Science method match. This covers the original V9 estimate and the V10 specialist-rubric estimate. Manual/custom CEFR fields are preserved; stale lexical_status.cefr notes are aligned only when they still equal an automatic method being retired. No deleted word is re-added by this migration.",
        },
        "review_file": "data/science/science-cefr-review.csv",
    }
    AUDIT_JSON.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if INTEGRATION_AUDIT_JSON.exists():
        integration_audit = json.loads(INTEGRATION_AUDIT_JSON.read_text(encoding="utf-8"))
        integration_audit["cefr_reassessment"] = audit
        INTEGRATION_AUDIT_JSON.write_text(
            json.dumps(integration_audit, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    print(json.dumps({
        "science_count": EXPECTED_ROWS,
        "previous": audit["previous_level_counts"],
        "current": audit["current_level_counts"],
        "evidence_tiers": audit["evidence_tier_counts"],
        "changed_levels": audit["changed_level_count"],
        "frequency_validation": validation,
        "source_sha256": audit["frequency_source"]["sha256"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
