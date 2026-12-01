# Audit ulang CEFR — Humanities (2 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `HUM-0001`–`HUM-3000`, kelas kata, subtopik, kecocokan daftar CEFR, frekuensi korpus OANC, definisi dan sense yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **1.293 level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 54 | 57 |
| A2 | 58 | 69 |
| B1 | 81 | 166 |
| B2 | 73 | 392 |
| C1 | 1.832 | 2.292 |
| C2 | 902 | 24 |
| **Total** | **3.000** | **3.000** |

## Distribusi berdasarkan subtopik

| Subtopik | Total | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Agama dan mitologi | 350 | 3 | 3 | 9 | 44 | 290 | 1 |
| Bahasa dan linguistik | 500 | 7 | 9 | 32 | 59 | 391 | 2 |
| Filsafat dan etika | 400 | 2 | 6 | 19 | 67 | 301 | 5 |
| Kajian budaya dan kemanusiaan | 974 | 31 | 28 | 61 | 129 | 717 | 8 |
| Kajian klasik dan budaya | 216 | 5 | 10 | 10 | 34 | 154 | 3 |
| Sastra dan retorika | 366 | 5 | 12 | 24 | 41 | 281 | 3 |
| Sejarah dan arkeologi | 194 | 4 | 1 | 11 | 18 | 158 | 2 |

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.5, lemma+POS | 287 |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | 48 |
| Estimasi frekuensi akademik OANC | 316 |
| Estimasi frekuensi tertulis umum OANC (fallback) | 173 |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | 2.176 |

Prioritas rujukan adalah CEFR-J 1.5; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **2 konflik level sumber** dicatat per kata di CSV review; untuk `nature` (HUM-2777) dan `personification` (HUM-2897), kebijakan memilih CEFR-J. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **34.94%**, MAE **0.853 band**, **82.04%** dalam satu band (1431 baris uji). Model frekuensi tertulis: akurasi tepat **34.98%**, MAE **0.852 band**, **82.36%** dalam satu band (1661 baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Humanities. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili korpus semua subbidang humaniora. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense pada definisi kamus.

## Catatan audit data Humanities

- Setiap baris pada `data/category_drafts/humanities/humanities-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lema bisa memiliki sense berbeda dari definisi Humanities; kandidat yang tidak berhubungan langsung dengan subbidang terkait juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 14 ke 15. Migrasi hanya memperbarui `cefr`/`cefr_method` pada ID+lemma+POS `HUM-*` yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Level manual atau kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Humanities karena seed awalnya telah diperkenalkan pada V8, sehingga V15 tidak menambahkannya kembali. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_humanities_cefr.py` dan smoke test migrasi melalui `node tests/humanities_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.
