#!/usr/bin/env python3
"""Re-audit the 3,000 Technology CEFR labels and apply safe seed updates.

Reference labels remain tied to exact lemma+POS matches. Unmatched technology
lemmas use an OANC written-frequency neighbour estimate with a one-band domain
adjustment, phrase-component estimates, or a provisional C1 specialist estimate.
No estimated item is assigned C2. Only cefr/cefr_method change in vocabulary
records; existing-user updates are guarded in syncMaster by ID, lemma, POS,
category, and the previous automatic method.
"""
from __future__ import annotations

import collections
import csv
import json
import math
import random
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import classify_science_cefr as shared  # noqa: E402

SOURCE_JSON = ROOT / "data/category_drafts/technology/technology-3000-draft.json"
SOURCE_CSV = ROOT / "data/category_drafts/technology/technology-3000-draft.csv"
REVIEW_CSV = ROOT / "data/category_drafts/technology/technology-cefr-review.csv"
MANIFEST = ROOT / "data/category_drafts/manifest.json"
INTEGRATION_AUDIT = ROOT / "docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json"
AUDIT_MD = ROOT / "docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md"
INDEX_HTML = ROOT / "index.html"
SERVICE_WORKER = ROOT / "sw.js"
EXPECTED_ROWS = 3000
EXPECTED_TOTAL_SEED = 24064
OLD_ESTIMATE = "estimate:field vocabulary"
LEVELS = shared.LEVELS
RANK = shared.RANK
STOP_WORDS = {
    "a", "an", "the", "of", "to", "for", "and", "or", "by", "in",
    "on", "with", "as", "from", "at", "into", "over", "under",
}


def norm(value: object) -> str:
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    value = value.replace("’", "'").replace("_", " ")
    return " ".join(value.split())


def source_maps() -> dict[str, dict[tuple[str, str], int]]:
    maps: dict[str, dict[tuple[str, str], int]] = {}
    for provider, path in (
        ("CEFR-J 1.5", ROOT / "sources/cefr/cefrj-vocabulary-profile-1.5.csv"),
        ("Octanove 1.0", ROOT / "sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv"),
    ):
        result: dict[tuple[str, str], int] = {}
        with path.open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                level = str(row.get("CEFR", "")).upper().strip()
                if level not in RANK:
                    continue
                pos = shared.poskey(row.get("pos", ""))
                for headword in str(row.get("headword", "")).split("/"):
                    key = (norm(headword), pos)
                    if key[0]:
                        result[key] = min(result.get(key, RANK[level]), RANK[level])
        maps[provider] = result
    return maps


def load_training(profile: dict, frequencies: dict) -> list[dict]:
    rows = []
    for (word, pos), (level, _provider) in profile.items():
        item = shared.lookup_frequency(word, pos, frequencies)
        if item and int(item.get("count", 0)) > 0:
            rows.append({"word": word, "pos": pos, "level": level, "count": int(item["count"])})
    collapsed: dict[tuple[str, str], dict] = {}
    for row in rows:
        key = (row["word"], row["pos"])
        if key not in collapsed or row["level"] < collapsed[key]["level"]:
            collapsed[key] = row
    return list(collapsed.values())


def frequency_prediction(word: str, pos: str, count: int, training: list[dict]) -> int:
    candidates = [row for row in training if row["pos"] == pos]
    if len(candidates) < 10:
        candidates = training
    if not candidates:
        raise RuntimeError("No CEFR-profile rows overlap the OANC written-frequency data.")
    target = math.log1p(count)
    scored = []
    for row in candidates:
        distance = abs(math.log1p(row["count"]) - target)
        distance += 0.04 * abs(len(row["word"]) - len(word))
        scored.append((distance, row))
    nearest = sorted(scored, key=lambda item: (item[0], item[1]["word"]))[:25]
    weights = [1 / (0.3 + distance) for distance, _row in nearest]
    estimate = sum(row["level"] * weight for (_, row), weight in zip(nearest, weights)) / sum(weights)
    return max(0, min(5, math.floor(estimate + 0.65)))


