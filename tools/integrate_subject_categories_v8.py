#!/usr/bin/env python3
"""Add six subject collections to the active seed with an additive V8 migration."""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/category_drafts"
HTML = ROOT / "index.html"
SW = ROOT / "sw.js"
AUDIT = ROOT / "docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json"
NEW_VERSION = 8
EXPECTED_BASE = 6064
TARGET = 3000
CATEGORIES = {
    "technology": ("TEC", "Technology", "Teknologi"),
    "engineering": ("ENG", "Engineering", "Rekayasa"),
    "mathematics": ("MAT", "Mathematics", "Matematika"),
    "humanities": ("HUM", "Humanities", "Humaniora"),
    "arts": ("ART", "Arts", "Seni"),
    "social_sciences": ("SOC", "Social Sciences", "Ilmu Sosial"),
}


def norm(value: object) -> str:
    return " ".join(unicodedata.normalize("NFKC", str(value or "")).strip().casefold().split())


def read_candidates() -> list[dict]:
    rows: list[dict] = []
    for folder, (prefix, en, idn) in CATEGORIES.items():
        path = DATA / folder / f"{folder}-3000-draft.json"
        source = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(source, list) or len(source) != TARGET:
            raise RuntimeError(f"{folder}: expected exactly {TARGET} candidate rows")
        expected_ids = [f"{prefix}-{n:04d}" for n in range(1, TARGET + 1)]
        ids = [r.get("id") for r in source]
        if ids != expected_ids:
            raise RuntimeError(f"{folder}: IDs are not ordered {prefix}-0001…{prefix}-3000")
        if len({norm(r.get("word")) for r in source}) != TARGET:
            raise RuntimeError(f"{folder}: duplicate normalized terms")
        for row in source:
            if row.get("category_id") != folder or row.get("category_en") != en or row.get("category_idn") != idn:
                raise RuntimeError(f"{row.get('id')}: category metadata mismatch")
            if row.get("meaning_id") or not row.get("definition_en") or not row.get("source_synset_id"):
                raise RuntimeError(f"{row.get('id')}: expected untranslated OEWN candidate with a source definition")
            try:
                tags = json.loads(row.get("category_tags", "[]"))
            except json.JSONDecodeError as exc:
                raise RuntimeError(f"{row.get('id')}: invalid category_tags") from exc
            if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
                raise RuntimeError(f"{row.get('id')}: category_tags must be a string array")
            row["category_tags"] = tags
            rows.append(row)
    if len({norm(row["word"]) for row in rows}) != len(rows):
        raise RuntimeError("Candidate terms overlap across subject categories")
    return rows


def to_runtime(row: dict) -> dict:
    prefix = row["id"].split("-", 1)[0]
    folder = next(name for name, data in CATEGORIES.items() if data[0] == prefix)
    return {
        "id": row["id"], "word": row["word"], "part_of_speech": row["part_of_speech"],
        "meaning_id": "", "category_id": folder, "category_en": row["category_en"],
        "category_idn": row["category_idn"], "definition_en": row["definition_en"],
        "source_status": "subject_candidate_pending",
        "category_tags": row["category_tags"],
        "source_synset_id": row.get("source_synset_id", ""),
        "candidate_match": row.get("candidate_match", ""),
        "introduced_version": NEW_VERSION,
    }


def replace_once(text: str, old: str, new: str, label: str) -> str:
    if new in text:
        return text
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"Expected exactly one {label} patch point, found {count}")
    return text.replace(old, new, 1)


