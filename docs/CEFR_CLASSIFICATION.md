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

Koleksi Science (`SCI-0001`–`SCI-3000`) pada build 30 November 2026 awalnya seluruhnya berstatus estimasi khusus bidang: C1 721 dan C2 2.279. Audit berikutnya menemukan hasil itu nyaris mengikuti ambang panjang ejaan 11 karakter, sehingga terlalu banyak istilah otomatis masuk C2. Status dan hasil koreksi terbaru ada pada bagian berikut serta `docs/SCIENCE_CEFR_AUDIT.json`.

## Audit ulang CEFR Science — 1 Desember 2026

Semua 3.000 ID Science dicocokkan ulang dengan kelas kata, profil CEFR, dan frekuensi akademik. Hasil aktif setelah membuang ambang panjang kata yang sebelumnya membuat banyak istilah panjang otomatis C2:

| Level | Entri |
|---|---:|
| A1 | 4 |
| A2 | 18 |
| B1 | 57 |
| B2 | 95 |
| C1 | 2.815 |
| C2 | 11 |
| **Total** | **3.000** |

- **101 rujukan exact lemma+POS:** 82 dari CEFR-J 1.5 dan 19 dari Octanove 1.0. Kecocokan kata dan kelas kata tidak memastikan sense Science sama dengan sense sumber.
- **122 estimasi frekuensi akademik:** lema yang ada di OANC/Lingevo tetapi tidak memiliki label profil langsung diperkirakan dari 25 tetangga dengan kelas kata sama. Uji tahan 80/20 menghasilkan akurasi tepat 33,71%, MAE 0,887 band, dan 80,19% dalam satu band. Hasil ini tidak memvalidasi sense Science.
- **2.777 estimasi sementara C1:** istilah khusus yang tidak ditemukan di dua daftar CEFR atau snapshot frekuensi. Panjang ejaan tidak dipakai untuk menetapkan C2. Satu level sementara untuk semua entri di kelompok ini masih terlalu kasar: sebagian istilah utama bidang mungkin lebih sesuai B2, dan sebagian istilah langka perlu ditinjau satu per satu.

CEFR mendeskripsikan kemampuan pengguna bahasa dalam rentang kosakata dan konteks spesialisasi, bukan memberi level resmi untuk setiap kata. Council of Europe menempatkan terminologi teknis utama suatu bidang pada deskriptor B2 dan kosakata teknis yang lazim dalam bidang spesialisasi pada C1. Maka badge `source:` berarti kecocokan daftar, sedangkan `estimate:` adalah perkiraan VocabNesia. Semua estimasi tetap memerlukan peninjauan pengajar/ahli bidang.

Migrasi `MASTER_VERSION` 9/10→11 memperbarui hanya level Science otomatis lama dengan ID, kata, kelas kata, dan metode lama yang cocok. Label manual dan progres belajar tetap utuh; catatan sumber CEFR yang masih stale diselaraskan. Kata yang sudah dihapus tidak dipulihkan. Audit rinci per kata, alasan, sumber, dan transisi ada di `data/science/science-cefr-review.csv` serta `docs/SCIENCE_CEFR_AUDIT.json`.

## Enam koleksi subject baru pada V4.8

Setiap satu dari 18.000 kandidat Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences sekarang membawa level A1–C2, POS, kategori/topik, definisi bahasa Inggris, metode kecocokan topik, dan atribusi/synset. Kartu memberi label **rujukan** atau **perkiraan**; hover/tap pada badge menjelaskan dasar dan keterbatasannya.

| Kategori | A1 | A2 | B1 | B2 | C1 | C2 | Rujukan kata+POS | Estimasi bidang |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Technology | 44 | 167 | 229 | 361 | 2.184 | 15 | 260 | 2.740 |
| Engineering | 78 | 75 | 155 | 375 | 2.288 | 29 | 383 | 2.617 |
| Mathematics | 61 | 76 | 115 | 76 | 1.337 | 1.335 | 363 | 2.637 |
| Humanities | 54 | 58 | 81 | 73 | 1.832 | 902 | 314 | 2.686 |
| Arts | 35 | 35 | 62 | 50 | 1.622 | 1.196 | 215 | 2.785 |
| Social Sciences | 30 | 44 | 85 | 69 | 1.464 | 1.308 | 262 | 2.738 |
| **Total** | **302** | **455** | **727** | **1.004** | **10.727** | **4.785** | **1.797** | **16.203** |

