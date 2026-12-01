# Arts games and practice quality audit — 2026-12-02

## Scope and data protection

Audited all 3,000 active Arts seed IDs (`ART-0001`–`ART-3000`). The audit joined the translation sidecar only when both ID and English lemma match; all 3,000 rows had a matching Indonesian draft. It checked prompts and answers for Flashcards, multiple choice, reverse multiple choice, typing, matching, scramble, Crossword Puzzle, and Daily Challenge eligibility. It also checked distractor uniqueness, category and CEFR boundaries, hint leakage, and Crossword intersections.

No vocabulary, meaning, CEFR label, tag, source, user progress, favorite, XP, activity, history, or database migration was changed. `MASTER_VERSION` remains 16. The app version and offline cache are V4.25.0 / `vocabnesia-v425-1`.

## Findings and behavior

| Check | Result |
| --- | ---: |
| Active Arts rows and matching translations | 3,000 / 3,000 |
| Flashcards available | 3,000 |
| Safe recall prompts | 2,969 |
| Translation prompts containing the answer lemma/alias | 31 |
| English definitions containing the answer lemma/alias; hidden when used as a hint | 58 |
| Safe, distinct matching rows | 2,090 |
| Safe words usable in scramble | 1,723 |
| Safe Crossword words of 5–11 letters | 1,475 |
| Unique safe Crossword candidates | 1,158 |

The 31 answer-revealing translations remain unchanged in the dictionary and on reversible flashcards. They are excluded from recall-based question modes: multiple choice, reverse multiple choice, typing, matching, scramble, Crossword, and Daily Challenge. All six Arts topic tags and parts of speech now appear in practice hints. The 58 English definitions that contain the answer are omitted from those hints; the topic and part-of-speech hint remains.

Every one of the 2,969 safe targets can receive three distinct wrong answers from Arts and the target's CEFR level, including when the learner has selected “all levels.” 2,963 targets also get three distractors with the same part of speech. Six sparse targets use another part of speech but remain in Arts and the same CEFR level: `ART-0041`, `ART-0663`, `ART-0665`, `ART-2110`, `ART-2129`, and `ART-2134`. No target falls back to another category or CEFR level. Equivalent meanings, lemmas, and spelling/synonym aliases are not used as distractors.

Matching removes overlapping meaning/lemma pairs. Scramble requires a single alphabetic word with at least two distinct letters. Crossword candidates are deduplicated and the runtime generator must produce at least four genuinely intersecting entries. Daily Challenge remains a five-question, cross-category feature; Arts entries are eligible only when their recall prompts pass these same checks, rather than forming a separate Arts-only challenge.

## Verification

- `node tools/audit_arts_games.js` audited every row and generated `data/category_drafts/arts/arts-games-review.csv`, with readiness flags and selected distractor IDs for each entry.
- `node tests/arts_games_quality_smoke.js` checked all 3,000 entries, safe-mode eligibility, answer-leak exclusion, runtime multiple-choice and Daily Challenge options across CEFR levels and sparse part-of-speech groups, topic hints, and an intersecting Arts Crossword.
- The broader JavaScript regression suite and deployment checks are recorded in `docs/QA.md` after release verification.

## Limits

All 3,000 Arts rows still have `subject_candidate_pending` editorial status. The audit detects literal lemma/alias leakage and structural answer ambiguity; it does not certify that each translation, definition, subject tag, example, or CEFR level is semantically correct. The current Arts CEFR distribution remains A1 36, A2 39, B1 103, B2 340, C1 2,469, and C2 13; this games audit did not reclassify those labels. Human subject and language review is still needed before treating the collection as editorially approved.