def main() -> None:
    rows = read_candidates()
    html = HTML.read_text(encoding="utf-8")
    seed_match = re.search(r'(<script id="seed" type="application/json">)([\s\S]*?)(</script>)', html)
    if not seed_match:
        raise RuntimeError("Embedded seed JSON was not found")
    existing = json.loads(seed_match.group(2))
    version_match = re.search(r"const MASTER_VERSION=(\d+);", html)
    if not version_match:
        raise RuntimeError("MASTER_VERSION not found")
    version = int(version_match.group(1))
    subject_ids = {r["id"] for r in rows}
    embedded_ids = {r.get("id") for r in existing}
    existing_subject = embedded_ids.intersection(subject_ids)
    if existing_subject:
        if len(existing_subject) != len(subject_ids) or version != NEW_VERSION:
            raise RuntimeError("Partial subject integration found; refusing to overwrite the seed")
        existing_by_id = {r["id"]: r for r in existing}
        if any(norm(existing_by_id[r["id"]].get("word")) != norm(r["word"]) for r in rows):
            raise RuntimeError("Existing subject IDs do not match the source candidates")
        base = [r for r in existing if r.get("id") not in subject_ids]
    else:
        if version != NEW_VERSION - 1:
            raise RuntimeError(f"Expected V7 base, found MASTER_VERSION {version}")
        base = existing
    if len(base) != EXPECTED_BASE:
        raise RuntimeError(f"Expected {EXPECTED_BASE} existing IELTS + Science records, got {len(base)}")
    known = {norm(r.get("word")) for r in base}
    overlap = [r["word"] for r in rows if norm(r["word"]) in known]
    if overlap:
        raise RuntimeError(f"Candidate terms overlap current seed: {overlap[:10]}")
    merged = base + [to_runtime(r) for r in rows]
    if len({norm(r["word"]) for r in merged}) != len(merged):
        raise RuntimeError("Final seed has duplicate normalized terms")
    compact = json.dumps(merged, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = html[:seed_match.start(2)] + compact + html[seed_match.end(2):]
    html = re.sub(r"const MASTER_VERSION=\d+;", f"const MASTER_VERSION={NEW_VERSION};", html, count=1)

    html = replace_once(
        html,
        "for(let w of seed){if(Number(w.introduced_version)>prior&&!known.has(norm(w.word))&&!ids.has(w.id)){d.words.push({...w,added:'',favorite:false,example_en:w.example_en||'',example_id:w.example_id||''});known.add(norm(w.word));ids.add(w.id)}}d.seedVersion=MASTER_VERSION;return d}",
        "for(let w of seed){if(Number(w.introduced_version)>prior&&!known.has(norm(w.word))&&!ids.has(w.id)){const added={...w,added:'',favorite:false};if(!/^subject_candidate_/.test(w.source_status||'')){added.example_en=w.example_en||'';added.example_id=w.example_id||''}d.words.push(added);known.add(norm(w.word));ids.add(w.id)}}d.seedVersion=MASTER_VERSION;return d}",
        "additive sync guard")
    # The sync block above must remain the V7-guarded version already present in the base.
    sync_start = html.find("function syncMaster(d)")
    sync_end = html.find("function categoryEnsure", sync_start)
    sync = html[sync_start:sync_end]
    if "if(prior<7)" not in sync or "introduced_version)>prior" not in sync:
        raise RuntimeError("The base guarded V7 migration changed; inspect before applying V8")

    old_defaults = "const defaults=()=>categoryMigrate({version:1,seedVersion:MASTER_VERSION,categoryVersion:0,categories:[],defaultCategory:'personal',words:seed.map(w=>({...w,added:'',favorite:false,example_en:w.example_en||'',example_id:w.example_id||''})),reviews:{},activity:{},goal:10})"
    new_defaults = "const defaults=()=>categoryMigrate({version:1,seedVersion:MASTER_VERSION,categoryVersion:0,categories:[],defaultCategory:'personal',words:seed.map(w=>{const x={...w,added:'',favorite:false};if(!/^subject_candidate_/.test(w.source_status||'')){x.example_en=w.example_en||'';x.example_id=w.example_id||''}return x}),reviews:{},activity:{},goal:10})"
    html = replace_once(html, old_defaults, new_defaults, "compact fresh-install state")

    old_pending_helper = "function translationPending(w){return w?.source_status==='subject_candidate_translation_pending'&&!norm(w.meaning_id)}"
    new_pending_helper = "function translationPending(w){return /^subject_candidate_(?:pending|translation_pending)$/.test(w?.source_status||'')&&!norm(w.meaning_id)}"
    html = html.replace(old_pending_helper, new_pending_helper)
    if new_pending_helper not in html:
        html = replace_once(html, "function categoryEnsure(d,id,name){", new_pending_helper + "\nfunction categoryEnsure(d,id,name){", "pending-translation helper")
    while new_pending_helper + "\n" + new_pending_helper in html:
        html = html.replace(new_pending_helper + "\n" + new_pending_helper, new_pending_helper)
    # A compact source label keeps the active seed below the 20 MB cloud-sync limit.
    source_helper = "function sourceLabel(w){return w?.source||(w?.source_synset_id?'Open English WordNet 2025 · '+w.source_synset_id+' · CC BY 4.0':'')}"
    if source_helper not in html:
        html = replace_once(html, "function categoryEnsure(d,id,name){", source_helper + "\nfunction categoryEnsure(d,id,name){", "source-attribution helper")
    old_backup = "!norm(w.id)||!norm(w.word)||(!norm(w.meaning_id)&&!(w.source_status==='subject_candidate_translation_pending'&&norm(w.definition_en)))||ids.has(w.id)"
    new_backup = "!norm(w.id)||!norm(w.word)||(!norm(w.meaning_id)&&!(/^subject_candidate_(?:pending|translation_pending)$/.test(w.source_status||'')&&norm(w.definition_en)))||ids.has(w.id)"
    if old_backup in html:
        html = replace_once(html, old_backup, new_backup, "backup validation")
    elif new_backup not in html and "subject_candidate_translation_pending'&&norm(w.definition_en)" not in html:
        raise RuntimeError("Could not relax backup validation for untranslated subject candidates")
    html = html.replace("!['id','word','meaning_id','part_of_speech','category_id','category_en','category_idn','usage_en','added','example_en','example_id'].every(k=>str(w[k]))", "!['id','word','meaning_id','part_of_speech','category_id','category_en','category_idn','added'].every(k=>str(w[k]))||(!candidate&&['usage_en','example_en','example_id'].some(k=>!str(w[k])))")
    html = html.replace("for(let w of d.words){if(!obj(w)||!['id','word'", "for(let w of d.words){const candidate=/^subject_candidate_(?:pending|translation_pending)$/.test(w?.source_status||'')&&norm(w?.source_synset_id);if(!obj(w)||!['id','word'")
    html = html.replace("!Array.isArray(w.spelling_variants)||!w.spelling_variants.every(str)", "(!Array.isArray(w.spelling_variants)||!w.spelling_variants.every(str))&&!candidate")
    html = html.replace("if(!k||!norm(w.meaning_id))add(errors,'Kata atau arti kosong: '+w.id)", "if(!k||(!norm(w.meaning_id)&&!translationPending(w)))add(errors,'Kata atau arti kosong: '+w.id)")
    html = replace_once(html, "function statsMastery(words=data.words){const items=", "function statsMastery(words=data.words){words=words.filter(w=>!translationPending(w));const items=", "mastery filter")
    html = replace_once(html, "function statsForecast(words=data.words,today=day()){const days=", "function statsForecast(words=data.words,today=day()){words=words.filter(w=>!translationPending(w));const days=", "forecast filter")
    html = replace_once(html, "function statsGroupRows(keyFor,labelFor,words=data.words){const map=", "function statsGroupRows(keyFor,labelFor,words=data.words){words=words.filter(w=>!translationPending(w));const map=", "grouped-mastery filter")

    html = html.replace("if(translationPending(x))return false;if(translationPending(x))return false;if(translationPending(x))return false;", "if(translationPending(x))return false;")
    while "if(translationPending(x))return false;if(translationPending(x))return false;" in html:
        html = html.replace("if(translationPending(x))return false;if(translationPending(x))return false;", "if(translationPending(x))return false;")
    html = replace_once(html, "let other=shuffle(data.words).filter(x=>{", "let other=shuffle(data.words).filter(x=>{if(translationPending(x))return false;", "quiz-distractor filter")
    html = replace_once(html, "function dailyChallengeIds(){let count=Math.min(5,data.words.length),recent=new Set();", "function dailyChallengeIds(){const available=data.words.filter(w=>!translationPending(w));let count=Math.min(5,available.length),recent=new Set();", "daily challenge pool")
    html = replace_once(html, "let fresh=data.words.filter(w=>!recent.has(w.id));if(fresh.length<count)fresh=data.words.slice();", "let fresh=available.filter(w=>!recent.has(w.id));if(fresh.length<count)fresh=available.slice();", "daily challenge fallback")
    html = replace_once(html, "for(const w of ordered(data.words.filter(x=>!chosen.some(y=>y.id===x.id))))", "for(const w of ordered(available.filter(x=>!chosen.some(y=>y.id===x.id))))", "daily challenge backfill")
    html = html.replace("!translationPending(w)&&!translationPending(w)&&!translationPending(w)&&", "!translationPending(w)&&")
    html = html.replace("!translationPending(w)&&!translationPending(w)&&", "!translationPending(w)&&")
    while "!translationPending(w)&&!translationPending(w)&&" in html:
        html = html.replace("!translationPending(w)&&!translationPending(w)&&", "!translationPending(w)&&")
    html = replace_once(html, "function gamePool(whichScope=gameScope,whichCategory=gameCategory,whichCefr=gameCefr){return pool(whichScope).filter(w=>", "function gamePool(whichScope=gameScope,whichCategory=gameCategory,whichCefr=gameCefr){return pool(whichScope).filter(w=>!translationPending(w)&&", "game pool")
    html = replace_once(html, "const base=pool(gameScope).filter(w=>gameCefr==='all'||w.cefr===gameCefr)", "const base=pool(gameScope).filter(w=>!translationPending(w)&&(gameCefr==='all'||w.cefr===gameCefr))", "game category counts")
    html = replace_once(html, "const base=pool(gameScope).filter(w=>gameCategory==='all'?true:gameCategory===''?!(w.category_id||''):w.category_id===gameCategory)", "const base=pool(gameScope).filter(w=>!translationPending(w)&&(gameCategory==='all'?true:gameCategory===''?!(w.category_id||''):w.category_id===gameCategory))", "game CEFR counts")

    old_badges = "${(w.added||w.personal===true)?'<span class=\"tag\">Pribadi</span>':''}${w.translation_method&&/review required/i.test(w.translation_method)?'<span class=\"tag\">Arti perlu ditinjau</span>':''}</div>"
    new_badges = "${(w.added||w.personal===true)?'<span class=\"tag\">Pribadi</span>':''}${w.source_status?.startsWith('subject_candidate_')?'<span class=\"tag\">Kandidat · perlu ditinjau</span>':''}${translationPending(w)?'<span class=\"tag\">Terjemahan belum tersedia</span>':''}${w.translation_method&&/review required/i.test(w.translation_method)?'<span class=\"tag\">Arti perlu ditinjau</span>':''}</div>"
    if old_badges in html:
        html = replace_once(html, old_badges, new_badges, "candidate review badge")
    elif "Kandidat · perlu ditinjau" not in html:
        raise RuntimeError("Candidate review badge is missing")
    html = replace_once(html, '<p class="translation">${esc(w.meaning_id)}</p>', '<p class="translation">${esc(w.meaning_id||(translationPending(w)?\'Terjemahan Indonesia belum tersedia\':\'\'))}</p>', "pending translation fallback")
    html = replace_once(html, "${w.source?`<p class=\"source-note\">${esc(w.source)}${w.source_status==='user'?'':' · belum diverifikasi'}</p>`:''}", "${sourceLabel(w)?`<p class=\"source-note\">${esc(sourceLabel(w))}${w.source_status==='user'?'':' · belum diverifikasi'}</p>`:''}", "candidate attribution display")
    html = replace_once(html, "source:old?.source||'Personal vocabulary'", "source:old?.source||sourceLabel(old)||'Personal vocabulary'", "candidate attribution preservation")
    html = re.sub(r"VOCABNESIA 4\.6\.1", "VOCABNESIA 4.7", html, count=1)
    html = re.sub(r"VocabNesia 4\.6\.1 ·", "VocabNesia 4.7 ·", html, count=1)
    HTML.write_text(html, encoding="utf-8")

    sw = SW.read_text(encoding="utf-8")
    sw = re.sub(r"const CACHE='[^']+';", "const CACHE='vocabnesia-v47-1';", sw, count=1)
    SW.write_text(sw, encoding="utf-8")
    categories = {}
    for name in CATEGORIES:
        selected = [r for r in rows if r["category_id"] == name]
        categories[name] = {
            "count": len(selected), "ids": [selected[0]["id"], selected[-1]["id"]],
            "meanings_translated": sum(bool(r["meaning_id"]) for r in selected),
            "examples_written": sum(bool(r["example_en"]) for r in selected),
            "candidate_match_counts": dict(Counter(r["candidate_match"] for r in selected)),
        }
    audit = {
        "app_version": "4.7", "master_version": NEW_VERSION,
        "base_seed_count": len(base), "new_subject_count": len(rows),
        "total_seed_count": len(merged), "unique_normalized_words": len({norm(r["word"]) for r in merged}),
        "categories": categories,
        "migration_policy": "Introduced once at seedVersion 8. Existing deleted or same-spelling personal records are never replaced; matching user entries remain untouched. Existing reviews/favorites/activity/XP/default category/other seed enrichment remain intact. Category registry auto-registers the new subject collections.",
        "practice_policy": "Entries without Indonesian meanings are visible/searchable in the active dictionary but excluded from Daily Challenge, other games, and learning mastery/forecast metrics until a meaning is supplied.",
        "translation_complete": False, "editorial_review_complete": False,
        "source": "Open English WordNet 2025; CC BY 4.0; subject matching automated and unverified",
        "source_dataset_sha256": hashlib.sha256((DATA / "manifest.json").read_bytes()).hexdigest(),
    }
    AUDIT.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"master_version": NEW_VERSION, "base": len(base), "added": len(rows), "total": len(merged), "unique": audit["unique_normalized_words"], "audit": str(AUDIT)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
