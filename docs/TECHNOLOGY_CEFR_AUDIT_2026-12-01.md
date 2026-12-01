# Audit ulang CEFR — Technology (1 Desember 2026)

## Cakupan dan hasil

Audit mencakup tepat 3.000 entri `TEC-0001`–`TEC-3000` pada koleksi Technology, memeriksa kecocokan referensi per lema+kelas kata, frekuensi tertulis OANC, dan komponen frasa. Sebanyak **1.444 level berubah**. ID, kata, arti, kelas kata, kategori/subtopik, definisi, sumber/synset, kecocokan kandidat, terjemahan, favorite, progres, XP, dan riwayat tidak diubah oleh pembaruan seed.

| Level | Sebelum | Sesudah |
|---|---:|---:|
| A1 | 44 | 44 |
| A2 | 50 | 167 |
| B1 | 69 | 229 |
| B2 | 67 | 361 |
| C1 | 1.369 | 2.184 |
| C2 | 1.401 | 15 |
| **Total** | **3.000** | **3.000** |

| Bukti klasifikasi | Entri |
|---|---:|
| Rujukan CEFR-J / Octanove exact lemma+POS | 260 |
| Estimasi frekuensi OANC + satu band konteks Technology | 363 |
| Estimasi frasa dari komponen + satu band | 694 |
| Frasa spesialis tanpa cakupan komponen penuh, sementara C1 | 660 |
| Lema spesialis tanpa rujukan/frekuensi, sementara C1 | 1.023 |

Level **C2 tidak lagi dibuat dari panjang ejaan atau kemunculan langka**. Sebanyak 15 entri C2 yang tersisa memiliki kecocokan langsung pada profil rujukan. Estimasi yang tidak memiliki dukungan exact dibatasi sampai C1. Untuk frasa, satu band di atas komponen tersulit dipakai jika semua komponennya ditemukan; jika ada komponen yang tidak terjangkau profil/frekuensi atau frasa panjang, level sementara C1 digunakan.

## Validasi model frekuensi

Estimasi menggunakan total hitungan frekuensi tertulis OANC menurut POS, bukan hitungan akademik saja. Holdout 80/20 terhadap entri profil yang juga muncul di OANC menghasilkan akurasi exact **34.62%**, MAE **0.857 band**, dan **82.06%** dalam satu band. Evaluasi ini hanya memvalidasi perkiraan lema umum; **tidak** memvalidasi sense Technology, komponen frasa, ataupun tambahan satu band bidang.

Level CEFR bukan sertifikasi resmi per kata. Council of Europe mendeskripsikan rentang kosakata dan penggunaan kosakata spesialis dalam konteks bidang; English Vocabulary Profile juga membedakan makna dan bersifat deskriptif. Karena itu level yang tidak cocok exact tetap ditandai sebagai estimasi awal dan perlu tinjauan pengajar bidang/bahasa sebelum dipakai sebagai penempatan resmi. Tidak ada daftar Cambridge EVP yang disalin ke kamus.

## Migrasi aman dan pengujian

- `MASTER_VERSION` naik dari 11 ke 12. Untuk pengguna lama, migrasi hanya mengubah `cefr`/`cefr_method` pada ID+lema+POS Technology yang masih berada di kategori `technology` dan masih memakai metode otomatis lama `estimate:field vocabulary`.
- Level manual, level kosong, record yang sudah dipindah kategori, arti, favorit, tanggal ditambahkan, progress/review, aktivitas, XP, dan goal tetap utuh. Record yang tidak ada tidak dibuat kembali karena koleksi Technology sudah diperkenalkan pada V8 dan tidak memenuhi syarat penambahan seed baru.
- Rincian per kata, definisi yang diaudit, level lama/baru, provider/frekuensi, komponen, dan alasan tersedia di `data/category_drafts/technology/technology-cefr-review.csv`.
- Validasi seed memastikan tepat 3.000 ID unik Technology dan identitas seed tetap cocok. Tes migrasi `tests/technology_cefr_smoke.js` memeriksa level/method baru, migrasi label otomatis, perlindungan level manual/kategori/data belajar, serta kata yang sudah dihapus.

## Sumber

- [Council of Europe — CEFR Companion Volume, Vocabulary range](https://rm.coe.int/cefr-companion-vol-ume-with-new-descriptors-2018/1680787989#page=132).
- [English Profile — English Vocabulary Profile user guide](https://www.englishprofile.org/images/pdf/evp%20user%20guide.pdf). Dipakai sebagai penjelas bahwa level dapat berbeda menurut makna, bukan sebagai sumber daftar yang disalin.
- Snapshot CEFR-J 1.5, Octanove 1.0, dan OANC/Lingevo tertaut serta ber-hash di `docs/CEFR_CLASSIFICATION.md` dan `sources/README.md`.