Dari 1.797 rujukan kata+POS, 1.565 cocok dengan CEFR-J 1.5 dan 232 dengan Octanove C1/C2 1.0. Rujukan tersebut belum memastikan level sense teknis/akademik. Sebanyak 16.203 level lain merupakan estimasi atau label sementara istilah bidang; bukan penilaian resmi. Secara POS, bank saat ini memiliki 17.200 noun, 447 verb, dan 353 adjective; distribusi POS mengikuti hasil seleksi lema, belum diseimbangkan.

Arti Indonesia, contoh Inggris, dan terjemahan contoh masih kosong untuk seluruh 18.000 kandidat. Mereka dapat dicari dan dikelola tetapi belum ikut permainan, Tantangan Harian, atau metrik mastery sampai arti tersedia. Detail metode kategorisasi, daftar subtopik, kecocokan sumber, dan kebijakan migrasi ada di `docs/OTHER_CATEGORIES_3000_RESEARCH.md` serta `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json`. Migrasi V9 mengisi level kandidat yang kosong tanpa menimpa level/kategori yang diatur pengguna dan tidak memulihkan kata yang telah dihapus.

## Tambahan untuk enam koleksi subject (seed V9)

Enam koleksi STEM dan humaniora juga memiliki label CEFR pada semua 18.000 istilah. Hasil per kategori:

| Kategori | A1 | A2 | B1 | B2 | C1 | C2 | Rujukan kata+POS | Estimasi bidang |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Technology | 44 | 167 | 229 | 361 | 2.184 | 15 | 260 | 2.740 |
| Engineering | 78 | 75 | 155 | 375 | 2.288 | 29 | 383 | 2.617 |
| Mathematics | 61 | 76 | 115 | 76 | 1.337 | 1.335 | 363 | 2.637 |
| Humanities | 54 | 58 | 81 | 73 | 1.832 | 902 | 314 | 2.686 |
| Arts | 35 | 35 | 62 | 50 | 1.622 | 1.196 | 215 | 2.785 |
| Social Sciences | 30 | 44 | 85 | 69 | 1.464 | 1.308 | 262 | 2.738 |
| **Total** | **302** | **455** | **727** | **1.004** | **10.727** | **4.785** | **1.797** | **16.203** |

Dari 1.797 level rujukan kata+POS, 1.565 cocok dengan CEFR-J 1.5 dan 232 dengan Octanove C1/C2 1.0. Level selebihnya merupakan estimasi atau label sementara bidang khusus. Daftar rujukan umum tidak mengukur kesulitan sense teknis secara langsung; setiap level perlu ditinjau sebelum menjadi klaim penempatan atau capaian CEFR. Lihat `docs/OTHER_CATEGORIES_3000_RESEARCH.md` dan audit JSON untuk rincian metode.

## Audit ulang CEFR Technology — 1 Desember 2026

Ketiga ribu entri `TEC-0001`–`TEC-3000` diperiksa ulang. Label lama memiliki 1.401 C2 yang terutama berasal dari heuristik lama kosakata bidang, bukan bukti bahwa setiap istilah berada di tingkat C2. Sesudah audit: A1 44, A2 167, B1 229, B2 361, C1 2.184, dan C2 15. Sebanyak **1.444 level berubah**; ID, lema, definisi, arti, kelas kata, kategori/topik, sumber/synset, terjemahan, contoh, serta kolom pengayaan lain pada dataset dipertahankan.

- **260 rujukan exact lemma+POS:** 230 CEFR-J 1.5 dan 30 Octanove C1/C2 1.0. Kecocokan tingkat lema/POS tidak memastikan makna di sumber sama dengan makna Technology.
- **363 estimasi frekuensi:** tetangga profil OANC tertulis, POS yang sama, k=25, lalu satu band konteks Technology dengan batas maksimum C1. Validasi 80/20 atas lema umum menghasilkan akurasi exact 34,62%, MAE 0,857 band, dan 82,06% dalam satu band. Validasi ini tidak mengukur arti khusus Technology atau menguji penyesuaian satu band.
- **694 estimasi frasa berbasis komponen:** satu band di atas komponen tersulit bila semua komponen terjangkau profil; hasil dibatasi C1.
- **1.683 sementara C1:** 660 frasa yang tidak seluruh komponennya tercakup dan 1.023 lema tanpa kecocokan sumber/frekuensi. Ini perkiraan konservatif untuk istilah khusus, bukan penilaian individual.

Estimasi tidak menghasilkan C2; seluruh 15 label C2 yang tersisa berasal dari kecocokan Octanove langsung. Deskriptor CEFR membahas rentang kemampuan dan konteks penggunaan, bukan menetapkan level resmi per kata. Rujukan dan angka model karena itu tetap merupakan indikasi, khususnya untuk sense teknis. CSV per kata memuat level lama/baru, POS, subtopik, definisi, metode, hitungan frekuensi, komponen frasa, dan alasan: `data/category_drafts/technology/technology-cefr-review.csv`.

