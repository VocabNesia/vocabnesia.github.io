# IELTS collection: 3,000 words

**Release:** VocabNesia 4.28.0  
**Date:** 2 December 2026  
**Category migration:** V2 → V3  
**Vocabulary master version:** remains 17

## Change

The built-in seed keeps all 3,064 legacy records. The IELTS collection now contains exactly 3,000. The 64 additional records at the end of the old IELTS seed were all marked `unverified`; they are retained in a new `General Vocabulary` collection. The full ID and lemma list is in `data/category_drafts/ielts_3000_reclassification_2026-12-02.csv`.

No word, Indonesian meaning, ID, CEFR label, source, enrichment, learning record, favorite, XP, activity, or import history was removed. The original thematic information remains in `category_legacy` and `category_tags`.

## Existing-user migration

On load, category version 3 moves only the 64 listed seed IDs whose lemma still matches and whose current category is IELTS. A category marked as an explicit user choice is left alone. Deleted entries are never re-added. Changes go through the app's existing revision-checked IndexedDB write, so a stale tab cannot silently overwrite a newer revision.

Fresh installs and default accounts therefore show IELTS: 3,000 and General Vocabulary: 64. Users who have added words to IELTS, moved words manually, or deleted seed entries may see a different personal count; the migration preserves those choices.

## Verification

- Seed count remains 24,064 unique IDs; IELTS is 3,000 and General Vocabulary is 64.
- Existing-account, fresh-install, reload/idempotency, deletion safety, explicit category choice, favorites, review history, activity, XP, CEFR, source, and thematic metadata are covered by `tests/ielts_3000_smoke.js`.
- All 21 available JavaScript smoke tests passed for this change.
- UI version is V4.28.0 and the offline cache is `vocabnesia-v428-1`.
