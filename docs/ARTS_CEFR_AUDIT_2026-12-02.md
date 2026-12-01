# Audit ulang CEFR — Arts (2 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `ART-0001`–`ART-3000`, kelas kata, subtopik, kecocokan daftar CEFR, frekuensi korpus OANC, definisi dan sense yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **1.516 level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 35 | 36 |
| A2 | 35 | 39 |
| B1 | 62 | 103 |
| B2 | 50 | 340 |
| C1 | 1.622 | 2.469 |
| C2 | 1.196 | 13 |
| **Total** | **3.000** | **3.000** |

## Distribusi berdasarkan subtopik

| Subtopik | Total | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Desain dan arsitektur | 553 | 7 | 11 | 22 | 65 | 444 | 4 |
| Film dan fotografi | 390 | 5 | 5 | 11 | 32 | 335 | 2 |
| Kerajinan dan praktik artistik | 375 | 2 | 6 | 13 | 48 | 306 | 0 |
| Musik | 902 | 9 | 9 | 29 | 81 | 771 | 3 |
| Seni rupa dan sejarah seni | 380 | 8 | 5 | 14 | 60 | 291 | 2 |
| Teater dan tari | 400 | 5 | 3 | 14 | 54 | 322 | 2 |

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.5, lemma+POS | 188 |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | 33 |
| Estimasi frekuensi akademik OANC | 219 |
| Estimasi frekuensi tertulis umum OANC (fallback) | 175 |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | 2.385 |

Prioritas rujukan adalah CEFR-J 1.5; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **3 konflik level sumber** dicatat per kata di CSV review; jika kedua sumber memberi level berbeda, kebijakan memilih CEFR-J. Daftar ID, kata, dan level yang berkonflik tercantum pada CSV review. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **34.94%**, MAE **0.853 band**, **82.04%** dalam satu band (1431 baris uji). Model frekuensi tertulis: akurasi tepat **34.98%**, MAE **0.852 band**, **82.36%** dalam satu band (1661 baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Arts. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili seluruh subbidang seni rupa, musik, tari, film, desain, maupun kerajinan. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense pada definisi kamus.

## Catatan audit data Arts

- Setiap baris pada `data/category_drafts/arts/arts-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lema bisa memiliki sense berbeda dari definisi Arts; kandidat yang tidak berhubungan langsung dengan subbidang terkait juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 15 ke 16. Migrasi hanya memperbarui `cefr`/`cefr_method` pada ID+lemma+POS `ART-*` yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Label CEFR manual dan label kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Arts karena seed awalnya telah diperkenalkan pada V8, sehingga V16 tidak menambahkannya kembali. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_arts_cefr.py` dan smoke test migrasi melalui `node tests/arts_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.
