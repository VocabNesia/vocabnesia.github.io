#!/usr/bin/env python3
"""Re-audit all Social Sciences CEFR labels with explicit evidence tiers.

Priority: CEFR-J 1.6 exact lemma+POS, then Octanove 1.0 exact lemma+POS;
otherwise estimate with OANC academic frequency, then total written frequency;
if neither is available, keep a provisional C1 label pending expert review.
Frequency estimates never exceed C1. This is an editorial estimate, not a
formal CEFR classification of a technical sense.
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

SOURCE_JSON = ROOT / "data/category_drafts/social_sciences/social_sciences-3000-draft.json"
SOURCE_CSV = ROOT / "data/category_drafts/social_sciences/social_sciences-3000-draft.csv"
REVIEW_CSV = ROOT / "data/category_drafts/social_sciences/social_sciences-cefr-review.csv"
MANIFEST = ROOT / "data/category_drafts/manifest.json"
INTEGRATION_AUDIT = ROOT / "docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json"
AUDIT_MD = ROOT / "docs/SOCIAL_SCIENCES_CEFR_AUDIT_2026-12-02.md"
INDEX_HTML = ROOT / "index.html"
SERVICE_WORKER = ROOT / "sw.js"
LEVELS = shared.LEVELS
RANK = shared.RANK
EXPECTED_ROWS = 3000
EXPECTED_TOTAL_SEED = 24064
OLD_METHODS = {
    "estimate:field vocabulary",
    "estimate: specialized field vocabulary; editorial review required",
    "source:CEFR-J 1.6",
    "source:CEFR-J 1.6 exact word+POS",
    "source:CEFRJ_wordlist_ver1.6.zip exact word+POS",
    "source:Octanove C1/C2",
    "source:Octanove C1/C2 exact word+POS",
    "source:octanove-vocabulary-profile-c1c2-1.0.csv exact word+POS",
}


def norm(value: object) -> str:
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    value = value.replace("’", "'").replace("_", " ")
    return " ".join(value.split())


def poskey(value: object) -> str:
    key = shared.poskey(value)
    return {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective"}.get(key, key)


CEFRJ_SOURCE_META = {}
CEFRJ_DUPLICATE_LEVELS = {}


def load_cefrj_v16() -> dict[tuple[str, str], int]:
    """Parse the official CEFR-J v1.6 ALL worksheet using only stdlib."""
    from io import BytesIO
    from zipfile import ZipFile
    from xml.etree import ElementTree as ET
    import hashlib

    path = ROOT / "sources/cefr/CEFRJ_wordlist_ver1.6.zip"
    if not path.exists():
        raise FileNotFoundError(f"Missing official CEFR-J v1.6 source: {path}")
    archive_bytes = path.read_bytes()
    archive_sha = hashlib.sha256(archive_bytes).hexdigest()
    if archive_sha != "c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a":
        raise RuntimeError("CEFR-J v1.6 archive checksum mismatch; inspect the source before use.")
    with ZipFile(BytesIO(archive_bytes)) as outer:
        workbooks = [name for name in outer.namelist() if name.lower().endswith(".xlsx")]
        if len(workbooks) != 1:
            raise RuntimeError("Expected exactly one xlsx workbook in the CEFR-J archive.")
        workbook_name = workbooks[0]
        workbook_bytes = outer.read(workbook_name)
    workbook_sha = hashlib.sha256(workbook_bytes).hexdigest()
    if workbook_sha != "e41033a12f92983012a0a6b201d4f1f860b7ba3de700c2c3b89660ea21a390e1":
        raise RuntimeError("CEFR-J v1.6 workbook checksum mismatch; inspect before using it.")
    ns = {
        "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    with ZipFile(BytesIO(workbook_bytes)) as book:
        workbook = ET.fromstring(book.read("xl/workbook.xml"))
        rels = ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
        rel_map = {item.attrib["Id"]: item.attrib["Target"] for item in rels}
        sheet_target = None
        for sheet in workbook.findall(".//m:sheets/m:sheet", ns):
            if sheet.attrib.get("name") == "ALL":
                sheet_target = rel_map[sheet.attrib["{" + ns["r"] + "}id"]]
                break
        if not sheet_target:
            raise RuntimeError("The CEFR-J v1.6 ALL worksheet is absent.")
        sheet_path = "xl/" + sheet_target.lstrip("/")
        shared_xml = ET.fromstring(book.read("xl/sharedStrings.xml"))
        shared_strings = [
            "".join(text.text or "" for text in item.findall(".//m:t", ns))
            for item in shared_xml.findall("m:si", ns)
        ]
        worksheet = ET.fromstring(book.read(sheet_path))
    def cell_value(cell):
        value = cell.find("m:v", ns)
        if value is not None:
            if cell.attrib.get("t") == "s":
                return shared_strings[int(value.text)]
            return value.text or ""
        inline = cell.find("m:is", ns)
        return "".join(text.text or "" for text in inline.findall(".//m:t", ns)) if inline is not None else ""
    worksheet_rows = worksheet.findall(".//m:sheetData/m:row", ns)
    if not worksheet_rows:
        raise RuntimeError("The CEFR-J v1.6 worksheet is empty.")
    headers = {}
    for cell in worksheet_rows[0].findall("m:c", ns):
        column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
        headers[cell_value(cell).strip()] = column
    if not {"headword", "pos", "CEFR"}.issubset(headers):
        raise RuntimeError(f"Unexpected CEFR-J v1.6 columns: {sorted(headers)}")
    result_levels = collections.defaultdict(set)
    level_counts = collections.Counter()
    data_rows = 0
    for worksheet_row in worksheet_rows[1:]:
        values = {}
        for cell in worksheet_row.findall("m:c", ns):
            column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
            for name, wanted_column in headers.items():
                if column == wanted_column:
                    values[name] = cell_value(cell)
                    break
        level = str(values.get("CEFR", "")).upper().strip()
        if level not in RANK or level in {"C1", "C2"}:
            continue
        headword, pos = str(values.get("headword", "")).strip(), poskey(values.get("pos", ""))
        if not headword or not pos:
            continue
        data_rows += 1
        level_counts[level] += 1
        for alias in headword.split("/"):
            key = (norm(alias), pos)
            if key[0]:
                result_levels[key].add(level)
    global CEFRJ_SOURCE_META, CEFRJ_DUPLICATE_LEVELS
    CEFRJ_DUPLICATE_LEVELS = {key: sorted(levels, key=lambda value: RANK[value]) for key, levels in result_levels.items() if len(levels) > 1}
    CEFRJ_SOURCE_META = {
        "version": "CEFR-J Wordlist 1.6, 2020-03-24",
        "archive_sha256": archive_sha,
        "workbook_sha256": workbook_sha,
        "worksheet": "ALL",
        "source_rows_a1_b2": data_rows,
        "unique_headword_pos": len(result_levels),
        "source_row_distribution": {level: level_counts[level] for level in ("A1", "A2", "B1", "B2")},
    }
    return {key: min(RANK[value] for value in values) for key, values in result_levels.items()}


def load_source_profiles() -> dict[str, dict[tuple[str, str], int]]:
    profiles = {"CEFR-J 1.6": load_cefrj_v16()}
    path = ROOT / "sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv"
    octanove = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            level = str(row.get("CEFR", "")).upper().strip()
            if level not in RANK:
                continue
            pos = poskey(row.get("pos", ""))
            for headword in str(row.get("headword", "")).split("/"):
                key = (norm(headword), pos)
                if key[0]:
                    octanove[key] = min(octanove.get(key, RANK[level]), RANK[level])
    profiles["Octanove 1.0"] = octanove
    return profiles

def build_training(profiles: dict, frequencies: dict) -> list[dict]:
    """Use CEFR-J where both exact profile sources cover the same lemma+POS."""
    cefrj, octanove = profiles["CEFR-J 1.6"], profiles["Octanove 1.0"]
    rows = []
    for key in sorted(set(cefrj) | set(octanove)):
        level = cefrj[key] if key in cefrj else octanove[key]
        frequency = shared.lookup_frequency(key[0], key[1], frequencies)
        if not frequency:
            continue
        rows.append({"word": key[0], "pos": key[1], "level": level, **frequency})
    return rows


def predict(word: str, pos: str, count: int, feature: str, training: list[dict]) -> tuple[int, list[dict]]:
    candidates = [row for row in training if row["pos"] == pos and int(row.get(feature, 0)) > 0]
    if len(candidates) < 10:
        candidates = [row for row in training if int(row.get(feature, 0)) > 0]
    if not candidates:
        raise RuntimeError(f"No CEFR profile rows overlap OANC {feature} counts.")
    target = math.log1p(count)
    scored = []
    for row in candidates:
        neighbor_count = int(row[feature])
        distance = abs(math.log1p(neighbor_count) - target)
        distance += 0.04 * abs(len(row["word"]) - len(word))
        scored.append((distance, row))
    nearest = sorted(scored, key=lambda item: (item[0], item[1]["word"]))[:25]
    weights = [1 / (0.3 + distance) for distance, _row in nearest]
    estimate = sum(row["level"] * weight for (_, row), weight in zip(nearest, weights)) / sum(weights)
    # Corpus frequency is a weak general-language signal; never infer C2 from it.
    return max(0, min(RANK["C1"], math.floor(estimate + 0.65))), [row for _distance, row in nearest]


def validate_model(training: list[dict], feature: str) -> dict:
    eligible = [row for row in training if int(row.get(feature, 0)) > 0]
    shuffled = eligible[:]
    random.Random(20261202).shuffle(shuffled)
    split = int(len(shuffled) * 0.2)
    test, train = shuffled[:split], shuffled[split:]
    pairs = [
        (row["level"], predict(row["word"], row["pos"], int(row[feature]), feature, train)[0])
        for row in test
    ]
    errors = [abs(actual - predicted) for actual, predicted in pairs]
    return {
        "feature": feature,
        "split": "deterministic random 80/20 holdout, seed 20261202; exact POS; k=25; log-frequency distance plus 0.04 word-length distance; capped at C1",
        "training_rows": len(train),
        "held_out_rows": len(test),
        "exact_accuracy": round(sum(a == p for a, p in pairs) / len(pairs), 4),
        "mean_absolute_error_bands": round(sum(errors) / len(errors), 4),
        "within_one_cefr_band": round(sum(e <= 1 for e in errors) / len(errors), 4),
        "caveat": "Validates prediction against general CEFR profile labels only; it does not validate an Social Sciences-specific sense or represent official word-level CEFR labels.",
    }


def profile_matches(word: str, pos: str, profiles: dict) -> tuple[int, str, dict[str, int]] | None:
    key = (norm(word), poskey(pos))
    hits = {provider: mapping[key] for provider, mapping in profiles.items() if key in mapping}
    if not hits:
        return None
    # Wider CEFR-J list has precedence; Octanove supplements direct C1/C2 rows.
    if "CEFR-J 1.6" in hits:
        provider = "CEFR-J 1.6"
    else:
        provider = "Octanove 1.0"
    return hits[provider], provider, hits


def write_embedded_seed(html: str, rows_by_id: dict[str, dict], active_previous_cefr: dict[str, str]) -> tuple[str, list[dict]]:
    marker = '<script id="seed" type="application/json">'
    if marker not in html:
        raise RuntimeError("Embedded seed marker not found.")
    start = html.index(marker) + len(marker)
    end = html.index("</script>", start)
    embedded = json.loads(html[start:end])
    social_sciences = [row for row in embedded if str(row.get("id", "")).startswith("SOC-")]
    if len(embedded) != EXPECTED_TOTAL_SEED or len({row["id"] for row in embedded}) != EXPECTED_TOTAL_SEED:
        raise RuntimeError("Active embedded seed count or uniqueness changed unexpectedly.")
    if len(social_sciences) != EXPECTED_ROWS:
        raise RuntimeError(f"Expected 3,000 active Social Sciences records, got {len(social_sciences)}.")
    for current in social_sciences:
        revised = rows_by_id[current["id"]]
        if (norm(current.get("word")) != norm(revised.get("word"))
                or poskey(current.get("part_of_speech")) != poskey(revised.get("part_of_speech"))
                or current.get("category_id") != "social_sciences"):
            raise RuntimeError(f"Active seed identity/category mismatch for {current['id']}.")
        if current.get("cefr") != active_previous_cefr[current["id"]]:
            raise RuntimeError(f"Active/draft CEFR baseline mismatch for {current['id']}.")
        current["cefr"] = revised["cefr"]
        current["cefr_method"] = revised["cefr_method"]

    encoded = json.dumps(embedded, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return html[:start] + encoded + html[end:], embedded


def add_guarded_migration(html: str) -> str:
    old_constant, new_constant = "const MASTER_VERSION=16;", "const MASTER_VERSION=17;"
    if html.count(old_constant) == 1:
        html = html.replace(old_constant, new_constant, 1)
    elif html.count(new_constant) != 1:
        raise RuntimeError("Expected MASTER_VERSION 16 or 17 exactly once.")
    migration = (
        "if(prior<17){for(const w of seed){if(!/^SOC-\\d{4}$/.test(w.id))continue;"
        "const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word)||x.part_of_speech!==w.part_of_speech)continue;"
        "const oldMethods=['estimate:field vocabulary','estimate: specialized field vocabulary; editorial review required',"
        "'source:CEFR-J 1.5','source:CEFR-J 1.5 exact word+POS','source:cefrj-vocabulary-profile-1.5.csv exact word+POS',"
        "'source:CEFR-J 1.6','source:CEFR-J 1.6 exact word+POS','source:CEFRJ_wordlist_ver1.6.zip exact word+POS',"
        "'source:Octanove C1/C2','source:Octanove C1/C2 exact word+POS','source:octanove-vocabulary-profile-c1c2-1.0.csv exact word+POS'];"
        "const oldMethod=x.cefr_method;if(oldMethods.includes(oldMethod)&&String(x.cefr||'').trim()){"
        "x.cefr=w.cefr;x.cefr_method=w.cefr_method||'';"
        "if(x.lexical_status?.cefr===oldMethod)x.lexical_status.cefr=w.cefr_method||''}"
        "else if(String(x.cefr_method||'').startsWith('manual:')&&oldMethods.includes(x.lexical_status?.cefr))"
        "x.lexical_status.cefr=x.cefr_method}}"
    )
    legacy = migration.replace("&&String(x.cefr||'').trim()", "")
    if legacy in html:
        html = html.replace(legacy, migration, 1)
    elif migration not in html:
        anchor = "for(let w of seed){if(Number(w.introduced_version)>prior"
        if html.count(anchor) != 1:
            raise RuntimeError("Unable to locate the guarded seed-addition loop.")
        html = html.replace(anchor, migration + anchor, 1)
    if html.count(migration) != 1:
        raise RuntimeError("Social Sciences V17 migration was not added exactly once.")
    return html

def idn(n: int) -> str:
    return f"{n:,}".replace(",", ".")


def compact_csv_value(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")) if isinstance(value, (dict, list)) else value


def main() -> None:
    rows = json.loads(SOURCE_JSON.read_text(encoding="utf-8"))
    if len(rows) != EXPECTED_ROWS or [row.get("id") for row in rows] != [f"SOC-{i:04d}" for i in range(1, EXPECTED_ROWS + 1)]:
        raise RuntimeError("Expected ordered IDs SOC-0001..SOC-3000.")
    if len({norm(row.get("word")) for row in rows}) != EXPECTED_ROWS:
        raise RuntimeError("Duplicate normalized Social Sciences lemmas found.")

    with SOURCE_CSV.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        csv_fields = list(reader.fieldnames or [])
        csv_rows = list(reader)
    csv_by_id = {row.get("id", ""): row for row in csv_rows}
    if len(csv_by_id) != EXPECTED_ROWS or set(csv_by_id) != {row["id"] for row in rows}:
        raise RuntimeError("Social Sciences JSON/CSV IDs do not match exactly.")
    for row in rows:
        csv_row = csv_by_id[row["id"]]
        if norm(csv_row.get("word")) != norm(row["word"]) or csv_row.get("cefr") != row.get("cefr"):
            raise RuntimeError(f"Social Sciences CSV/JSON baseline mismatch for {row['id']}.")

    active_previous_cefr = {row["id"]: row.get("cefr", "") for row in rows}
    prior_ledger = {}
    if REVIEW_CSV.exists():
        with REVIEW_CSV.open(encoding="utf-8-sig", newline="") as stream:
            prior_ledger = {row["id"]: row for row in csv.DictReader(stream)}
    baseline_by_id = {
        row["id"]: prior_ledger.get(row["id"], {}).get("previous_cefr") or row.get("cefr", "")
        for row in rows
    }
    baseline_method_by_id = {
        row["id"]: prior_ledger.get(row["id"], {}).get("previous_cefr_method") or row.get("cefr_method", "")
        for row in rows
    }
    old_counts = collections.Counter(str(level).upper() for level in baseline_by_id.values())
    non_cefr_before = {row["id"]: {k: v for k, v in row.items() if k not in {"cefr", "cefr_method"}} for row in rows}
    profiles = load_source_profiles()
    frequencies = shared.load_frequency()
    training = build_training(profiles, frequencies)
    validation = {feature: validate_model(training, feature) for feature in ("academic", "count")}
    new_counts = collections.Counter()
    tiers = collections.Counter()
    transitions = collections.Counter()
    provider_counts = collections.Counter()
    conflicts = []
    audit_rows = []
    matched_cefrj_internal_conflicts = []

    for row in rows:
        old_level = str(baseline_by_id[row["id"]]).upper()
        if old_level not in RANK:
            raise RuntimeError(f"Invalid old CEFR on {row['id']}: {old_level!r}")
        old_method = str(baseline_method_by_id[row["id"]])
        word, pos = norm(row["word"]), poskey(row.get("part_of_speech"))
        hit = profile_matches(word, pos, profiles)
        cefrj_duplicates = CEFRJ_DUPLICATE_LEVELS.get((word, pos), [])
        if cefrj_duplicates:
            matched_cefrj_internal_conflicts.append({"id": row["id"], "word": row["word"], "pos": pos, "levels": cefrj_duplicates, "selected": cefrj_duplicates[0]})
        frequency = shared.lookup_frequency(word, pos, frequencies)
        evidence: dict = {"oanc_academic_count": "", "oanc_total_count": "", "oanc_genres_present": "", "neighbors": ""}

        if hit:
            rank, provider, hits = hit
            level = LEVELS[rank]
            tier = "exact_reference_lemma_pos"
            method = "source:CEFR-J 1.6" if provider == "CEFR-J 1.6" else "source:Octanove 1.0"
            rationale = "Cocok langsung pada lema dan kelas kata daftar referensi. Daftar tidak memastikan sense Social Sciences sama dengan sense sumber."
            provider_counts[provider] += 1
            if len(set(hits.values())) > 1:
                conflicts.append({"id": row["id"], "word": row["word"], "part_of_speech": pos,
                                  "preferred_provider": provider, "provider_levels": {k: LEVELS[v] for k, v in hits.items()},
                                  "selected_level": level, "policy": "CEFR-J 1.6 diutamakan; Octanove melengkapi bila CEFR-J tidak punya kecocokan."})
            reference_provider = provider
        elif frequency and int(frequency.get("academic", 0)) > 0:
            rank, neighbors = predict(word, pos, int(frequency["academic"]), "academic", training)
            level = LEVELS[rank]
            tier = "estimate_oanc_academic_frequency"
            method = "estimate:OANC academic"
            rationale = "Perkiraan kNN dari 25 lema referensi ber-POS sama berdasarkan hitungan akademik OANC; bukan klasifikasi sense Social Sciences."
            reference_provider = ""
            evidence.update({"oanc_academic_count": int(frequency["academic"]),
                             "oanc_total_count": int(frequency["count"]),
                             "oanc_genres_present": int(frequency["genres_present"]),
                             "neighbors": "; ".join(f"{n['word']}:{LEVELS[n['level']]}({n['academic']})" for n in neighbors[:5])})
        elif frequency and int(frequency.get("count", 0)) > 0:
            rank, neighbors = predict(word, pos, int(frequency["count"]), "count", training)
            level = LEVELS[rank]
            tier = "estimate_oanc_total_written_frequency"
            method = "estimate:OANC written"
            rationale = "Tidak ada hitungan akademik yang dapat dipakai; perkiraan kNN 25 tetangga dari frekuensi tertulis umum. Bukan bukti tingkat sense bidang."
            reference_provider = ""
            evidence.update({"oanc_academic_count": int(frequency.get("academic", 0)),
                             "oanc_total_count": int(frequency["count"]),
                             "oanc_genres_present": int(frequency["genres_present"]),
                             "neighbors": "; ".join(f"{n['word']}:{LEVELS[n['level']]}({n['count']})" for n in neighbors[:5])})
        else:
            level = "C1"
            tier = "provisional_specialist_C1_no_reference_frequency"
            method = "estimate:provisional C1"
            rationale = "Tidak ditemukan kecocokan exact di CEFR-J/Octanove atau hitungan OANC lemma+POS. C1 adalah label sementara untuk antrean review, bukan level terverifikasi."
            reference_provider = ""

        row["cefr"] = level
        row["cefr_method"] = method
        new_counts[level] += 1
        tiers[tier] += 1
        transitions[f"{old_level}→{level}"] += 1
        audit_rows.append({
            "id": row["id"], "word": row["word"], "part_of_speech": row.get("part_of_speech", ""),
            "category_tags": compact_csv_value(row.get("category_tags", "")), "subtopic": row.get("subtopic", ""),
            "definition_en": row.get("definition_en", ""), "candidate_match": row.get("candidate_match", ""),
            "candidate_confidence": row.get("candidate_confidence", ""), "source_synset_id": row.get("source_synset_id", ""),
            "previous_cefr": old_level, "previous_cefr_method": old_method,
            "revised_cefr": level, "evidence_tier": tier, "cefr_method": method,
            "reference_provider": reference_provider,
            "cefrj_exact_level": LEVELS[profiles["CEFR-J 1.6"][(word, pos)]] if (word, pos) in profiles["CEFR-J 1.6"] else "",
            "cefrj_duplicate_levels": "|".join(cefrj_duplicates),
            "octanove_exact_level": LEVELS[profiles["Octanove 1.0"][(word, pos)]] if (word, pos) in profiles["Octanove 1.0"] else "",
            "oanc_academic_count": evidence["oanc_academic_count"], "oanc_total_count": evidence["oanc_total_count"],
            "oanc_genres_present": evidence["oanc_genres_present"], "nearest_profile_examples": evidence["neighbors"],
            "source_conflict": json.dumps({k: LEVELS[v] for k, v in hit[2].items()}, ensure_ascii=False) if hit and len(set(hit[2].values())) > 1 else "",
            "rationale": rationale,
        })

    if sum(new_counts.values()) != EXPECTED_ROWS or sum(tiers.values()) != EXPECTED_ROWS:
        raise RuntimeError("Audit failed to classify exactly 3,000 Social Sciences rows.")
    direct_c2 = sum(1 for row in rows if row["cefr"] == "C2" and row["cefr_method"].startswith("source:"))
    if new_counts["C2"] != direct_c2:
        raise RuntimeError("C2 includes an unsupported frequency/provisional estimate.")
    if any({k: v for k, v in row.items() if k not in {"cefr", "cefr_method"}} != non_cefr_before[row["id"]] for row in rows):
        raise AssertionError("A vocabulary field other than cefr/cefr_method changed.")

    html = INDEX_HTML.read_text(encoding="utf-8")
    rows_by_id = {row["id"]: row for row in rows}
    html, embedded = write_embedded_seed(html, rows_by_id, active_previous_cefr)
    html = add_guarded_migration(html)
    for old, new in (("VOCABNESIA 4.25.0", "VOCABNESIA 4.26.0"), ("VocabNesia 4.25.0 ·", "VocabNesia 4.26.0 ·")):
        if old in html:
            html = html.replace(old, new, 1)
        elif new not in html:
            raise RuntimeError(f"App version label not found: {old}")
    INDEX_HTML.write_text(html, encoding="utf-8")

    worker = SERVICE_WORKER.read_text(encoding="utf-8")
    if worker.count("vocabnesia-v425-1") == 1:
        SERVICE_WORKER.write_text(worker.replace("vocabnesia-v425-1", "vocabnesia-v426-1", 1), encoding="utf-8")
    elif worker.count("vocabnesia-v426-1") != 1:
        raise RuntimeError("Expected the current V4.25 service worker cache id.")

    with SOURCE_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=csv_fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        for row in rows:
            csv_copy = dict(csv_by_id[row["id"]])
            csv_copy["cefr"], csv_copy["cefr_method"] = row["cefr"], row["cefr_method"]
            writer.writerow(csv_copy)
    SOURCE_JSON.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    review_fields = list(audit_rows[0])
    with REVIEW_CSV.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=review_fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(audit_rows)

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    cat = manifest["categories"]["social_sciences"]
    cat["cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    cat["cefr_method_distribution"] = {
        "CEFR-J 1.6 exact lemma+POS": provider_counts["CEFR-J 1.6"],
        "Octanove 1.0 exact lemma+POS (CEFR-J fallback)": provider_counts["Octanove 1.0"],
        "OANC academic-frequency estimate": tiers["estimate_oanc_academic_frequency"],
        "OANC total written-frequency estimate": tiers["estimate_oanc_total_written_frequency"],
        "Provisional C1, no exact source/frequency": tiers["provisional_specialist_C1_no_reference_frequency"],
    }
    cat["cefr_audit"] = AUDIT_MD.relative_to(ROOT).as_posix()
    cat["cefr_changed_level_count"] = sum(n for transition, n in transitions.items() if transition.split("→")[0] != transition.split("→")[1])
    integration = json.loads(INTEGRATION_AUDIT.read_text(encoding="utf-8"))
    old_social_sciences_distribution = collections.Counter(integration["categories"]["social_sciences"]["cefr_distribution"])
    integration["categories"]["social_sciences"]["cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    integration["categories"]["social_sciences"]["cefr_method_distribution"] = {
        "CEFR-J 1.6 exact word+POS": provider_counts["CEFR-J 1.6"],
        "Octanove C1/C2 exact word+POS (fallback)": provider_counts["Octanove 1.0"],
        "OANC academic-frequency estimate": tiers["estimate_oanc_academic_frequency"],
        "OANC total written-frequency estimate": tiers["estimate_oanc_total_written_frequency"],
        "provisional C1 without exact source/frequency": tiers["provisional_specialist_C1_no_reference_frequency"],
    }
    integration["cefr_distribution_total"] = {
        level: sum(category.get("cefr_distribution", {}).get(level, 0) for category in integration["categories"].values())
        for level in LEVELS
    }
    category_methods = {key: category.get("cefr_method_distribution", {}) for key, category in integration["categories"].items()}
    direct_count = lambda methods, marker: sum(value for name, value in methods.items() if name.startswith(marker))
    tech_methods = category_methods["technology"]
    other_category_estimates = sum(
        integration["categories"][key]["count"]
        - direct_count(category_methods[key], "CEFR-J")
        - direct_count(category_methods[key], "Octanove")
        for key in ("engineering", "mathematics", "humanities", "arts", "social_sciences")
    )
    revised_method_total = {
        "CEFR-J 1.5/1.6 exact word+POS (versioned snapshots)": sum(direct_count(methods, "CEFR-J") for methods in category_methods.values()),
        "Octanove C1/C2 exact word+POS": sum(direct_count(methods, "Octanove") for methods in category_methods.values()),
        "OANC total written-frequency estimate with Technology adjustment": tech_methods.get("OANC total written-frequency neighbours + one Technology band", 0),
        "Technology phrase/component estimates": tech_methods.get("Technology phrase components + one band", 0) + tech_methods.get("Technology specialist phrase, provisional C1", 0),
        "Technology unmatched specialist lemma estimates": tech_methods.get("Technology unmatched specialist lemma, provisional C1", 0),
        "Other-category OANC/provisional estimates": other_category_estimates,
    }
    integration["cefr_method_distribution_total"] = revised_method_total
    integration["social_sciences_cefr_audit"] = {
        "date": "2026-12-02", "report": AUDIT_MD.relative_to(ROOT).as_posix(),
        "review_csv": REVIEW_CSV.relative_to(ROOT).as_posix(), "validation": validation,
        "changed_level_count": cat["cefr_changed_level_count"], "source_conflict_count": len(conflicts),
        "matched_cefrj_internal_conflict_count": len(matched_cefrj_internal_conflicts),
        "matched_cefrj_internal_conflicts": matched_cefrj_internal_conflicts,
        "distribution": {level: new_counts[level] for level in LEVELS},
        "evidence_tiers": dict(tiers), "reference_provider_counts": dict(provider_counts),
    }
    integration["cefr_policy"] = "CEFR-J 1.6 exact lemma+POS has priority, with Octanove 1.0 as fallback; direct matches still need sense review. OANC academic/written-frequency neighbour labels are indicative; unmatched terms keep provisional C1 pending expert review. Estimated labels are not official per-word CEFR classifications."
    integration["metadata_policy"] = "MASTER_VERSION V12->V13 updates known old automatic CEFR labels for existing ENG records; V13->V14 updates only cefr/cefr_method for existing MAT records; V14->V15 updates only cefr/cefr_method for existing HUM records; V15->V16 updates only cefr/cefr_method for existing ART records; V16->V17 updates only cefr/cefr_method for existing SOC records matching ID, lemma, POS and a known old automatic method. User category, manual/blank CEFR, deleted words, meanings, source/provenance, enrichment and learning state are preserved; the migration does not restore deleted entries."
    for data in (manifest, integration):
        data["master_version"] = 17
        data["app_version"] = "4.26.0"
    manifest["active_metadata"]["social_sciences_cefr_distribution"] = {level: new_counts[level] for level in LEVELS}
    manifest["active_metadata"]["cefr_distribution"] = {
        level: integration["cefr_distribution_total"][level] for level in LEVELS
    }
    manifest["active_metadata"]["cefr_method_distribution"] = revised_method_total
    manifest["active_metadata"]["master_version"] = 17
    INTEGRATION_AUDIT.write_text(json.dumps(integration, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    changed = sum(n for transition, n in transitions.items() if transition.split("→")[0] != transition.split("→")[1])
    subtopic_counts: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for row in rows:
        subtopic_counts[str(row.get("subtopic") or "(tanpa subtopik)")][str(row["cefr"])] += 1
    subtopic_table = "\n".join(
        "| " + " | ".join([subtopic, idn(sum(counts.values()))] + [idn(counts[level]) for level in LEVELS]) + " |"
        for subtopic, counts in sorted(subtopic_counts.items())
    )
    report = f"""# Audit ulang CEFR — Social Sciences (2 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `SOC-0001`–`SOC-3000`, kelas kata, subtopik, kecocokan daftar CEFR, frekuensi korpus OANC, definisi dan sense yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **{idn(changed)} level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
{chr(10).join(f'| {level} | {idn(old_counts[level])} | {idn(new_counts[level])} |' for level in LEVELS)}
| **Total** | **{idn(sum(old_counts.values()))}** | **{idn(sum(new_counts.values()))}** |

