# Klasifikasi CEFR VocabNesia

## Cakupan

Semua **3.064 ID seed bawaan** memiliki satu label A1–C2. Nama yang tampil: A1 Beginner, A2 Elementary, B1 Intermediate, B2 Upper Intermediate, C1 Advanced, dan C2 Proficient. Label muncul pada kartu kosakata dan kamus menyediakan filter CEFR. Data per baris dapat diaudit di `data/cefr-classification.csv`; kolom `cefr_method` membedakan rujukan sumber dan perkiraan.

| Level | Nama | Entri |
|---|---|---:|
| A1 | Beginner | 13 |
| A2 | Elementary | 90 |
| B1 | Intermediate | 478 |
| B2 | Upper Intermediate | 1.523 |
| C1 | Advanced | 823 |
| C2 | Proficient | 137 |
| **Total** |  | **3.064** |

Kumpulan awal VocabNesia berfokus pada kosakata akademik/IELTS, sehingga distribusinya berat di B2 dan C1. Angka tersebut menjelaskan klasifikasi kumpulan ini; angka itu bukan target proporsi CEFR untuk kamus umum.

## Rujukan dan lisensi

- **CEFR-J Wordlist v1.5**, profil yang didistribusikan melalui [Open Language Profiles](https://github.com/openlanguageprofiles/olp-en-cefrj). Dikompilasi oleh Yukio Tono, Tokyo University of Foreign Studies. CEFR-J mengizinkan penggunaan riset dan komersial dengan atribusi yang tepat; pertahankan atribusi dan persyaratan pada [halaman resmi CEFR-J](https://www.cefr-j.org/download.html). Snapshot yang dipakai tersimpan di `sources/cefr/cefrj-vocabulary-profile-1.5.csv`.
- **Octanove Vocabulary Profile C1/C2 v1.0**, didistribusikan melalui [Open Language Profiles](https://github.com/openlanguageprofiles/olp-en-cefrj), berlisensi [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Beri atribusi kepada Octanove Vocabulary Profile dan Open Language Profiles. Adaptasi data daftar ini harus tetap menggunakan CC BY-SA 4.0. Snapshot tersimpan di `sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv`.
- Label rujukan bukan kutipan dari Cambridge English Vocabulary Profile. Kami tidak memakai EVP karena ketentuan penggunaan komersialnya berbeda.

## Cara mencocokkan dan memperkirakan

Klasifikasi otomatis mencocokkan lema dan part of speech setelah normalisasi huruf, spasi, tanda hubung, dan alias kelas kata. Ejaan alternatif pada rekaman, seperti variasi Inggris/Amerika, dicoba bila lema utama tidak cocok. Jika lema hanya ditemukan dengan kelas kata berbeda, data tetap mendapat level rujukan tetapi metode mencatat bahwa POS berbeda. Karena daftar sumber tidak selalu memisahkan makna, levelnya adalah perkiraan tingkat lema/POS dan bukan penilaian untuk setiap arti Indonesia.

Sebanyak **1.577 entri** mengikuti label rujukan: **1.212** dari CEFR-J dan **365** dari Octanove. **1.487 entri** sisanya diberi level indikatif. Perkiraan memakai tetangga frekuensi korpus OANC/Lingevo jika frekuensi tersedia; baris lain memakai komponen frasa, bentuk kata, panjang, dan konteks kosakata akademik/IELTS. Perkiraan dibatasi sampai C1; C2 hanya diberikan saat labelnya berasal dari daftar Octanove. Metode per baris tercatat sebagai `source:` atau `estimate:`.

Semua perkiraan perlu ditinjau oleh editor atau pengajar sebelum dipakai sebagai penempatan kelas atau klaim kemampuan. Ambang CEFR bisa berbeda antardaftar, konteks, makna, dan silabus. Peringkat frekuensi tidak dengan sendirinya membuktikan suatu level CEFR.

## Pembaruan data dan migrasi

`data/vocabulary.json`, CSV, SQLite, manifest, dan seed tertanam di `index.html` memuat klasifikasi yang sama. Master JSON/CSV/SQLite serta script lengkap ada dalam paket proyek; situs memakai seed tertanam. `tools/classify_cefr.py` membangun kembali kolom tersebut secara deterministik dari snapshot sumber dan OANC. Script hanya menambah atau memperbarui `cefr` serta `cefr_method`; ID, kata, kelas kata, arti, kategori/topik lama, sumber, contoh, pengayaan, dan urutan seed dipertahankan.

Aplikasi menaikkan `MASTER_VERSION` ke 5. Pada database lokal yang lebih lama, migrasi menambahkan label seed hanya jika ID, lema, dan kelas kata cocok serta record tersebut belum memiliki properti `cefr`. Level CEFR yang pernah dikosongkan atau diisi sendiri dipertahankan; kata yang sudah dihapus tidak dibuat kembali. Record pribadi tidak otomatis diklasifikasikan. Perubahan manual dari form, import, atau bulk update ditandai sebagai manual agar kartu tidak menyebutnya sebagai level rujukan.

## Sumber dan integritas snapshot

- CEFR-J v1.5 CSV SHA-256: `471989d1c9dafa90a9fc5a17abf2bfe42c9b20ea29647115f99d643b7c659294`.
- Octanove C1/C2 v1.0 CSV SHA-256: `d01b9531a6e0754a00645c9cb36e444a7b0b36ede57b213b0588b9101df430ea`.
- OANC/Lingevo word-partner data: `sources/lingevo/oanc_collocations.json`; terms and attribution are recorded in `sources/README.md` and `THIRD_PARTY_NOTICES.md`.



## Tambahan koleksi Science pada V4.6

Koleksi Science (`SCI-0001`–`SCI-3000`) menambah 3.000 lema dengan CEFR A1–C2 yang semuanya ditandai sebagai **perkiraan khusus draf Science**; tidak ada level CEFR-J/Octanove dari build Science awal yang disertakan. Perkiraan bukan klasifikasi resmi dan terutama merefleksikan kompleksitas leksikal, bukan pemahaman sains. Definisi, sumber, distribusi level, serta kebutuhan tinjauan dijelaskan di `docs/SCIENCE_3000_RESEARCH.md` dan `docs/SCIENCE_3000_INTEGRATION_AUDIT.json`. Tingkat klasifikasi pada 3.064 seed lama tetap seperti metode dan provenance yang didokumentasikan di atas.

## Enam koleksi subject baru pada V4.8

Setiap satu dari 18.000 kandidat Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences sekarang membawa level A1–C2, POS, kategori/topik, definisi bahasa Inggris, metode kecocokan topik, dan atribusi/synset. Kartu memberi label **rujukan** atau **perkiraan**; hover/tap pada badge menjelaskan dasar dan keterbatasannya.

| Kategori | A1 | A2 | B1 | B2 | C1 | C2 | Rujukan kata+POS | Estimasi bidang |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Technology | 44 | 50 | 69 | 67 | 1.369 | 1.401 | 260 | 2.740 |
| Engineering | 72 | 69 | 85 | 88 | 1.585 | 1.101 | 364 | 2.636 |
| Mathematics | 61 | 76 | 115 | 76 | 1.337 | 1.335 | 363 | 2.637 |
| Humanities | 54 | 58 | 81 | 73 | 1.832 | 902 | 314 | 2.686 |
| Arts | 35 | 35 | 62 | 50 | 1.622 | 1.196 | 215 | 2.785 |
| Social Sciences | 30 | 44 | 85 | 69 | 1.464 | 1.308 | 262 | 2.738 |
| **Total** | **296** | **332** | **497** | **423** | **9.209** | **7.243** | **1.778** | **16.222** |

Dari 1.778 rujukan kata+POS, 1.548 cocok dengan CEFR-J 1.5 dan 230 dengan Octanove C1/C2 1.0. Rujukan tersebut belum memastikan level sense teknis/akademik. Sebanyak 16.222 level lain merupakan estimasi istilah bidang; bukan penilaian resmi. Secara POS, bank saat ini memiliki 17.200 noun, 447 verb, dan 353 adjective; distribusi POS mengikuti hasil seleksi lema, belum diseimbangkan.

Arti Indonesia, contoh Inggris, dan terjemahan contoh masih kosong untuk seluruh 18.000 kandidat. Mereka dapat dicari dan dikelola tetapi belum ikut permainan, Tantangan Harian, atau metrik mastery sampai arti tersedia. Detail metode kategorisasi, daftar subtopik, kecocokan sumber, dan kebijakan migrasi ada di `docs/OTHER_CATEGORIES_3000_RESEARCH.md` serta `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json`. Migrasi V9 mengisi level kandidat yang kosong tanpa menimpa level/kategori yang diatur pengguna dan tidak memulihkan kata yang telah dihapus.

## Tambahan untuk enam koleksi subject (seed V9)

Enam koleksi STEM dan humaniora juga memiliki label CEFR pada semua 18.000 istilah. Hasil per kategori:

| Kategori | A1 | A2 | B1 | B2 | C1 | C2 | Rujukan kata+POS | Estimasi bidang |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Technology | 44 | 50 | 69 | 67 | 1.369 | 1.401 | 260 | 2.740 |
| Engineering | 72 | 69 | 85 | 88 | 1.585 | 1.101 | 364 | 2.636 |
| Mathematics | 61 | 76 | 115 | 76 | 1.337 | 1.335 | 363 | 2.637 |
| Humanities | 54 | 58 | 81 | 73 | 1.832 | 902 | 314 | 2.686 |
| Arts | 35 | 35 | 62 | 50 | 1.622 | 1.196 | 215 | 2.785 |
| Social Sciences | 30 | 44 | 85 | 69 | 1.464 | 1.308 | 262 | 2.738 |
| **Total** | **296** | **332** | **497** | **423** | **9.209** | **7.243** | **1.778** | **16.222** |

Dari 1.778 level rujukan kata+POS, 1.548 cocok dengan CEFR-J 1.5 dan 230 dengan Octanove C1/C2 1.0. Semua 16.222 level lain adalah estimasi bidang khusus. Daftar rujukan umum tidak mengukur kesulitan sense teknis secara langsung; setiap level perlu ditinjau sebelum menjadi klaim penempatan atau capaian CEFR. Lihat `docs/OTHER_CATEGORIES_3000_RESEARCH.md` dan audit JSON untuk rincian metode.
