#!/usr/bin/env python3
"""Publish six subject collections' CEFR and classification metadata in seed V9."""
from __future__ import annotations
import json, re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
AUDIT = ROOT / "docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json"
CATEGORIES = {
    "technology": ("TEC", "technology"), "engineering": ("ENG", "engineering"),
    "mathematics": ("MAT", "mathematics"), "humanities": ("HUM", "humanities"),
    "arts": ("ART", "arts"), "social_sciences": ("SOC", "social_sciences"),
}
LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")

html = HTML.read_text(encoding="utf-8")
match = re.search(r'(<script id="seed" type="application/json">)([\s\S]*?)(</script>)', html)
if not match:
    raise SystemExit("Embedded seed is missing")
seed = json.loads(match.group(2))
if len(seed) != 24064 or len({w["id"] for w in seed}) != 24064:
    raise SystemExit("Expected 24,064 unique seed IDs; refusing to modify")
by_id = {w["id"]: w for w in seed}
summary = {}
for folder, (prefix, category_id) in CATEGORIES.items():
    source = json.loads((ROOT / f"data/category_drafts/{folder}/{folder}-3000-draft.json").read_text(encoding="utf-8"))
    if len(source) != 3000:
        raise SystemExit(f"{folder}: expected 3,000 source rows")
    for row in source:
        target = by_id.get(row["id"])
        if not target or target.get("word") != row.get("word") or target.get("category_id") != category_id:
            raise SystemExit(f"{row['id']}: active seed identity/category mismatch")
        if row.get("meaning_id") or row.get("example_en") or row.get("example_id"):
            raise SystemExit(f"{row['id']}: source prose changed; review before import")
        level = row.get("cefr")
        if level not in LEVELS:
            raise SystemExit(f"{row['id']}: invalid CEFR value {level!r}")
        raw_method = row.get("cefr_method", "").lower()
        if "cefrj" in raw_method:
            method = "source:CEFR-J 1.5"
        elif "octanove" in raw_method:
            method = "source:Octanove C1/C2"
        else:
            method = "estimate:field vocabulary"
        target["cefr"] = level
        target["cefr_method"] = method
        if not target.get("category_tags"):
            target["category_tags"] = row.get("category_tags", [])
        if not target.get("candidate_match"):
            target["candidate_match"] = row.get("candidate_match", "")
    rows = [r for r in source]
    summary[category_id] = {
        "count": len(rows), "ids": [rows[0]["id"], rows[-1]["id"]],
        "part_of_speech": dict(sorted(Counter(r["part_of_speech"] for r in rows).items())),
        "cefr_distribution": {level: sum(r["cefr"] == level for r in rows) for level in LEVELS},
        "cefr_method_distribution": dict(sorted(Counter(
            "estimate" if r["cefr_method"].startswith("estimate:") else
            "CEFR-J 1.5 exact word+POS" if "cefrj" in r["cefr_method"].lower() else
            "Octanove C1/C2 exact word+POS" for r in rows).items())),
        "subtopics": dict(sorted(Counter(r["subtopic"] for r in rows).items())),
        "candidate_match_counts": dict(sorted(Counter(r["candidate_match"] for r in rows).items())),
        "meaning_translated": sum(bool(r["meaning_id"]) for r in rows),
        "examples_written": sum(bool(r["example_en"]) for r in rows),
    }

