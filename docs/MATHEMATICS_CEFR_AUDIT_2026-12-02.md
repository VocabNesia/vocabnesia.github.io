# Audit ulang CEFR — Mathematics (2 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `MAT-0001`–`MAT-3000`, kelas kata, kecocokan daftar CEFR, frekuensi korpus OANC, definisi/sense teknik yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **1.650 level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 61 | 64 |
| A2 | 76 | 84 |
| B1 | 115 | 188 |
| B2 | 76 | 327 |
| C1 | 1.337 | 2.322 |
| C2 | 1.335 | 15 |
| **Total** | **3.000** | **3.000** |

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.5, lemma+POS | 340 |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | 37 |
| Estimasi frekuensi akademik OANC | 240 |
| Estimasi frekuensi tertulis umum OANC (fallback) | 138 |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | 2.245 |

Prioritas rujukan adalah CEFR-J 1.5; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **6 konflik level sumber** dicatat per kata di CSV review; kebijakan ini memilih CEFR-J pada konflik. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **34.94%**, MAE **0.853 band**, **82.04%** dalam satu band (1431 baris uji). Model frekuensi tertulis: akurasi tepat **34.98%**, MAE **0.852 band**, **82.36%** dalam satu band (1661 baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Mathematics. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili korpus semua subbidang matematika. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense teknis pada definisi kamus.

## Catatan audit data Mathematics

- Setiap baris pada `data/category_drafts/mathematics/mathematics-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lemanya bisa memiliki sense berbeda dari arti mathematics; kandidat/draf yang tidak berhubungan langsung dengan matematika juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 13 ke 14. Migrasi hanya memperbarui `cefr`/`cefr_method` pada ID+lemma+POS `MAT-*` yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Level manual atau kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Mathematics karena seed awalnya telah diperkenalkan pada V8, sehingga V14 tidak menambahkannya kembali. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_mathematics_cefr.py` dan smoke test migrasi melalui `node tests/mathematics_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.
