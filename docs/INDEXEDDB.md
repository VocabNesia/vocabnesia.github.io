# VocabNesia V3.2 — IndexedDB foundation

## Cara migrasi
1. Pada versi lama, ekspor cadangan JSON dari menu Data. Simpan pada perangkat pribadi.
2. Buka kembali URL yang sama (`https://vocabnesia.github.io/`) dan muat ulang. Jangan hapus data situs.
3. Pada pembukaan pertama, aplikasi membaca database `VocabNesia` (schema 1). Jika kosong, aplikasi mengambil state localStorage versi sebelumnya (V3 atau V1), memvalidasi, menggabungkan seed bila perlu, dan menyimpan dalam satu transaksi.
4. Salinan localStorage lama tidak dihapus dan tidak lagi diperbarui; jangan menganggapnya cadangan terkini. Pembukaan berikutnya menggunakan IndexedDB, bukan salinan lama.
5. Buka Data → Penyimpanan database. Status **IndexedDB aktif · tersimpan** berarti database siap. Ekspor JSON lagi setelah migrasi dan cek jumlah kosakata, XP, favorit, riwayat impor.

## Skema
| Object store | Key | Value | Index |
|---|---|---|---|
| words | ID kosakata stabil | Kata, arti, kategori, definisi, provenance leksikal, personal, favorit | word, category, added, sortKey, categorySort, tokens |
| reviews | ID kosakata | attempts, correct, streak, due, last | due |
| activity | tanggal lokal | attempts, correct, ids, challenge, studyMs, timeBuckets | — |
| meta | state | versi, seedVersion, kategori, goal, importHistory, urutan ID, rev | — |

Database master SQLite/CSV/JSON disertakan dalam paket proyek dan arsip Drive. Web memakai seed 3.064 entri untuk inisialisasi dan IndexedDB untuk data pengguna. Tema masih disimpan dalam localStorage yang kecil. Akun/sinkronisasi opsional V4.0 dijelaskan di `docs/CLOUD_SYNC.md`; local-first IndexedDB tetap berfungsi tanpa konfigurasi cloud.

## Konsistensi dan pemulihan
Satu transaksi readwrite untuk perubahan kosakata, review, aktivitas dan metadata. Snapshot dibandingkan dalam memori; hanya record yang berubah ditulis. UI menunggu hasil transaksi, bukan menjanjikan keberhasilan sebelum commit. Pada kegagalan transaksi, state dikembalikan ke snapshot terakhir yang diketahui berhasil. Revisi diperiksa di dalam transaksi untuk mencegah penimpaan oleh tab yang kedaluwarsa; muat ulang tab tersebut. Data rusak atau database tidak dapat diakses: mode hanya baca, ekspor cadangan yang dapat dipulihkan, tidak melakukan overwrite otomatis. Salinan localStorage lama dipertahankan. Simpan backup JSON teratur; IndexedDB bukan cloud backup dan dapat dihapus oleh browser/pengguna.

## Pengembangan selanjutnya
V3.2 adalah fondasi, bukan sertifikasi 50.000 entri. Masih ada pembacaan semua record saat startup, pencarian/filter di memori, perbandingan linear saat menyimpan, batas 10.000 baris per batch dan 20 MB per file import/restore. Uji kapasitas nyata pada Chrome, Safari, Firefox dan mobile; lanjutkan dengan cursor/query index, paginasi database, pemrosesan worker, estimasi kuota, dan persistent storage setelah persetujuan pengguna. Jangan menghapus penyimpanan lama sebelum validasi produksi. SRS adaptif tetap berada di roadmap.

## V3.2.1
Storage Manager dan benchmark terisolasi tersedia di menu Data. Skema database utama tetap 1; tidak ada migrasi tambahan. Lihat `docs/STORAGE_MANAGER.md` untuk cara pakai dan batasan.

## V3.3 — Schema 2
Upgrade versionchange membangun `sortKey`, `categorySort`, `tokens` (multiEntry) dalam wrapper `words` dengan cursor, tanpa mengganti value/ID. Semua store lama dan indeks lama dipertahankan. Transaksi save membangun ulang field indeks hanya untuk record berubah. Prefix query menggunakan indeks; pagination membaca record halaman berdasarkan ID. Substring, startup, state games dan snapshot diff masih menggunakan memori. Lihat `docs/INDEXED_SEARCH.md`; benchmark 25.000 hanya hasil simulasi sampai pengujian native dilakukan.

## V3.5 — Schema 3 and user-data migration
On versionchange from schema 2 to 3, the application preserves the four object stores and each record key/value, then rebuilds `sortKey`, `categorySort`, and `tokens` from the V3.5 lexical fields. A V3.4 backup remains valid: its optional lexical properties are absent and are filled from the seed only when the same stable ID, normalized word, and part of speech match. Existing fields, user wording, meaning, examples, favorites, reviews, activity, goal, and import history are preserved. Nonmatching personal records do not receive master lexical relations. The seed version advances from 3 to 4; CSV exports encode structured fields as JSON cells and imports recognize those arrays/objects. Close other VocabNesia tabs before upgrade; keep a backup as a recovery copy.