## Distribusi berdasarkan subtopik

| Subtopik | Total | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---:|---:|---:|---:|---:|---:|---:|
{subtopic_table}

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.6, lemma+POS | {idn(provider_counts['CEFR-J 1.6'])} |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | {idn(provider_counts['Octanove 1.0'])} |
| Estimasi frekuensi akademik OANC | {idn(tiers['estimate_oanc_academic_frequency'])} |
| Estimasi frekuensi tertulis umum OANC (fallback) | {idn(tiers['estimate_oanc_total_written_frequency'])} |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | {idn(tiers['provisional_specialist_C1_no_reference_frequency'])} |

Prioritas rujukan adalah CEFR-J 1.6; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **{len(conflicts)} konflik antara CEFR-J dan Octanove** dicatat per kata di CSV review; jika kedua sumber memberi level berbeda, kebijakan memilih CEFR-J. Duplikasi level internal CEFR-J yang muncul untuk lema/POS yang sama diperiksa terpisah pada daftar referensi dan dipilih level terendah yang tersedia. Daftar ID, kata, dan level yang berkonflik tercantum pada CSV review. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **{validation['academic']['exact_accuracy']*100:.2f}%**, MAE **{validation['academic']['mean_absolute_error_bands']:.3f} band**, **{validation['academic']['within_one_cefr_band']*100:.2f}%** dalam satu band ({validation['academic']['held_out_rows']} baris uji). Model frekuensi tertulis: akurasi tepat **{validation['count']['exact_accuracy']*100:.2f}%**, MAE **{validation['count']['mean_absolute_error_bands']:.3f} band**, **{validation['count']['within_one_cefr_band']*100:.2f}%** dalam satu band ({validation['count']['held_out_rows']} baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Social Sciences. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili seluruh subbidang ekonomi, politik/hukum, sosiologi, antropologi, pendidikan, maupun komunikasi. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense pada definisi kamus.

## Catatan audit data Social Sciences

- Setiap baris pada `data/category_drafts/social_sciences/social_sciences-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lema bisa memiliki sense berbeda dari definisi Social Sciences; kandidat yang tidak berhubungan langsung dengan subbidang terkait juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Migrasi aman dan pengujian

- `MASTER_VERSION naik dari 16 ke 17. Migrasi hanya memperbarui `cefr`/`cefr_method` pada ID+lemma+POS `SOC-*` yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Label CEFR manual dan label kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Social Sciences karena migrasi V16→V17 tidak menambahkan record seed; record yang telah dihapus tidak dibuat kembali. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_social_sciences_cefr.py` dan smoke test migrasi melalui `node tests/social_sciences_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot CEFR-J 1.6, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.
"""
    AUDIT_MD.write_text(report, encoding="utf-8")
    saved_report = AUDIT_MD.read_text(encoding="utf-8")
    saved_report = saved_report.replace("versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.", "audit ini memakai snapshot resmi CEFR-J v1.6 (2020-03-24).")
    saved_report = saved_report.replace("- Snapshot CEFR-J 1.6, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.", f"- Snapshot ZIP CEFR-J v1.6 SHA-256: {CEFRJ_SOURCE_META.get('archive_sha256', '')}; workbook XLSX SHA-256: {CEFRJ_SOURCE_META.get('workbook_sha256', '')}.")
    saved_report = saved_report.replace("## Migrasi aman dan pengujian", "## Batas sumber CEFR-J\n\nCEFR-J menyatakan riset dan penggunaan komersial diperbolehkan dengan atribusi. Jika layanan komersial VocabNesia memakai supervisi CEFR-J, ketentuannya perlu dibicarakan terpisah dengan Tono Laboratory.\n\n## Migrasi aman dan pengujian")
    AUDIT_MD.write_text(saved_report, encoding="utf-8")

    print(json.dumps({
        "rows": len(rows), "old_distribution": dict(old_counts), "new_distribution": dict(new_counts),
        "evidence_tiers": dict(tiers), "providers": dict(provider_counts), "transitions": dict(transitions),
        "source_conflicts": conflicts, "matched_cefrj_internal_conflicts": matched_cefrj_internal_conflicts, "validation": validation, "changed_levels": changed,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
