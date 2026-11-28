# VocabNesia V3.1 — Bulk Import System

## Penggunaan
1. Buka Kamus, Tambah Kata, atau Data → Bulk Import.
2. Unduh template CSV/Excel atau pilih file CSV, TSV, TXT, JSON, XLSX. Google Sheets: File → Download → CSV. Anki: File → Export → Notes in Plain Text, kolom front/back; format HTML line break dibaca sebagai teks. Bisa tempel daftar `kata — arti`.
3. Pilih header, sesuaikan kolom (word dan meaning_id wajib), lalu Validasi & preview. Periksa statistik serta laporan masalah. Import menambah kata, bukan mengganti data. Opsi hari ini mengatur tanggal baru.
4. Setelah impor, buka permainan → vocabulary hari ini atau koleksi pribadi. Riwayat menyimpan 30 batch; undo melindungi kata yang sudah diedit/dilatih/favorit. Ekspor cadangan JSON secara berkala.

## Format
`word,meaning_id,part_of_speech,category,definition_en,ipa,ipa_us,ipa_us_variants,ipa_uk,synonyms,antonyms,synonyms_wn,antonyms_wn,word_family,collocations,lexical_provenance,lexical_status,usage_en,example_en,example_id,spelling_variants,cefr,source`.
IPA, sinonim, antonim dan CEFR yang diimpor pengguna tetap metadata yang disediakan pengguna, bukan hasil validasi otomatis. Medan terstruktur V3.5 (`ipa_us_variants`, relasi, kolokasi, provenance, status) memakai JSON array/object di sel CSV/TSV; `spelling_variants` juga menerima daftar lama dipisahkan koma/titik koma. Ekspor bulk mempertahankan objek dan array sebagai JSON, sehingga dapat diimpor kembali. Duplikat dinilai menurut bentuk kata ternormalisasi (belum mendukung multi-sense). CSV mendukung kutipan dan koma dalam kutipan. XLSX membaca worksheet pertama, nilai sel biasa/shared strings/cached; tidak mengeksekusi rumus. Tidak menerima `.xls`. Maks 20 MB dan 10.000 baris per batch; kapasitas simpan sebenarnya ditentukan kuota browser. Impor dibatalkan bila simpan gagal.

## Admin (bukan halaman admin terautentikasi)
Ekspor kandidat master JSON dari preview, telaah arti, sumber, izin publikasi dan metadata. Jalankan `python tools/admin_import.py master index.html candidates.json` untuk dry run; ulangi dengan `--apply` hanya setelah telaah. Script menambahkan ID stabil baru dan menaikkan revisi seed/cache. Pengguna lama menerima entri baru tanpa menghapus progres atau menghidupkan lagi entri seed lama yang dihapus. Cadangkan repository, lakukan pengujian, tinjau diff, commit/push secara manual. Script tidak memerlukan token atau akses jaringan. Snapshot release baru masuk `data/master-releases/`; SQLite/CSV arsip asal tetap di Drive, belum dibuat ulang otomatis. Untuk `.apkg` lama: `python tools/admin_import.py anki deck.apkg candidates.json`; hanya database SQLite collection.anki2/anki21 yang tidak terkompresi, dua field pertama dianggap front/back; format baru ekspor TXT. Google Sheets tidak disinkronisasi otomatis; impor CSV dari hasil ekspor.

## QA dan roadmap
Uji UI dan simulasi IndexedDB dirangkum di `docs/QA.md`. Field leksikal yang diimpor lewat bulk tidak diberi kepercayaan otomatis; provenance perlu pemeriksaan sebelum publikasi. Penyimpanan fisik, cross-browser dan PWA produksi masih perlu uji di origin target. Backend/admin autentikasi, sinkronisasi Google Sheets, direct APKG baru, multi-sense, dan telaah editorial sumber/terjemahan tetap di roadmap.

## V3.2.1
Benchmark 10.000 baris sintetis dalam database sementara, dan tes upload CSV UI pada simulator berhasil. Kuota dan performa native tetap bergantung perangkat. Lihat `docs/STORAGE_MANAGER.md`.

## V3.4
Parser teks/JSON dan validator bulk (termasuk validasi ulang sebelum commit) menggunakan dedicated Worker dengan fallback lokal. Excel XML masih memakai thread utama, validasi hasil Excel di worker. Persiapan diff dan token pada snapshot ≥10.000 dikerjakan di worker; transaksi atomik dan cek revisi tetap dipertahankan. Batas 10.000 entri dan 20 MB per batch tetap. Lihat `WEB_WORKERS.md`.

## Import/export and bulk update by category (V4.1)
From **Kategori → Impor, ekspor & pembaruan per kategori**, export the selected collection as CSV, JSON, or Excel. The category-scoped import button reuses the normal validated importer and locks the destination category, so an input category column cannot redirect those new records. Duplicates remain skipped rather than overwritten.

The Excel bulk-update form is a populated XLSX workbook with stable IDs. Keep IDs unchanged. Blank cells mean no change; __CLEAR__ clears an optional field. Uploads are matched only to words currently in the selected category. The app previews all rows and refuses the whole batch if there are conflicts or invalid values. Updates use the existing atomic IndexedDB save/revision guard and preserve learning state, source/provenance, and enrichment metadata. Full details and writable field list: docs/CATEGORY_DATA_TOOLS.md.
