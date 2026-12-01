# Audit ulang CEFR — Engineering (1 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `ENG-0001`–`ENG-3000`, kelas kata, kecocokan daftar CEFR, frekuensi korpus OANC, definisi/sense teknik yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **1.446 level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 72 | 78 |
| A2 | 69 | 75 |
| B1 | 85 | 155 |
| B2 | 88 | 375 |
| C1 | 1.585 | 2.288 |
| C2 | 1.101 | 29 |
| **Total** | **3.000** | **3.000** |

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.5, lemma+POS | 331 |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | 52 |
| Estimasi frekuensi akademik OANC | 230 |
| Estimasi frekuensi tertulis umum OANC (fallback) | 174 |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | 2.213 |

Prioritas rujukan adalah CEFR-J 1.5; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **6 konflik level sumber** dicatat per kata di CSV review; kebijakan ini memilih CEFR-J pada konflik. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **34.87%**, MAE **0.855 band**, **82.04%** dalam satu band (1431 baris uji). Model frekuensi tertulis: akurasi tepat **34.08%**, MAE **0.881 band**, **80.19%** dalam satu band (1661 baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Engineering. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili korpus semua subbidang rekayasa. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense teknis pada definisi kamus.

## Catatan audit data Engineering

- Setiap baris pada `data/category_drafts/engineering/engineering-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lemanya bisa memiliki sense berbeda dari arti engineering; kandidat/draf yang tidak berhubungan langsung dengan rekayasa juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 12 ke 13. Migrasi hanya memperbarui `cefr`/`cefr_method` pada ID+lemma+POS `ENG-*` yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Level manual atau kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Engineering karena seed awalnya telah diperkenalkan sebelum V12. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_engineering_cefr.py` dan smoke test migrasi melalui `node tests/engineering_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): versi resmi yang kini tersedia adalah 1.6; audit ini memakai snapshot **v1.5** yang telah disimpan di repositori dan tidak mengklaim sebagai versi terbaru.
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo yang digunakan teratribusi serta memiliki checksum di `docs/CEFR_CLASSIFICATION.md`, `sources/README.md`, dan `THIRD_PARTY_NOTICES.md`.