def validate_frequency_model(training: list[dict]) -> dict:
    shuffled = training[:]
    random.Random(20261201).shuffle(shuffled)
    split = int(len(shuffled) * 0.2)
    test, train = shuffled[:split], shuffled[split:]
    pairs = [(row["level"], frequency_prediction(row["word"], row["pos"], row["count"], train)) for row in test]
    errors = [abs(actual - predicted) for actual, predicted in pairs]
    return {
        "method": "random 80/20 holdout, seed 20261201; OANC total written count; exact POS neighbours, k=25, length weight 0.04",
        "training_rows": len(train),
        "held_out_rows": len(test),
        "exact_accuracy": round(sum(a == p for a, p in pairs) / len(pairs), 4),
        "mean_absolute_error_bands": round(sum(errors) / len(errors), 4),
        "within_one_cefr_band": round(sum(e <= 1 for e in errors) / len(errors), 4),
        "caveat": "Validation predicts general-profile levels from general written frequency; it does not validate a Technology sense or the +1 specialist adjustment.",
    }


def evidence_for(row: dict, source_data: dict, source_by_word: dict,
                 frequencies: dict, training: list[dict]) -> tuple[str, str, str, dict]:
    word = norm(row["word"])
    pos = shared.poskey(row.get("part_of_speech"))
    old_method = str(row.get("cefr_method", ""))

    if old_method.startswith("source:"):
        provider = "CEFR-J 1.5" if "CEFR-J" in old_method or "cefrj" in old_method.casefold() else "Octanove 1.0"
        match = source_data[provider].get((word, pos))
        if match is None:
            raise RuntimeError(f"{row['id']} claims a source level without an exact lemma+POS match.")
        level = str(row.get("cefr", "")).upper()
        if LEVELS[match] != level:
            raise RuntimeError(f"{row['id']} source label disagrees: {level} vs {LEVELS[match]}.")
        method = "source:CEFR-J 1.5 exact word+POS" if provider == "CEFR-J 1.5" else "source:Octanove C1/C2 exact word+POS"
        return level, method, "exact_reference_lemma_pos", {"provider": provider, "components": "", "rationale": "Exact lemma+POS profile match; the reference level may describe a different sense."}

    frequency = shared.lookup_frequency(word, pos, frequencies)
    if frequency and int(frequency.get("count", 0)) > 0:
        base = frequency_prediction(word, pos, int(frequency["count"]), training)
        revised = min(RANK["C1"], base + 1)
        method = "estimate:OANC total written-frequency neighbours + one Technology band; indicative"
        return LEVELS[revised], method, "oanc_frequency_plus_domain_adjustment", {
            "provider": "OANC written-frequency snapshot",
            "count": int(frequency["count"]),
            "per_million": frequency.get("per_million", ""),
            "genres_present": frequency.get("genres_present", ""),
            "base_level": LEVELS[base],
            "components": "",
            "rationale": "General written-frequency estimate plus one band for the Technology collection sense; capped at C1 and not sense-validated.",
        }

    tokens = [token for token in re.findall(r"[a-z]+", word) if token not in STOP_WORDS]
    if len(tokens) > 1:
        known = [(token, min(source_by_word[token])) for token in tokens if token in source_by_word]
        unknown = [token for token in tokens if token not in source_by_word]
        component_text = "; ".join(f"{token}={LEVELS[rank]}" for token, rank in known)
        if unknown or len(tokens) >= 4 or not known:
            method = "estimate:Technology specialist phrase; unmatched component or long term; provisional C1"
            return "C1", method, "specialist_phrase_provisional_c1", {
                "components": component_text,
                "unmatched_components": " ".join(unknown),
                "rationale": "No complete reference-profile coverage for the phrase components; provisional specialist estimate, not an official CEFR level.",
            }
        revised = min(RANK["C1"], max(rank for _token, rank in known) + 1)
        method = "estimate:Technology phrase components, hardest component + one band; indicative"
        return LEVELS[revised], method, "phrase_component_plus_one", {
            "components": component_text,
            "rationale": "No exact phrase profile or OANC phrase count; estimated one band above the hardest matched component and capped at C1.",
        }

    method = "estimate:Technology specialist lemma; no reference/frequency match; provisional C1"
    return "C1", method, "specialist_lemma_provisional_c1", {
        "components": "",
        "rationale": "No exact reference-profile or OANC frequency match; provisional C1 for an unmatched specialist lemma. Spelling length is not used to assign C2.",
    }


