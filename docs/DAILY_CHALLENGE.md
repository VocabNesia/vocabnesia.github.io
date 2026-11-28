# Daily Challenge — V3.7

Daily Challenge is a local, five-question multiple-choice session that asks for the Indonesian meaning of an English word. If fewer than five vocabulary records are available, it uses the available records.

## Selection and progress

- The challenge is created when the user starts it and remains fixed for the local calendar day.
- Selection gives up to two places to words due for review, then fills from a date-stable ordering of available words. Words shown in challenges during the previous seven days are avoided when there are enough alternatives.
- The selected word IDs, answered IDs, correct-answer count, completion date, and bonus are stored with that day's existing IndexedDB activity record.
- Leaving the session or reloading preserves answers that have already been scored. The next start resumes unanswered questions. A completed challenge cannot be replayed for more XP.
- Answers also update the existing review schedule, daily activity, streak, and base XP.

## Reward and data

Completing all questions once that day adds 25 XP to the existing activity-derived XP total. The bonus is recorded in the challenge data so refreshes and backups do not award it again. Challenge state is included in the regular JSON backup because it is part of the activity record. It remains local when cloud sync is disabled; when the user enables V4.0 account sync, it travels inside the full activity snapshot. Sync conflict behavior and setup are described in `docs/CLOUD_SYNC.md`.

This feature does not change the IndexedDB schema version or the built-in vocabulary data. See docs/QA.md for the current verification status.
