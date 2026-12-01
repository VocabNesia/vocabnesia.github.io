# Engineering Games and Practice QA — 2026-12-01

## Scope

Audited the 3,000 active `ENG-0001`–`ENG-3000` rows and the matching ID+lemma translations in `data/subject-translation-drafts-v1.js`. The audit covers Flashcard, Tebak Arti, Tebak Kata, Ketik Kata, Cocokkan Kata, Susun Huruf, Crossword Puzzle, and the five-question Daily Challenge.

The audit does not rewrite vocabulary, definitions, CEFR labels, provenance, or user learning data. It improves how the game engine selects prompts, hints, and answer choices.

## Findings and fixes

- All 3,000 terms have a non-empty Indonesian prompt in the current translation overlay. All remain marked as pending editorial review.
- Ten Indonesian prompts contain the answer term itself. They are no longer eligible as targets or distractors in recall-based games, matching, scramble, Crossword, or newly generated Daily Challenges. Flashcards retain these terms because the learner chooses to reveal the answer.
- Forty-two English definitions contain the lemma or an answer alias. The Engineering hint provider withholds those definitions while retaining the topic and part-of-speech labels.
- Multiple-choice choices now remain in Engineering when the user chooses “all categories” and an Engineering target appears. For an all-level session, the three distractors use the target's CEFR level. Matching translations, synonyms, spelling variants, and identical English answers are filtered.
- Of the 2,990 safe recall targets, 2,984 have at least three unique distractors at the same CEFR level and part of speech. Six targets need a part-of-speech fallback because their level/POS group is too small; their three choices remain inside Engineering and at the target CEFR level.
- Cocokkan Kata has 1,989 unambiguous pairs. Crossword has 1,565 safe entries of supported length before duplicate filtering and 1,212 unique candidates after it.

Answer-leaking meaning IDs: `ENG-0493`, `ENG-1112`, `ENG-1161`, `ENG-1210`, `ENG-1331`, `ENG-1381`, `ENG-1725`, `ENG-2112`, `ENG-2444`, and `ENG-2488`. All 3,000 rows, prompt text, definitions, flags, and review notes are in `data/category_drafts/engineering/engineering-games-review.csv`.

## Verification

- `node tools/audit_engineering_games.js` — exactly 3,000 rows; 2,990 safe recall targets; 10 answer leaks; 42 definition leaks; all rows exported to the review CSV.
- `node tests/engineering_games_quality_smoke.js` — tests category and CEFR isolation, answer uniqueness, all eight practice modes, the six POS fallbacks, all answer-leaking IDs, hidden definition hints, five safe Daily Challenge questions, and an intersecting Engineering Crossword.
- Regression tests cover the shared Science and Technology game rules, daily challenges, Crossword, CEFR migrations, subject collections, category management, dashboard, and V3.5 data integrity.

No master-data migration is needed (`MASTER_VERSION` remains 13). The UI release is V4.19.0 and its offline cache is renewed. No browser-based test against a production IndexedDB origin or cross-device cloud sync was run.

## Editorial limits

All 3,000 Indonesian meanings are still machine-translation drafts, and the 3,000 source candidate senses have not received a full engineering-specialist review. Some source glosses may be off-topic or may not match the intended Engineering sense. This audit can identify answer leaks, duplicate prompts, and game mechanics; it cannot certify that every source sense, Indonesian translation, or CEFR level is editorially correct. The CSV is the review list for follow-up subject-matter and language editing.