def read_embedded_seed(html: str) -> tuple[int, int, list[dict]]:
    marker = '<script id="seed" type="application/json">'
    if marker not in html:
        raise RuntimeError("Embedded seed marker not found.")
    start = html.index(marker) + len(marker)
    end = html.index("</script>", start)
    return start, end, json.loads(html[start:end])


def write_json(path: Path, data: object) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def apply_master_migration(html: str) -> str:
    old_constant = "const MASTER_VERSION=11;"
    new_constant = "const MASTER_VERSION=12;"
    anchor = "for(let w of seed){if(Number(w.introduced_version)>prior"
    migration = (
        "if(prior<12){for(const w of seed){if(!/^TEC-\\d{4}$/.test(w.id))continue;"
        "const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech||x.category_id!=='technology')continue;"
        "const oldMethod=x.cefr_method;if(oldMethod==='estimate:field vocabulary'){x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';"
        "if(x.lexical_status?.cefr===oldMethod)x.lexical_status.cefr=w.cefr_method||''}"
        "else if(String(x.cefr_method||'').startsWith('manual:')&&x.lexical_status?.cefr==='estimate:field vocabulary')"
        "x.lexical_status.cefr=x.cefr_method}}"
    )
    if html.count(old_constant) == 1:
        html = html.replace(old_constant, new_constant, 1)
    elif html.count(new_constant) != 1:
        raise RuntimeError("Expected one MASTER_VERSION=11 or MASTER_VERSION=12 constant.")
    if migration not in html:
        if html.count(anchor) != 1:
            raise RuntimeError("Unable to locate the guarded seed-addition loop.")
        html = html.replace(anchor, migration + anchor, 1)
    return html


def format_table(counts: collections.Counter) -> str:
    return "\n".join(f"| {level} | {format_idn(counts[level])} |" for level in LEVELS)


def format_idn(value: int) -> str:
    return f"{value:,}".replace(",", ".")


