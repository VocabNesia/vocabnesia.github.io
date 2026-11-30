# Category Manager — V3.6

## Category model

`category_id` identifies the current collection assigned to a word. The persistent `categories` registry in the existing IndexedDB state contains `{id, name}` records, including categories with no words. `defaultCategory` controls the category preselected for new words and imports that do not specify one. An empty category ID means “Tanpa kategori.” The existing versioned state and atomic revision-checked save mechanism are used; there is no second database or remote service.

The three thousand sixty-four built-in seed records use primary category ID `ielts` and label `IELTS`. This is a collection inside VocabNesia, not app-wide product branding. Previous thematic values remain available in `category_en`, `category_idn`, `category_legacy`, and `category_tags` for display and search. V3.5 lexical fields, IDs, word text, meanings, examples, sources, and enrichment provenance are not rewritten by this category change.

## Existing-user migration and conflicts

Schema 4 opens from schema 3 using the existing IndexedDB upgrade path. The migration considers only a word whose ID exists in the built-in seed and whose normalized spelling still matches that seed record. It does not merge missing seed records, so words previously deleted by a user stay deleted. Existing reviews, activity, favorites, XP, personal entries, and non-category word fields remain in the state being upgraded.

For a matching seed word, an existing primary category equal to the old seed category is considered inherited. It is moved to `ielts`, while its old ID and labels are kept in legacy metadata and its old Indonesian theme is retained as a tag. If the word has a different category ID, the migration preserves that explicit override and registers its category. This is the conflict rule: when an intentional user choice has exactly the same ID/value as the old seed category, IndexedDB does not record enough history to distinguish it from an untouched seed value, so the migration treats it as inherited. Existing registry names and default category are retained when valid; missing category entries are registered, and a missing default falls back to a valid registered category.

Category migration and registration are written with the upgraded state under its current revision. A stale tab cannot commit over a newer revision. If the write fails, the existing data remains available in read-only/error state; the migration does not clear the database or retry by reseeding.

## Management behavior

- Add and rename use trimmed names, a 1–60 character limit, and case-insensitive duplicate checks.
- Empty categories remain in the registry and survive reloads.
- The dictionary and add/edit word forms use the category registry. Users can select words from the visible page or all matching search results, then move the selection in one save.
- Bulk import accepts an existing registered category. A new category name in import rows is registered as a custom category when those rows are saved.
- Deleting a category requires browser confirmation and a destination category or “Tanpa kategori.” The operation moves its words and removes the registry row in one save. It does not delete word records, favorites, reviews, activity, or XP. If the removed category was the default, the chosen destination (or another registered category) becomes default.

## Verification

See `docs/QA.md` for the V3.6 checks and limitations. Automated coverage is in `tests/category_manager_smoke.js`; existing V3.5 preservation coverage remains in `tests/v35_data_smoke.js`.


## Category-scoped data tools

CSV, JSON, and Excel exports are scoped to the selected category. Category imports reuse the validated add-only importer with a locked destination. The populated Excel update workbook uses stable IDs, blank-as-no-change semantics, an explicit __CLEAR__ marker, full-batch validation, and the existing revision-checked atomic save. Learning state and source/provenance fields are protected. See docs/CATEGORY_DATA_TOOLS.md.

## English collection names (V4.9.1)

The seven built-in subject collection labels are Science, Technology, Engineering, Mathematics, Humanities, Arts, and Social Sciences. Existing category IDs are unchanged, so word assignment, filters, imports, exports, and statistics continue to refer to the same collections. The IndexedDB category migration only translates a built-in ID when its current name exactly matches its old default Indonesian label; other custom names are retained. A user rename that is exactly identical to that old label is indistinguishable from the default in saved state and will be translated. Per-word Indonesian topic fields and tags remain as-is. The header and app branding remain VocabNesia.
