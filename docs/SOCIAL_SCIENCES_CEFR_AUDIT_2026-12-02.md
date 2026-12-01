# Audit ulang CEFR — Social Sciences (2 Desember 2026)

## Cakupan dan hasil

Audit memeriksa tepat 3.000 lema `SOC-0001`–`SOC-3000`, kelas kata, subtopik, kecocokan daftar CEFR, frekuensi korpus OANC, definisi dan sense yang tersedia, serta identitas JSON, CSV, dan seed aktif. Sebanyak **1.639 level** berubah dari klasifikasi sebelumnya. Data selain `cefr` dan `cefr_method` pada 3.000 record seed tetap sama.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 30 | 30 |
| A2 | 44 | 45 |
| B1 | 85 | 129 |
| B2 | 69 | 380 |
| C1 | 1.464 | 2.396 |
| C2 | 1.308 | 20 |
| **Total** | **3.000** | **3.000** |

## Distribusi berdasarkan subtopik

| Subtopik | Total | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ekonomi dan bisnis | 500 | 1 | 7 | 18 | 49 | 425 | 0 |
| Geografi sosial dan perkotaan | 350 | 4 | 7 | 19 | 62 | 256 | 2 |
| Ilmu politik dan hukum | 500 | 2 | 6 | 23 | 60 | 408 | 1 |
| Media dan komunikasi | 350 | 4 | 3 | 24 | 35 | 283 | 1 |
| Pendidikan dan pembelajaran | 350 | 11 | 8 | 15 | 43 | 272 | 1 |
| Psikologi dan ilmu kognitif | 500 | 1 | 5 | 14 | 67 | 402 | 11 |
| Sosiologi dan antropologi | 450 | 7 | 9 | 16 | 64 | 350 | 4 |

| Bukti klasifikasi | Entri |
|---|---:|
| Kecocokan exact CEFR-J 1.6, lemma+POS | 238 |
| Kecocokan exact Octanove 1.0 saat CEFR-J tidak cocok | 35 |
| Estimasi frekuensi akademik OANC | 227 |
| Estimasi frekuensi tertulis umum OANC (fallback) | 229 |
| Label sementara C1, tidak ada kecocokan sumber/frekuensi | 2.271 |

Prioritas rujukan adalah CEFR-J 1.6; Octanove C1/C2 dipakai untuk melengkapi lema yang tidak ditemukan di CEFR-J. **0 konflik antara CEFR-J dan Octanove** dicatat per kata di CSV review; jika kedua sumber memberi level berbeda, kebijakan memilih CEFR-J. Duplikasi level internal CEFR-J yang muncul untuk lema/POS yang sama diperiksa terpisah pada daftar referensi dan dipilih level terendah yang tersedia. Daftar ID, kata, dan level yang berkonflik tercantum pada CSV review. Untuk estimasi, frekuensi akademik dipilih lebih dulu, kemudian total frekuensi tertulis sebagai fallback. Estimasi tidak melebihi C1; **C2 hanya muncul bila didukung label langsung Octanove tanpa konflik CEFR-J**. Entri tanpa bukti yang dapat dipakai tetap diberi C1 sementara agar dapat difilter/dikelola, dan ditandai perlu tinjauan ahli.

## Pemeriksaan model frekuensi

Model k-nearest-neighbours memakai 25 lema profil dengan POS yang sama, jarak log frekuensi ditambah penalti kecil panjang lema, dan split tahan 80/20 deterministik. Model akademik: akurasi tepat **34.94%**, MAE **0.853 band**, **82.04%** dalam satu band (1431 baris uji). Model frekuensi tertulis: akurasi tepat **34.98%**, MAE **0.852 band**, **82.36%** dalam satu band (1661 baris uji).

Evaluasi tersebut mengukur kemampuan memperkirakan **label lema umum dalam daftar referensi**, bukan kesulitan istilah/sense Social Sciences. OANC adalah korpus bahasa Inggris Amerika umum (sekitar 15 juta kata) dan tidak mewakili seluruh subbidang ekonomi, politik/hukum, sosiologi, antropologi, pendidikan, maupun komunikasi. Karena itu estimasi frekuensi masih bersifat indikatif. Kecocokan exact juga tidak membuktikan sense dari profil sama dengan sense pada definisi kamus.

## Catatan audit data Social Sciences

- Setiap baris pada `data/category_drafts/social_sciences/social_sciences-cefr-review.csv` mencatat ID, lemma, POS, tag/subtopik, definisi, kandidat sumber, level/metode lama dan baru, exact match kedua daftar, jumlah OANC, tetangga model, konflik, serta alasan.
- Data kategori tetap berstatus kandidat. **Semua 3.000 arti Indonesia masih draf terjemahan; contoh dan usage masih kosong.** Audit ini mengoreksi level CEFR, tetapi tidak mengubah lema, definisi, arti, subtopik, ID, sumber, atau data latihan.
- Beberapa kecocokan lema bisa memiliki sense berbeda dari definisi Social Sciences; kandidat yang tidak berhubungan langsung dengan subbidang terkait juga perlu pemeriksaan kurasi terpisah sebelum bank disebut final.

## Batas sumber CEFR-J

CEFR-J menyatakan riset dan penggunaan komersial diperbolehkan dengan atribusi. Jika layanan komersial VocabNesia memakai supervisi CEFR-J, ketentuannya perlu dibicarakan terpisah dengan Tono Laboratory.

## Migrasi aman dan pengujian

- MASTER_VERSION naik dari 16 ke 17. Migrasi hanya memperbarui cefr/cefr_method pada ID+lemma+POS SOC-* yang masih memiliki salah satu metode otomatis lama yang dikenal. Kategori pengguna tidak menjadi syarat sehingga record yang dipindah pengguna tetap dapat menerima pembaruan level; kategori itu sendiri tidak disentuh. Label CEFR manual dan label kosong tidak ditimpa.
- Penghapusan kata tidak dibatalkan. Migrasi tidak menambah kembali record Social Sciences karena migrasi V16→V17 tidak menambahkan record seed; record yang telah dihapus tidak dibuat kembali. Favorit, arti, terjemahan, source/provenance, enrichment, tanggal, progres/review, activity, XP, goal, history, dan kategori tidak diubah.
- Bukti per 3.000 kata tersedia pada CSV review. Audit terulang melalui `python3 tools/audit_social_sciences_cefr.py` dan smoke test migrasi melalui `node tests/social_sciences_cefr_smoke.js`.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range (halaman 132)](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2018/1680787989.pdf#page=132): deskriptor menggambarkan rentang kosakata termasuk terminologi spesialis dalam bidang, bukan tingkat resmi yang melekat pada tiap lema.
- [CEFR-J — halaman unduhan resmi](https://www.cefr-j.org/download.html): audit ini memakai snapshot resmi CEFR-J v1.6 (2020-03-24).
- [Open American National Corpus — OANC](https://anc.org/data/oanc/): korpus American English terbuka sekitar 15 juta kata; frekuensi korpus hanya sinyal penggunaan umum.
- Snapshot ZIP CEFR-J v1.6 SHA-256: c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a; workbook XLSX SHA-256: e41033a12f92983012a0a6b201d4f1f860b7ba3de700c2c3b89660ea21a390e1.