Migrasi `MASTER_VERSION` 11→12 hanya menyelaraskan CEFR otomatis lama untuk record Technology yang ID, lema, POS, kategori, dan metode lamanya masih cocok. Level manual dipertahankan dan catatan metode manual yang stale diselaraskan; kategori yang diubah pengguna, level kosong, data belajar, favorit, XP, riwayat, serta penghapusan kata tetap utuh. Tidak ada reset database. Pemeriksaan migrasi ada di `tests/technology_cefr_smoke.js`; detail lengkap dan sumber ada di `docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md`.

## Audit ulang CEFR Engineering — 1 Desember 2026

Semua 3.000 ID `ENG-0001`–`ENG-3000` ditinjau ulang. Distribusi berubah dari A1 72/A2 69/B1 85/B2 88/C1 1.585/C2 1.101 menjadi A1 78/A2 75/B1 155/B2 375/C1 2.288/C2 29; sebanyak **1.446 label** berubah. Terdapat 331 kecocokan exact CEFR-J, 52 exact Octanove, 230 estimasi frekuensi akademik OANC, 174 estimasi frekuensi tertulis fallback, dan 2.213 label sementara C1 yang menunggu tinjauan karena tidak ada kecocokan lema+POS/frekuensi.

Pada enam entri yang cocok di kedua daftar dengan perbedaan level, CEFR-J 1.5 diutamakan; satu konflik yang memengaruhi C2 langsung adalah `sulphur` (B2 CEFR-J versus C2 Octanove), sehingga dipilih B2. Semua 29 label C2 tersisa memiliki rujukan Octanove langsung yang tidak bertentangan dengan CEFR-J. Estimasi frekuensi dibatasi sampai C1 dan tidak dipakai sebagai bukti untuk C2.

Holdout deterministik 80/20 menghasilkan akurasi exact/MAE/dalam satu band **34,87% / 0,855 / 82,04%** untuk hitungan akademik dan **34,08% / 0,881 / 80,19%** untuk frekuensi tertulis. Hasil hanya menguji estimasi level lemma umum dan tidak memvalidasi sense Engineering. Sebanyak 2.213 C1 masih label sementara (bukan hasil review ahli); arti Engineering tetap draf terjemahan dan contoh belum tersedia. Audit per kata, konflik sumber, definisi, angka frekuensi dan alasan ada di `docs/ENGINEERING_CEFR_AUDIT_2026-12-01.md` serta `data/category_drafts/engineering/engineering-cefr-review.csv`.

Migrasi `MASTER_VERSION` 12→13 memperbarui `cefr`/`cefr_method` hanya pada ID+lema+POS Engineering yang masih memakai metode otomatis lama. Migrasi menjaga kategori pengguna (termasuk record yang dipindah), label manual/kosong, kata terhapus, arti, sumber, pengayaan, favorit, progres, activity/XP, dan riwayat.

## Mathematics — 2 Desember 2026

Semua 3.000 record Mathematics diklasifikasikan ulang dengan CEFR-J 1.5 exact lemma+POS terlebih dahulu, Octanove 1.0 sebagai sumber pelengkap, lalu estimasi tetangga frekuensi OANC. Distribusi: A1 64, A2 84, B1 188, B2 327, C1 2.322, C2 15. Sebanyak 2.245 label C1 bersifat sementara tanpa bukti sumber/frekuensi; estimasi tidak menghasilkan C2. Enam konflik sumber dipilih menurut prioritas CEFR-J. Daftar per kata, angka holdout, dan catatan metodologi ada di `docs/MATHEMATICS_CEFR_AUDIT_2026-12-02.md`.

Migrasi `MASTER_VERSION` 13→14 mengubah `cefr`/`cefr_method` hanya pada record `MAT-*` yang sudah ada, ID+lema+POS-nya cocok, dan metode lama termasuk daftar otomatis yang dikenal. Kategori pengguna (termasuk kata yang sudah dipindah), CEFR manual/kosong, kata terhapus, arti, sumber, pengayaan, favorit, progres, activity/XP, dan riwayat dipertahankan. Kecocokan lemma+POS pada daftar CEFR umum belum membuktikan kesamaan sense Matematika; seluruh label memerlukan tinjauan editor bidang. Audit Mathematics tersebut memakai snapshot CEFR-J 1.5. Snapshot resmi v1.6 kemudian ditambahkan pada 2 Desember 2026 untuk audit Social Sciences; audit Mathematics terpisah masih diperlukan bila kategori itu hendak dinilai ulang memakai v1.6.

