# Mathematics Games and Practice QA — 2026-12-02

## Scope

Checked all 3,000 active `MAT-0001`–`MAT-3000` seed rows together with their ID-and-lemma-matched Indonesian translation drafts in `data/subject-translation-drafts-v1.js`. The game audit covers Flashcard, Tebak Arti, Tebak Kata, Ketik Kata, Cocokkan Kata, Susun Huruf, Crossword Puzzle, and the five-question Daily Challenge.

The changes are limited to game eligibility, answer-choice selection, and game hints. The Mathematics seed words, Indonesian meanings, definitions, CEFR values, source metadata, IDs, and users' saved learning data were not edited. `MASTER_VERSION` stays 14; no user data migration is needed.

## Findings and fixes

- All 3,000 active Mathematics rows have a matching Indonesian translation draft. Ten translations contain the English answer itself. Those rows are removed from recall-based targets and distractors in quizzes, typing, matching, scramble, Crossword, and Daily Challenge. They remain available in reversible Flashcards.
- Seventy-one English definitions contain the target lemma or one of its aliases. Mathematics game hints now suppress those definitions, including on question and Crossword screens, while retaining the topic and part-of-speech labels.
- Multiple-choice options are restricted to Mathematics even when the category selector is set to “Semua kategori”. When CEFR is set to all levels, choices match the target's CEFR. All 2,990 safe targets have three distinct same-category/same-level alternatives; 2,983 also have three alternatives of the same part of speech. Seven targets fall back to another part of speech within their CEFR level. Five CEFR/POS groups need that fallback; no CEFR level lacks four distinct choices.
- Cocokkan Kata has 1,923 distinct safe pairs after duplicate translations, synonyms, and spelling variants are collapsed. Susun Huruf supports 1,660 safe single-word targets. Crossword has 1,271 safe entries of supported length before duplicate filtering and 944 unique candidates after filtering.
- The Daily Challenge still draws across the vocabulary collection; a Mathematics question receives answer-safe Mathematics-only options. The smoke check generates five safe Mathematics challenge IDs.

Answer-leaking translations: `MAT-0302`, `MAT-0658`, `MAT-0848`, `MAT-1809`, `MAT-1815`, `MAT-1853`, `MAT-2495`, `MAT-2642`, `MAT-2643`, and `MAT-2695`. The per-word CSV lists all 3,000 rows, per-game readiness, prompt/definition leaks, distractor counts, source candidate, and editorial review notes: `data/category_drafts/mathematics/mathematics-games-review.csv`.

## Verification

- `node tools/audit_mathematics_games.js` — checks all 3,000 ID+lemma translation matches, answer and definition leaks, matching aliases, word-form constraints, CEFR/POS distractor pools, and Crossword readiness; writes the per-word CSV.
- `node tests/mathematics_games_quality_smoke.js` — verifies every safe target has three in-category, same-CEFR alternatives; exercises sparse POS fallback, all seven game modes plus Daily Challenge, hidden answer hints, and a Crossword with actual intersections.
- Regression checks cover Science, Technology, Engineering, Crossword, Daily Challenge, Mathematics CEFR, category management, dashboard, and V3.5 data integrity. Results are also recorded in `docs/QA.md`.
- UI/cache version: V4.21.0 and `vocabnesia-v421-1`. The master vocabulary version is unchanged.

## Editorial limits

The Indonesian translations and all 3,000 Mathematics source candidates are still editorial drafts. The audit prevents mechanically detectable answer leaks, repeated/aliased choices, cross-category distractors, and answer-revealing definitions; it does **not** certify that every source sense, topic assignment, translation, or CEFR level is academically correct. Some clearly off-topic candidate senses remain in the Mathematics seed (for example, `MAT-3000 juvenile diabetes`) and are marked for follow-up editorial curation in the per-word review file. These vocabulary issues were left untouched by this game-focused change.

No live production IndexedDB, cross-device cloud sync, or manual human review of all 3,000 definitions/translations was performed.
