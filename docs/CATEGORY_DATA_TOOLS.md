# Import, export, and category bulk update

## Per-category import and export

Open **Kategori → Impor, ekspor & pembaruan per kategori** and select a category, including **Tanpa kategori**.

- CSV and JSON exports contain the selected category's vocabulary fields.
- Excel export and **Unduh form Excel bulk update** produce an XLSX workbook. The first sheet, Data, contains the stable ID and editable vocabulary fields; the second sheet, Petunjuk, explains the update rules. An empty category still exports its headers and instructions.
- **Impor kosakata ke kategori ini** opens the existing bulk importer with the selected category locked as the destination. The file's category column is ignored for that operation. Existing duplicate words are skipped; the import adds new records and never replaces existing words.

Exports from this screen do not contain favorite state, reviews, activity, XP, or account data. The full JSON backup in **Data & pengaturan** remains the recovery format for a complete local state.

## Excel bulk update

Download the workbook for the category being updated, edit the Data sheet, and upload the XLSX file in the same category panel.

- Keep the ID column unchanged. Updates match by ID and are accepted only while that word is still in the selected source category.
- A blank cell means **leave the current value unchanged**. Use __CLEAR__ to clear an optional field. meaning_id cannot be cleared.
- Category changes must name a category that already exists. Use __CLEAR__ in category to move a word to **Tanpa kategori**.
- The workbook may update word, meaning, part of speech, category, definition, IPA, synonyms, antonyms, examples, usage, spelling variants, CEFR, and the structured lexical relation fields. Structured values accept JSON arrays; IPA variants and spelling variants also accept comma- or semicolon-separated text.
- The app previews row matches, changes, and validation problems. It applies the batch only when every row is valid. Duplicate IDs, IDs outside the selected category, unknown destination categories, invalid required values, CEFR errors, and duplicate resulting words block the entire batch.
- The save uses the app's existing atomic IndexedDB transaction and revision check. If another tab changes the data after preview, upload the workbook again to revalidate it.
- IDs, favorites, reviews, activity, XP, streaks, history, source/provenance, lexical status, legacy category tags, and import history are not writable from this workbook. Those fields remain on the existing records.

The update workbook reads the first worksheet, like the existing XLSX importer. Formulas are not executed. Use the exported workbook so the first sheet and stable IDs are present.

## Limits

The app retains its existing 20 MB file limit and 10,000-row import limit. Updates never create missing words; use **Impor kosakata ke kategori ini** to add new words. A category must be created in Category Manager before it can be selected as an update destination.
