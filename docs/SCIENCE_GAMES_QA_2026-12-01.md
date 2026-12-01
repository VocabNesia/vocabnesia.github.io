# Science games and practice QA — 1 December 2026

## Cakupan audit

Audit mencakup tujuh permainan reguler—Flashcard, Tebak Arti, Tebak Kata, Ketik Kata, Cocokkan Kata, Susun Huruf, dan Crossword Puzzle—serta Tantangan Harian. Fokusnya ialah kejelasan soal, keunikan jawaban, mutu petunjuk, relevansi pilihan salah, dan penggunaan metadata Science. Perubahan ini tidak mengedit bank kosakata.

## Temuan dan perbaikan

1. **Pengalih jawaban pilihan ganda sebelumnya dapat bertabrakan.** Kosakata dengan arti Indonesia tumpang tindih, sinonim, varian ejaan, atau lema yang sama bisa muncul sebagai pilihan salah yang sebenarnya benar. Pemilih soal kini mengecualikan alias tersebut dan mencari tiga opsi berbeda. Untuk target Science, seluruh opsi jawaban tetap berasal dari Science; kelas kata yang sama dipilih lebih dahulu dan level CEFR yang sedang dipilih diutamakan bila cukup kandidat. Daftar pengalih diacak sekali per sesi dan titik awal bergeser per soal agar opsi tidak berulang terus.
2. **Cocokkan Kata dapat menampilkan pasangan yang ambigu.** Baris dengan arti/alias terjemahan atau jawaban yang sama sekarang hanya ditampilkan satu kali. Dari 3.000 record Science, 2.749 memenuhi syarat sebagai pasangan jawaban unik untuk permainan ini.
3. **Crossword membutuhkan jawaban dan petunjuk yang tidak ambigu.** Kisi hanya mengambil lema satu kata 5–11 huruf. Jawaban dengan arti, sinonim, atau varian ejaan yang tumpang tindih tidak dipakai berulang. Petunjuk Science menampilkan arti Indonesia, kelas kata, subtopik, serta definisi Inggris bila definisi itu tidak menyebut lema atau sinonim jawabannya. Sebanyak 35 definisi yang berisiko membocorkan jawaban disembunyikan. Dari 3.000 record, 511 cocok dengan batas bentuk kata sebelum penyaringan benturan jawaban; kisi QA menghasilkan lima istilah yang saling berpotongan.
4. **Label soal Crossword diperbaiki.** Instruksi sekarang bersifat umum; kata Science hanya ditampilkan bila pemain memilih kosakata Science. Kartu permainan menunjukkan jumlah kata yang memenuhi syarat dan alasan ketika Crossword belum dapat dimulai.
5. **Informasi kontekstual tersedia di latihan Science.** Kelas kata/topik ditampilkan pada flashcard dan Cocokkan Kata; definisi yang lolos pemeriksaan bocoran juga membantu soal pilihan ganda, tebak kata, ketik, susun huruf, dan petunjuk Crossword. Penilaian tetap memakai kata kunci dan transaksi review/SRS yang sama.

## Pemeriksaan

- Seluruh 3.000 target Science diuji untuk tiga pengalih unik pada Tebak Arti dan Tebak Kata. Semua target memperoleh opsi dalam koleksi yang sama dan dengan kelas kata yang sama untuk soal arti; alias arti, sinonim, dan ejaan tidak tumpang tindih.
- Target dengan level CEFR terpilih diuji agar opsi tetap pada level itu bila ada sekurangnya tiga alternatif unik.
- Integrasi `prepare()` diuji untuk Tebak Arti, Tebak Kata, dan Tantangan Harian; seluruh pilihan runtime pada target Science tetap unik dan berasal dari Science.
- `tests/crossword_smoke.js`, `tests/daily_challenge_smoke.js`, `tests/analytics_dashboard_smoke.js`, dan `tests/science_games_quality_smoke.js` lulus. Runtime inline diperiksa dengan `node:vm`; `node --check` dan `git diff --check` juga lulus sebelum commit.

## Batas hasil

Pemeriksaan keunikan berdasar arti, ejaan, dan sinonim yang tersimpan pada dataset; pemeriksaan ini tidak membuktikan bahwa semua distraktor memiliki kedekatan makna atau tingkat kesulitan yang sama. Semua 3.000 terjemahan/CEFR Science tetap memerlukan tinjauan editor bidang sebagaimana dicatat pada riset dan audit CEFR Science. UI langsung lintas browser/perangkat, IndexedDB di origin GitHub Pages, dan sesi nyata dengan data pengguna belum diuji. Kata, arti, level CEFR, kategori, favorit, XP, review, dan riwayat pengguna tidak diubah oleh audit ini.