def main() -> None:
    rows = json.loads(SOURCE_JSON.read_text(encoding="utf-8"))
    if not isinstance(rows, list) or len(rows) != EXPECTED_ROWS:
        raise RuntimeError(f"Expected exactly {EXPECTED_ROWS} Technology rows, got {len(rows)}.")
    if [row.get("id") for row in rows] != [f"TEC-{i:04d}" for i in range(1, EXPECTED_ROWS + 1)]:
        raise RuntimeError("Technology IDs are not the ordered TEC-0001..TEC-3000 range.")
    if len({norm(row.get("word")) for row in rows}) != EXPECTED_ROWS:
        raise RuntimeError("Duplicate normalized Technology lemmas found.")

    with SOURCE_CSV.open(encoding="utf-8-sig", newline="") as stream:
        csv_reader = csv.DictReader(stream)
        csv_fields = list(csv_reader.fieldnames or [])
        csv_rows = list(csv_reader)
    if len(csv_rows) != EXPECTED_ROWS or len(csv_fields) < 2:
        raise RuntimeError("Technology CSV does not match the expected 3,000 rows.")
    csv_by_id = {row.get("id", ""): row for row in csv_rows}
    if len(csv_by_id) != EXPECTED_ROWS or set(csv_by_id) != {row["id"] for row in rows}:
        raise RuntimeError("Technology JSON and CSV IDs do not match exactly.")
    for row in rows:
        csv_row = csv_by_id[row["id"]]
        if norm(csv_row.get("word")) != norm(row["word"]) or csv_row.get("cefr") != row.get("cefr"):
            raise RuntimeError(f"Technology JSON/CSV mismatch for {row['id']}.")

    previous_ledger = {}
    if REVIEW_CSV.exists():
        with REVIEW_CSV.open(encoding="utf-8-sig", newline="") as stream:
            previous_ledger = {row["id"]: row.get("previous_cefr", "") for row in csv.DictReader(stream)}
    baseline = {row["id"]: previous_ledger.get(row["id"]) or str(row.get("cefr", "")) for row in rows}
    before = {row["id"]: {key: value for key, value in row.items() if key not in {"cefr", "cefr_method"}} for row in rows}
    old_counts = collections.Counter(baseline.values())

    source_data = source_maps()
    source_profile, _all_profiles = shared.load_profile_rows(), None
    profile_by_word: dict[str, list[int]] = collections.defaultdict(list)
    for (word, _pos), (rank, _provider) in source_profile.items():
        profile_by_word[word].append(rank)
    frequencies = shared.load_frequency()
    training = load_training(source_profile, frequencies)
    validation = validate_frequency_model(training)

    html = INDEX_HTML.read_text(encoding="utf-8")
    seed_start, seed_end, embedded = read_embedded_seed(html)
    if len(embedded) != EXPECTED_TOTAL_SEED or len({row["id"] for row in embedded}) != EXPECTED_TOTAL_SEED:
        raise RuntimeError(f"Expected {EXPECTED_TOTAL_SEED} unique active seed records.")
    technology_seed = {row["id"]: row for row in embedded if str(row.get("id", "")).startswith("TEC-")}
    if len(technology_seed) != EXPECTED_ROWS:
        raise RuntimeError(f"Expected {EXPECTED_ROWS} active Technology records, got {len(technology_seed)}.")

    new_counts = collections.Counter()
    tiers = collections.Counter()
    methods = collections.Counter()
    transitions = collections.Counter()
    report_rows = []
    active_method_updates = {}
    for row in rows:
        current = technology_seed.get(row["id"])
        if (not current or norm(current.get("word")) != norm(row["word"])
                or current.get("part_of_speech") != row.get("part_of_speech")
                or current.get("category_id") != "technology"):
            raise RuntimeError(f"Active seed identity mismatch for {row['id']}.")
        if current.get("cefr") != row.get("cefr"):
            raise RuntimeError(f"Draft/active previous CEFR mismatch for {row['id']}.")

        old_level = str(row.get("cefr", "")).upper()
        if old_level not in RANK:
            raise RuntimeError(f"Invalid previous CEFR level for {row['id']}: {old_level!r}.")
        new_level, method, tier, evidence = evidence_for(row, source_data, profile_by_word, frequencies, training)
        provider = evidence.get("provider", "")
        if tier == "exact_reference_lemma_pos":
            # Preserve each existing provider-specific source label in the draft and active seed.
            method = str(row.get("cefr_method", ""))
            active_method = "source:CEFR-J 1.5" if provider == "CEFR-J 1.5" else "source:Octanove C1/C2"
        else:
            active_method = method

        row["cefr"] = new_level
        row["cefr_method"] = method
        current["cefr"] = new_level
        current["cefr_method"] = active_method
        active_method_updates[row["id"]] = active_method
        new_counts[new_level] += 1
        tiers[tier] += 1
        methods[method] += 1
        transitions[f"{baseline[row['id']]}→{new_level}"] += 1

        frequency = shared.lookup_frequency(norm(row["word"]), shared.poskey(row.get("part_of_speech")), frequencies)
        report_rows.append({
            "id": row["id"],
            "word": row["word"],
            "part_of_speech": row["part_of_speech"],
            "subtopic": row.get("subtopic", ""),
            "meaning_id": row.get("meaning_id", ""),
            "definition_en": row.get("definition_en", ""),
            "source": row.get("source", ""),
            "source_status": row.get("source_status", ""),
            "source_synset_id": row.get("source_synset_id", ""),
            "source_lexfile": row.get("source_lexfile", ""),
            "candidate_match": row.get("candidate_match", ""),
            "candidate_confidence": row.get("candidate_confidence", ""),
            "source_anchor": row.get("source_anchor", ""),
            "previous_cefr": baseline[row["id"]],
            "revised_cefr": new_level,
            "evidence_tier": tier,
            "cefr_method": method,
            "oanc_total_count": evidence.get("count", frequency.get("count", "") if frequency else ""),
            "oanc_genres_present": evidence.get("genres_present", frequency.get("genres_present", "") if frequency else ""),
            "reference_provider": provider,
            "phrase_components": evidence.get("components", ""),
            "unmatched_components": evidence.get("unmatched_components", ""),
            "rationale": evidence.get("rationale", ""),
        })

    if any({key: value for key, value in row.items() if key not in {"cefr", "cefr_method"}} != before[row["id"]] for row in rows):
        raise AssertionError("A Technology draft field other than cefr/cefr_method changed.")
    if sum(new_counts.values()) != EXPECTED_ROWS or sum(tiers.values()) != EXPECTED_ROWS:
        raise RuntimeError("The audit did not classify exactly 3,000 Technology records.")
    direct_c2 = sum(1 for row in rows if row.get("cefr_method", "").startswith("source:") and row["cefr"] == "C2")
    if new_counts["C2"] != direct_c2:
        raise RuntimeError(f"An estimated Technology entry was assigned C2 without direct profile evidence: C2={new_counts['C2']}, direct C2={direct_c2}.")

    encoded = json.dumps(embedded, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = html[:seed_start] + encoded + html[seed_end:]
    html = apply_master_migration(html)
    for old_version, new_version in (("VOCABNESIA 4.15.0", "VOCABNESIA 4.16.0"), ("VocabNesia 4.15.0 ·", "VocabNesia 4.16.0 ·")):
        if old_version in html:
            html = html.replace(old_version, new_version)
        elif new_version not in html:
            raise RuntimeError(f"Version label not found: {old_version}")
    INDEX_HTML.write_text(html, encoding="utf-8")

    worker = SERVICE_WORKER.read_text(encoding="utf-8")
    if worker.count("vocabnesia-v415-1") == 1:
        worker = worker.replace("vocabnesia-v415-1", "vocabnesia-v416-1", 1)
    elif worker.count("vocabnesia-v416-1") != 1:
        raise RuntimeError("Expected the V4.15.0 service-worker cache name exactly once.")
    SERVICE_WORKER.write_text(worker, encoding="utf-8")

    with SOURCE_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=csv_fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        for row in rows:
            copy = dict(row)
            writer.writerow({key: json.dumps(copy.get(key), ensure_ascii=False, separators=(",", ":"))
                             if key in {"category_tags"} and isinstance(copy.get(key), (dict, list))
                             else copy.get(key, "") for key in csv_fields})

    review_fields = list(report_rows[0].keys())
    with REVIEW_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=review_fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(report_rows)
    write_json(SOURCE_JSON, rows)

    # Update the active metadata summary by replacing the old Technology slice.
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    tech_manifest = manifest["categories"]["technology"]
    tech_manifest["cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    tech_manifest["cefr_method_distribution"] = {
        "CEFR-J 1.5 exact word+POS": sum(1 for row in rows if row["cefr_method"].casefold().startswith("source:cefrj")),
        "Octanove C1/C2 exact word+POS": sum(1 for row in rows if row["cefr_method"].casefold().startswith("source:octanove")),
        "OANC total written-frequency neighbours + one Technology band": tiers["oanc_frequency_plus_domain_adjustment"],
        "Technology phrase components + one band": tiers["phrase_component_plus_one"],
        "Technology specialist phrase, provisional C1": tiers["specialist_phrase_provisional_c1"],
        "Technology unmatched specialist lemma, provisional C1": tiers["specialist_lemma_provisional_c1"],
    }
    tech_manifest["cefr_audit"] = "docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md"
    other_counts = collections.Counter(manifest["active_metadata"]["cefr_distribution"])
    current_manifest_tech = collections.Counter(manifest["active_metadata"].get("technology_cefr_distribution", {}))
    if not current_manifest_tech:
        # On the first run, the historic Technology distribution is preserved in the audit source JSON.
        audit = json.loads(INTEGRATION_AUDIT.read_text(encoding="utf-8"))
        current_manifest_tech.update(audit["categories"]["technology"]["cefr_distribution"])
    total_new = {level: other_counts[level] - current_manifest_tech[level] + new_counts[level] for level in LEVELS}
    manifest["active_metadata"]["cefr_distribution"] = total_new
    manifest["active_metadata"]["technology_cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    manifest["active_metadata"]["master_version"] = 12
    manifest["master_version"] = 12
    manifest["app_version"] = "4.16.0"
    write_json(MANIFEST, manifest)

    integration = json.loads(INTEGRATION_AUDIT.read_text(encoding="utf-8"))
    old_tech_distribution = collections.Counter(integration["categories"]["technology"]["cefr_distribution"])
    integration["categories"]["technology"]["cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    integration["categories"]["technology"]["cefr_method_distribution"] = {
        "CEFR-J 1.5 exact word+POS": sum(1 for row in rows if row["cefr_method"].casefold().startswith("source:cefrj")),
        "Octanove C1/C2 exact word+POS": sum(1 for row in rows if row["cefr_method"].casefold().startswith("source:octanove")),
        "OANC total written-frequency neighbours + one Technology band": tiers["oanc_frequency_plus_domain_adjustment"],
        "Technology phrase components + one band": tiers["phrase_component_plus_one"],
        "Technology specialist phrase, provisional C1": tiers["specialist_phrase_provisional_c1"],
        "Technology unmatched specialist lemma, provisional C1": tiers["specialist_lemma_provisional_c1"],
    }
    total_distribution = collections.Counter(integration["cefr_distribution_total"])
    integration["cefr_distribution_total"] = {
        level: total_distribution[level] - old_tech_distribution[level] + new_counts[level] for level in LEVELS
    }
    other_estimates = sum(category.get("cefr_method_distribution", {}).get("estimate", 0)
                          for category_id, category in integration["categories"].items() if category_id != "technology")
    integration["cefr_method_distribution_total"] = {
        "CEFR-J 1.5 exact word+POS": sum(category.get("cefr_method_distribution", {}).get("CEFR-J 1.5 exact word+POS", 0)
                                         for category in integration["categories"].values()),
        "Octanove C1/C2 exact word+POS": sum(category.get("cefr_method_distribution", {}).get("Octanove C1/C2 exact word+POS", 0)
                                            for category in integration["categories"].values()),
        "OANC total written-frequency estimate with Technology adjustment": tiers["oanc_frequency_plus_domain_adjustment"],
        "Technology phrase/component estimates": tiers["phrase_component_plus_one"] + tiers["specialist_phrase_provisional_c1"],
        "Technology unmatched specialist lemma estimates": tiers["specialist_lemma_provisional_c1"],
        "Other-category specialized-field estimates": other_estimates,
    }
    integration["master_version"] = 12
    integration["app_version"] = "4.16.0"
    integration["technology_cefr_audit"] = {
        "date": "2026-12-01",
        "report": "docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md",
        "review_csv": "data/category_drafts/technology/technology-cefr-review.csv",
        "validation": validation,
        "changed_level_count": sum(count for transition, count in transitions.items() if transition.split("→")[0] != transition.split("→")[1]),
    }
    write_json(INTEGRATION_AUDIT, integration)

    report = f"""# Audit ulang CEFR — Technology (1 Desember 2026)

## Cakupan dan hasil

Audit mencakup tepat 3.000 entri `TEC-0001`–`TEC-3000` pada koleksi Technology, memeriksa kecocokan referensi per lema+kelas kata, frekuensi tertulis OANC, dan komponen frasa. Sebanyak **{format_idn(sum(count for transition, count in transitions.items() if transition.split('→')[0] != transition.split('→')[1]))} level berubah**. ID, kata, arti, kelas kata, kategori/subtopik, definisi, sumber/synset, kecocokan kandidat, terjemahan, favorite, progres, XP, dan riwayat tidak diubah oleh pembaruan seed.

| Level | Sebelum | Sesudah |
|---|---:|---:|
{chr(10).join(f'| {level} | {format_idn(old_counts[level])} | {format_idn(new_counts[level])} |' for level in LEVELS)}
| **Total** | **{format_idn(sum(old_counts.values()))}** | **{format_idn(sum(new_counts.values()))}** |

| Bukti klasifikasi | Entri |
|---|---:|
| Rujukan CEFR-J / Octanove exact lemma+POS | {format_idn(tiers['exact_reference_lemma_pos'])} |
| Estimasi frekuensi OANC + satu band konteks Technology | {format_idn(tiers['oanc_frequency_plus_domain_adjustment'])} |
| Estimasi frasa dari komponen + satu band | {format_idn(tiers['phrase_component_plus_one'])} |
| Frasa spesialis tanpa cakupan komponen penuh, sementara C1 | {format_idn(tiers['specialist_phrase_provisional_c1'])} |
| Lema spesialis tanpa rujukan/frekuensi, sementara C1 | {format_idn(tiers['specialist_lemma_provisional_c1'])} |

Level **C2 tidak lagi dibuat dari panjang ejaan atau kemunculan langka**. Sebanyak {format_idn(new_counts['C2'])} entri C2 yang tersisa memiliki kecocokan langsung pada profil rujukan. Estimasi yang tidak memiliki dukungan exact dibatasi sampai C1. Untuk frasa, satu band di atas komponen tersulit dipakai jika semua komponennya ditemukan; jika ada komponen yang tidak terjangkau profil/frekuensi atau frasa panjang, level sementara C1 digunakan.

## Validasi model frekuensi

Estimasi menggunakan total hitungan frekuensi tertulis OANC menurut POS, bukan hitungan akademik saja. Holdout 80/20 terhadap entri profil yang juga muncul di OANC menghasilkan akurasi exact **{validation['exact_accuracy']*100:.2f}%**, MAE **{validation['mean_absolute_error_bands']:.3f} band**, dan **{validation['within_one_cefr_band']*100:.2f}%** dalam satu band. Evaluasi ini hanya memvalidasi perkiraan lema umum; **tidak** memvalidasi sense Technology, komponen frasa, ataupun tambahan satu band bidang.

Level CEFR bukan sertifikasi resmi per kata. Council of Europe mendeskripsikan rentang kosakata dan penggunaan kosakata spesialis dalam konteks bidang; English Vocabulary Profile juga membedakan makna dan bersifat deskriptif. Karena itu level yang tidak cocok exact tetap ditandai sebagai estimasi awal dan perlu tinjauan pengajar bidang/bahasa sebelum dipakai sebagai penempatan resmi. Tidak ada daftar Cambridge EVP yang disalin ke kamus.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 11 ke 12. Untuk pengguna lama, migrasi hanya mengubah `cefr`/`cefr_method` pada ID+lema+POS Technology yang masih berada di kategori `technology` dan masih memakai metode otomatis lama `estimate:field vocabulary`.
- Level manual, level kosong, record yang sudah dipindah kategori, arti, favorit, tanggal ditambahkan, progress/review, aktivitas, XP, dan goal tetap utuh. Record yang tidak ada tidak dibuat kembali karena koleksi Technology sudah diperkenalkan pada V8 dan tidak memenuhi syarat penambahan seed baru.
- Rincian per kata, definisi yang diaudit, level lama/baru, provider/frekuensi, komponen, dan alasan tersedia di `{REVIEW_CSV.relative_to(ROOT).as_posix()}`.
- Validasi seed memastikan tepat 3.000 ID unik Technology dan identitas seed tetap cocok. Tes migrasi `tests/technology_cefr_smoke.js` memeriksa level/method baru, migrasi label otomatis, perlindungan level manual/kategori/data belajar, serta kata yang sudah dihapus.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range](https://rm.coe.int/cefr-companion-vol-ume-with-new-descriptors-2018/1680787989#page=132).
- [English Profile — English Vocabulary Profile user guide](https://www.englishprofile.org/images/pdf/evp%20user%20guide.pdf). Dipakai sebagai penjelas bahwa level dapat berbeda menurut makna, bukan sebagai sumber daftar yang disalin.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo tertaut serta ber-hash di `docs/CEFR_CLASSIFICATION.md` dan `sources/README.md`.
"""
    AUDIT_MD.write_text(report, encoding="utf-8")

    print(json.dumps({
        "rows": len(rows),
        "old_distribution": dict(old_counts),
        "new_distribution": dict(new_counts),
        "evidence_tiers": dict(tiers),
        "methods": dict(methods),
        "transitions": dict(transitions),
        "validation": validation,
        "active_seed_technology": len(technology_seed),
        "changed_levels": sum(count for transition, count in transitions.items() if transition.split("→")[0] != transition.split("→")[1]),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
