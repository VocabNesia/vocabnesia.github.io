# Audit kualitas game dan latihan Technology — 1 Desember 2026

## Cakupan

Audit mencakup seluruh 3.000 record Technology dan alur yang menggunakannya: Flashcard, Tebak Arti, Tebak Kata, Ketik Kata, Cocokkan Kata, Susun Huruf, Crossword Puzzle, serta pemilihan baru Tantangan Harian. Sumber prompt Technology yang dapat dimainkan adalah overlay terjemahan Indonesia di `data/subject-translation-drafts-v1.js`; semua 3.000 terjemahan masih berstatus draf mesin dan perlu tinjauan editor bahasa/bidang.

## Temuan dan perbaikan

1. **Sepuluh arti membocorkan jawabannya sendiri.** Audit menemukan `teraflop`, `megaflop`, `disk`, `wordnet`, `konimeter`, `marching`, `blowback`, `solfa`, `juju`, dan `game` muncul sebagai kata utuh di dalam petunjuk Indonesianya. Record tersebut tidak dipakai sebagai target soal berbasis ingatan, pasangan, susun huruf, Crossword, atau Tantangan Harian baru. Semuanya tetap tersedia sebagai flashcard, yang menampilkan arti setelah pengguna membuka kartu. ID dan isi kamus tidak diedit.
2. **Pilihan ganda harus memiliki tiga jawaban salah yang sungguh berbeda.** Dari 2.990 target aman, Tebak Arti dan Tebak Kata masing-masing mendapat tiga pengalih unik untuk setiap kata. Opsi selalu dari Technology, tidak berbagi arti, alias, sinonim, atau varian ejaan dengan jawaban benar maupun opsi lain. Dengan filter CEFR aktif, ketiga opsi cocok dengan level sasaran. Kelas kata dan tag subtopik diprioritaskan; hanya 8 target yang harus memakai fallback kelas kata dan 48 target fallback subtopik karena jumlah alternatif yang cocok tidak cukup. Fallback tetap berada dalam Technology dan level CEFR yang sama.
3. **Pasangan yang ambigu tidak lagi menggandakan jawaban.** Setelah target yang membocorkan jawaban disisihkan, Cocokkan Kata menyisakan 2.103 pasangan arti/lema unik dari 2.990 target aman. Record dengan terjemahan atau jawaban yang sama tidak muncul sebagai beberapa pasangan.
4. **Crossword mendapat kumpulan jawaban dan petunjuk yang lebih aman.** Sebanyak 1.228 record aman memenuhi format lema satu kata sepanjang 5–11 huruf; setelah pasangan ambigu dibuang, 983 tetap sebagai calon unik. Sebanyak 36 definisi Inggris menyebut lema atau alias jawabannya dan disembunyikan dari petunjuk. Sembilan dari 36 record itu juga masuk ke daftar arti Indonesia yang bocor; satu daftar gabungan berisi 37 record ada di `data/category_drafts/technology/technology-games-review.csv`. Petunjuk yang tampil menyertakan kelas kata, subtopik, dan definisi Inggris yang lolos pemeriksaan. Kisi pemeriksaan menghasilkan 4 jawaban Technology yang saling berpotongan.
5. **Konteks Technology digunakan konsisten.** Flashcard, pilihan ganda, tebak kata, ketik, susun huruf, Cocokkan Kata, dan Crossword menggunakan label koleksi/topik serta kelas kata yang sesuai. Definisi Inggris hanya ditampilkan jika pemeriksaan tidak menemukan jawaban pada definisi tersebut. Petunjuk Science lama tetap tersedia; header dan merek aplikasi tetap VocabNesia.
6. **Pemeriksaan dan penilaian jawaban tetap sama.** Penilaian menggunakan kata utama dan varian ejaan yang sudah ditetapkan untuk Ketik Kata. Penghitungan progres, SRS, XP, riwayat, dan penyimpanan IndexedDB tidak diubah.

## Verifikasi

- `node tools/audit_technology_games.js`: tepat 3.000 Technology, 3.000 terjemahan runtime, 2.990 target aman, 10 arti dan 36 definisi membocorkan lema/alias, 2.103 target Cocokkan unik, 1.228 calon Crossword, 983 calon Crossword unik; 3.000 record tetap berstatus kandidat/draf editorial.
- `node tests/technology_games_quality_smoke.js`: seluruh 2.990 target diuji untuk dua arah pilihan ganda, keunikan opsi, kategori Technology, CEFR, alias, dan fallback kelas kata/subtopik. Uji juga menjalankan builder soal aplikasi, 5 pemilihan Daily Challenge aman, kelayakan tiap mode, konteks petunjuk, dan generator kisi yang berpotongan.
- `node tests/science_games_quality_smoke.js`, `node tests/crossword_smoke.js`, dan `node tests/daily_challenge_smoke.js` dijalankan sebagai regresi.
- Syntax check JavaScript serta `git diff --check` lulus.

## Batas audit

Audit ini meningkatkan cara soal menggunakan data, bukan menyatakan bahwa semua arti, CEFR, tag, atau definisi Technology sudah divalidasi ahli. Semua terjemahan Indonesia Technology masih draf mesin; kategori dan CEFR mengikuti catatan audit masing-masing. Penyaringan bocoran hanya memeriksa ejaan utama dan alias yang tersedia pada record. Browser produksi, sesi IndexedDB pada origin GitHub Pages, dan sinkronisasi lintas perangkat belum diuji langsung; Playwright tidak terpasang pada lingkungan pemeriksaan ini.