compact = json.dumps(seed, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
html = html[:match.start(2)] + compact + html[match.end(2):]
html, n = re.subn(r"const MASTER_VERSION=\d+;", "const MASTER_VERSION=9;", html, count=1)
if n != 1:
    raise SystemExit("Could not set MASTER_VERSION=9")
old_sync = "}for(let w of seed){if(Number(w.introduced_version)>prior&&!known.has(norm(w.word))&&!ids.has(w.id)){const added={...w,added:'',favorite:false};"
new_sync = "}if(prior<9){for(const w of seed){if(!/^subject_candidate_/.test(w.source_status||''))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word))continue;if(!x.cefr&&w.cefr){x.cefr=w.cefr;x.cefr_method=w.cefr_method||''}}}for(let w of seed){if(Number(w.introduced_version)>prior&&!known.has(norm(w.word))&&!ids.has(w.id)){const added={...w,added:'',favorite:false};"
legacy_v9_sync = "if(prior<9){for(const w of seed){if(!/^subject_candidate_/.test(w.source_status||''))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word))continue;if(!x.cefr&&w.cefr){x.cefr=w.cefr_method||'';x.cefr_method=w.cefr_method||''}if(!x.category_tags?.length&&w.category_tags?.length)x.category_tags=structuredClone(w.category_tags);if(!x.candidate_match&&w.candidate_match)x.candidate_match=w.candidate_match}}"
# Correct the legacy string to mirror the previously deployed CEFR assignment exactly.
legacy_v9_sync = "if(prior<9){for(const w of seed){if(!/^subject_candidate_/.test(w.source_status||''))continue;const x=byId.get(w.id);if(!x||norm(x.word)!==norm(w.word))continue;if(!x.cefr&&w.cefr){x.cefr=w.cefr;x.cefr_method=w.cefr_method||''}if(!x.category_tags?.length&&w.category_tags?.length)x.category_tags=structuredClone(w.category_tags);if(!x.candidate_match&&w.candidate_match)x.candidate_match=w.candidate_match}}"
sync_start = html.index("function syncMaster(d)")
sync_end = html.index("function translationPending(w)", sync_start)
sync = html[sync_start:sync_end]
for stage in (legacy_v9_sync, new_sync[len("}"):]):
    sync = sync.replace(stage, "")
if sync.count(old_sync) != 1:
    raise SystemExit(f"Expected one clean V8 seed-add insertion point, found {sync.count(old_sync)}")
sync = sync.replace(old_sync, new_sync, 1)
html = html[:sync_start] + sync + html[sync_end:]
old_badge = "function cefrBadge(w){if(!w.cefr)return '';let method=String(w.cefr_method||''),kind=method.startsWith('source:')?'rujukan':method.startsWith('estimate:')?'perkiraan':'manual';return `<span class=\"tag\" title=\"${esc(method||'Label CEFR')}\">CEFR ${esc(w.cefr)} · ${esc(CEFR_LEVELS[w.cefr]||'')} · ${kind}</span>`}"
new_badge = "function cefrBadge(w){if(!w.cefr)return '';let method=String(w.cefr_method||''),kind=method.startsWith('source:')?'rujukan':method.startsWith('estimate:')?'perkiraan':'manual',detail=method==='estimate:field vocabulary'?'Perkiraan untuk kosakata bidang khusus; perlu ditinjau editor.':method==='source:CEFR-J 1.5'?'Rujukan CEFR-J 1.5 berdasarkan kecocokan kata dan kelas kata; sense khusus masih perlu ditinjau.':method==='source:Octanove C1/C2'?'Rujukan Octanove C1/C2 1.0 berdasarkan kecocokan kata dan kelas kata; sense khusus masih perlu ditinjau.':method||'Label CEFR';return `<span class=\"tag\" title=\"${esc(detail)}\">CEFR ${esc(w.cefr)} · ${esc(CEFR_LEVELS[w.cefr]||'')} · ${kind}</span>`}"
if old_badge in html:
    html = html.replace(old_badge, new_badge, 1)
elif new_badge not in html:
    raise SystemExit("Could not locate the CEFR badge renderer")
anchor = "function sourceLabel(w){return w?.source||(w?.source_synset_id?'Open English WordNet 2025 · '+w.source_synset_id+' · CC BY 4.0':'')}"
helper = "function candidateMatchBadge(w){const labels={lemma_match:'lema + definisi',synset_synonym:'sinonim satu synset',definition_match:'konteks definisi'},label=labels[w?.candidate_match];if(!label)return '';const note=w.candidate_match==='definition_match'?'Pengelompokan otomatis hanya memakai konteks definisi dan lexfile; perlu pemeriksaan bidang dan sense.':'Pengelompokan otomatis berbasis lema/synset; masih perlu pemeriksaan bidang dan sense.';return `<span class=\"tag\" title=\"${esc(note)}\">Kecocokan · ${esc(label)}</span>`}"
if helper not in html:
    if html.count(anchor) != 1:
        raise SystemExit("Could not locate source label helper")
    html = html.replace(anchor, anchor+"\n"+helper, 1)
needle = "${(w.category_tags||[]).slice(0,1).map(t=>`<span class=\"tag\">Topik: ${esc(t)}</span>`).join('')}"
slot = "${candidateMatchBadge(w)}"
if slot not in html and needle in html:
    html = html.replace(needle, needle+slot, 1)
elif slot not in html:
    raise SystemExit("Could not locate category/topik badge slot")
html = html.replace("VOCABNESIA 4.7", "VOCABNESIA 4.8", 1).replace("VocabNesia 4.7 ·", "VocabNesia 4.8 ·", 1)
HTML.write_text(html, encoding="utf-8")

sw = ROOT / "sw.js"
sw_text = sw.read_text(encoding="utf-8")
if "const CACHE='vocabnesia-v48-1';" in sw_text:
    sw_text = sw_text.replace("const CACHE='vocabnesia-v48-1';", "const CACHE='vocabnesia-v48-2';", 1)
    sw.write_text(sw_text, encoding="utf-8")
elif "const CACHE='vocabnesia-v48-2';" not in sw_text:
    raise SystemExit("Could not rotate app cache version")

all_rows = [r for folder in CATEGORIES for r in json.loads((ROOT / f"data/category_drafts/{folder}/{folder}-3000-draft.json").read_text(encoding="utf-8"))]
all_cefr_methods = Counter("estimate" if r["cefr_method"].startswith("estimate:") else "CEFR-J 1.5 exact word+POS" if "cefrj" in r["cefr_method"].lower() else "Octanove C1/C2 exact word+POS" for r in all_rows)
audit = json.loads(AUDIT.read_text(encoding="utf-8"))
audit.update({
    "app_version": "4.8", "master_version": 9,
    "cefr_distribution_total": {level: sum(r["cefr"] == level for r in all_rows) for level in LEVELS},
    "cefr_method_distribution_total": dict(sorted(all_cefr_methods.items())),
    "cefr_policy": "CEFR-J 1.5 and Octanove matches require exact word+POS but still need sense-specific review; all other levels are estimates for specialized field vocabulary. Every card marks source vs estimate and provides the review caveat.",
    "metadata_policy": "V9 adds CEFR level/method to the active seed, plus a visible category-match method. Existing user CEFR values/categories are preserved; only missing CEFR metadata is filled for the matching seed ID+lemma. Deleted records are not recreated.",
    "translation_complete": False, "examples_complete": False, "editorial_review_complete": False,
    "part_of_speech_complete": True, "subcategory_complete": True, "english_definition_complete": True,
    "practice_policy": "Entries without Indonesian meanings remain visible/searchable but are excluded from games, Daily Challenge, mastery and forecast until translated.",
    "categories": summary,
})
AUDIT.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"master_version": 9, "subject_candidates": len(all_rows), "cefr_methods": dict(sorted(all_cefr_methods.items())), "seed_json_bytes": len(json.dumps(seed, ensure_ascii=False, separators=(",", ":")).encode())}, ensure_ascii=False))
