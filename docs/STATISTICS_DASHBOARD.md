# Dashboard Statistik Belajar — V3.9

Halaman **Progres** menjadi dashboard statistik berlapis. Bagian paling atas menampilkan kosakata yang sudah dikuasai, sedang dipelajari, waktu aktif minggu ini dibanding minggu sebelumnya, streak harian/rekor, akurasi, dan progres target hari ini. Bagian detail dapat dibuka seperlunya.

## Rentang waktu

- **7 Hari**: hari ini dan enam hari sebelumnya.
- **30 Hari**: hari ini dan 29 hari sebelumnya.
- **Semua Waktu**: seluruh aktivitas lokal yang masih tersimpan.

Filter diterapkan pada akurasi dan analisis waktu produktif. Kartu waktu aktif selalu membandingkan pekan kalender berjalan (Senin–Minggu) dengan pekan sebelumnya. Untuk akurasi, dashboard membandingkan poin persentase dengan periode yang sama tepat sebelumnya bila kedua periode memiliki jawaban. Periode Semua Waktu tidak menampilkan perubahan tanpa pembanding historis yang sepadan.

## Cara angka dihitung

- **Dikuasai**: streak jawaban benar saat ini tiga atau lebih. **Sedang dipelajari**: sudah pernah direview tetapi belum mencapai streak itu. Kata tanpa review tampil sebagai Baru.
- **Tahap memori** memakai streak saat ini: Baru (0), Mengenal (jawaban pernah direkam tetapi streak 0), Familiar (streak 1), Mahir (streak 2), dan Dikuasai (streak 3+). Jawaban salah mengembalikan streak ke 0. Persentase tahap yang ditampilkan adalah penanda jenjang, bukan skor ilmiah retensi.
- **Akurasi** = jawaban benar dibagi seluruh jawaban yang direkam dalam rentang terpilih. Nilai flashcard mencakup penilaian ingatan pengguna; metrik ini bukan recall tertunda atau tes terstandar.
- **Forecast** menghitung tanggal `due` yang saat ini tersimpan untuk review pada masing-masing dari tujuh hari mendatang. Kata tanpa record review tidak dihitung.
- **Heatmap** memuat sekitar 182 hari aktivitas lokal. Warna mengikuti jumlah kata/jawaban pada hari itu; waktu aktif tanpa jawaban tetap ditandai tingkat pertama.
- **Kategori dan POS** menunjukkan jumlah kata dengan streak dikuasai dibanding seluruh entri pada kelompok. Label kategori memakai nama kategori utama yang dapat dikelola pengguna.
- **Kata sulit** diurutkan berdasarkan jumlah jawaban salah sepanjang riwayat, bukan penilaian editorial. Tombol latihan memulai sesi flashcard hingga sepuluh kata teratas.
- **Waktu paling produktif** mengelompokkan jawaban berdasarkan jam lokal: pagi 05–11, siang 12–16, sore/malam 17–20, dan malam 21–04. Rentang teratas baru diberi sorotan setelah memiliki sedikitnya lima jawaban.

## Pengumpulan waktu

Mulai V3.9, waktu aktif dicatat saat tab VocabNesia terlihat dan ada interaksi pengguna dalam 60 detik terakhir. Idle panjang tidak dihitung. Durasi disimpan berkala ke record aktivitas harian lokal; penutupan mendadak dapat kehilangan sebagian waktu sejak simpan terakhir. Distribusi waktu menjawab dicatat bersama jawaban baru. Versi lama tidak memiliki data stopwatch atau cap waktu jawaban, jadi dashboard tidak membuat angka minggu sebelumnya atau jam belajar historis. Rekor streak dihitung dari hari belajar dan waktu aktif yang masih tersimpan di perangkat ini.

Statistik disimpan lokal dan ikut dalam backup. Jika pengguna mengaktifkan sinkronisasi V4.0, record aktivitas yang sama—termasuk statistik, streak, waktu, dan target—ikut tersalin sebagai bagian dari snapshot akun. Lihat `docs/CLOUD_SYNC.md` untuk pengaturan serta pilihan konflik.

## Level pengguna (V4.10.0)

Level pengguna mengikuti jumlah kata yang saat ini berstatus Dikuasai (streak sedikitnya tiga jawaban benar berturut-turut), bukan XP. Jenjangnya: Beginner 0–49, Elementary 50–199, Intermediate 200–499, Upper-Intermediate 500–999, Advanced 1.000–1.999, dan Proficient 2.000 atau lebih. Beranda dan kartu Dashboard statistik memakai fungsi perhitungan yang sama, menampilkan rentang jenjang serta sisa kata menuju jenjang berikutnya. Proficient tidak memiliki jenjang lanjutan. Level XP lama tetap dihitung terpisah.