## Audit Humanities — 2 Desember 2026

Rilis V4.22 menilai kembali 3.000 lema Humanities. Prioritasnya exact lemma+POS pada snapshot CEFR-J 1.5 (287), lalu Octanove 1.0 (48); tanpa kecocokan langsung, frekuensi OANC academic (316) dan total written (173) hanya digunakan sebagai estimasi. OANC tidak menyediakan tingkat CEFR resmi. Sebanyak 2.176 entri tanpa bukti langsung atau hitungan korpus menerima C1 **sementara** untuk review; frekuensi tidak pernah menghasilkan C2. Dua konflik exact CEFR-J/Octanove tercatat per kata dan memilih CEFR-J.

Distribusi terbaru Humanities: A1 57, A2 69, B1 166, B2 392, C1 2.292, C2 24. Metode dan data lengkap tiap baris, termasuk level lama/baru, POS, subtopik, dua sumber exact, frekuensi, contoh tetangga dan alasan, tersedia pada `data/category_drafts/humanities/humanities-cefr-review.csv`; laporan dan validasi di `docs/HUMANITIES_CEFR_AUDIT_2026-12-02.md`. CEFR mendeskripsikan rentang kemampuan/kosakata pelajar, bukan tingkat resmi yang dilekatkan pada tiap sense teknis. Snapshot lokal v1.5 bukan versi resmi terbaru yang tercantum saat ini (v1.6). Kecocokan sumber tetap memerlukan tinjauan sense bidang.


## Audit ulang CEFR Social Sciences — 2 Desember 2026

Semua 3.000 ID SOC-0001–SOC-3000 diperiksa dengan sumber v1.6 resmi, kecocokan lemma+POS, subtopik dan definisi yang tersedia, serta hitungan korpus. Distribusi lama A1 30, A2 44, B1 85, B2 69, C1 1.464, C2 1.308 berubah menjadi A1 30, A2 45, B1 129, B2 380, C1 2.396, C2 20. Sebanyak 1.639 level berubah. Data non-CEFR pada ketiga ribu entri tidak diubah.

Bukti: 238 exact CEFR-J 1.6 lemma+POS, 35 exact Octanove 1.0 fallback, 227 estimasi frekuensi akademik OANC, 229 estimasi frekuensi tertulis umum, dan 2.271 label sementara C1 yang tidak mempunyai kecocokan sumber/frekuensi. Dua lema+POS memiliki label ganda di dalam CEFR-J: march (noun) A1/B1 dan need (verb) A1/A2; pilihan memakai band terendah. Tidak ada konflik CEFR-J/Octanove pada 3.000 lema Social Sciences. C2 hanya digunakan untuk 20 kecocokan Octanove langsung; estimasi tidak menghasilkan C2.

Holdout 80/20 untuk estimasi akademik menghasilkan akurasi tepat 34,94%, MAE 0,853 band, dan 82,04% dalam satu band. Estimasi frekuensi tertulis menghasilkan akurasi tepat 34,98%, MAE 0,852 band, dan 82,36% dalam satu band. Pengujian ini hanya membandingkan perkiraan terhadap label lema umum dan tidak membuktikan kesesuaian sense bidang. CEFR-J v1.6 mencakup label A1–B2; Octanove 1.0 mengisi kandidat C1/C2. Kecocokan kata+POS perlu tinjauan makna; 2.271 C1 adalah label sementara untuk antrean editorial, bukan hasil keputusan ahli. Semua definisi, arti, kategori, contoh, sumber, status dan data progres tetap utuh.

Migrasi MASTER_VERSION 16→17 hanya memperbarui cefr/cefr_method untuk record SOC yang masih ada dan cocok pada ID, lemma, POS serta metode otomatis yang dikenali. Kata terhapus tidak dipulihkan; kategori pribadi, label CEFR manual/kosong, favorit, review, aktivitas, XP, history, dan pengayaan dipertahankan. Laporan lengkap dan 3.000 baris evidence ada di docs/SOCIAL_SCIENCES_CEFR_AUDIT_2026-12-02.md dan data/category_drafts/social_sciences/social_sciences-cefr-review.csv.

Audit ini menggunakan CEFR-J Wordlist v1.6 (2020-03-24), bukan snapshot v1.5 pada audit kategori sebelumnya. CEFR-J memberi izin riset dan komersial dengan atribusi yang sesuai serta meminta pembahasan tersendiri untuk layanan komersial yang memakai supervisi tim sumber. Lihat sumber dan hash di sources/README.md dan THIRD_PARTY_NOTICES.md.
