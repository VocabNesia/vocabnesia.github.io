# Humanities games and practice QA — 2 Dec 2026

## Scope and source

Reviewed every active `HUM-*` seed record (3,000 entries), joining the existing Indonesian translation sidecar only when both the ID and English lemma match. Audited flashcards, meaning multiple choice, reverse multiple choice, typing, matching, scramble, Crossword, and Daily Challenge. This is a game-safety and mechanics audit; it does not rewrite seed records or certify lexical content.

## Findings

| Check | Result |
| --- | ---: |
| Active Humanities rows / ID+lemma translations | 3,000 / 3,000 |
| Indonesian prompts that contain the English answer or a known alias | 5 |
| Safe recall targets after filtering those prompts | 2,995 |
| English definitions that contain the answer/alias and are hidden as hints | 28 |
| Safe, distinct matching rows | 2,011 |
| Scramble-ready single-word targets | 2,116 |
| Crossword-length targets (5–11 English letters) | 1,616 |
| Unique Crossword candidates after duplicate-answer filtering | 1,224 |
| Safe targets receiving three distinct same-category, same-CEFR alternatives | 2,995 |
| Targets with three same-POS distractors | 2,987 |
| Sparse-POS targets using a different POS, same CEFR | 8 |
| Fallbacks to another CEFR level | 0 |

Answer-revealing translations are `HUM-1919`, `HUM-2405`, `HUM-2632`, `HUM-2807`, and `HUM-2827`. These five records remain available in reversible flashcards, where the learner chooses when to reveal the translation; all modes that score recall exclude them. The 28 definitions containing an answer or alias are also marked in the 3,000-row review CSV and hidden from the Humanities hint context.

The eight targets that need a different-POS option are `HUM-0194`, `HUM-0450`, `HUM-1175`, `HUM-1176`, `HUM-1177`, `HUM-1841`, `HUM-1842`, and `HUM-2163`. Their distractors remain Humanities entries at the target CEFR level. Topic and POS context remain available; a definition is shown only when the literal-answer detector marks it safe.

## CEFR and part of speech coverage

The current CEFR distribution is A1 57, A2 69, B1 166, B2 392, C1 2,292, and C2 24. Part of speech is noun 2,887, adjective 62, and verb 51. The groups have enough distinct choices at every level; no cross-level fallback is required. The game patch does not change any of these labels.

## Changes made

- Humanities joined the answer-leak exclusion used by recall-based games. A leaking item can still be opened as a flashcard.
- Humanities distractors stay within the collection, including when the game category selector is set to all collections. All-level games prefer options at the target CEFR level.
- Humanities hints show the existing topic tag and part of speech. Literal definitions containing the answer or alias are omitted.
- Existing matching, scramble, Crossword and Daily Challenge use the shared safe-target eligibility. Crossword candidates remain unique and require supported answer lengths; the generator test verifies true intersections.
- UI/cache version is V4.23.0 / `vocabnesia-v423-1`. `MASTER_VERSION` stays at 15; no vocabulary seed, user progress, favorite, XP, history, or IndexedDB migration was changed.

## Verification

Passed `node tools/audit_humanities_games.js`, `node tests/humanities_games_quality_smoke.js`, `node tests/humanities_cefr_smoke.js`, `node tests/science_games_quality_smoke.js`, `node tests/technology_games_quality_smoke.js`, `node tests/engineering_games_quality_smoke.js`, `node tests/mathematics_games_quality_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/crossword_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/analytics_dashboard_smoke.js`, `node tests/v35_data_smoke.js`, `node tests/science_seed_smoke.js`, `node tests/subject_categories_v9_smoke.js`, JavaScript syntax checks, and `git diff --check`.

## Limits for editorial review

All 3,000 translations are still machine drafts and all rows retain a Humanities candidate/pending-review source status. Candidate sense selection, topic mapping, translation correctness, and CEFR fit need an editor or subject specialist. The leak detector catches literal lemma/alias matches; it cannot identify semantic answer clues, subtly wrong distractors, or false negatives. Automated tests exercise game logic but do not simulate a production browser session, IndexedDB on the live origin, cloud synchronization, or mobile devices. The row-by-row readiness and flagged content are in `data/category_drafts/humanities/humanities-games-review.csv`.
