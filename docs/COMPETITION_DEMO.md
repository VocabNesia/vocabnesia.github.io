# Simulasi kompetisi VocabNesia

Gunakan mode demo untuk mencoba turnamen sebelum mengaktifkan layanan Supabase. Lawan, teman, riwayat, poin, liga, hadiah, dan izin admin bersifat simulasi. Data ini hanya berlaku di perangkat yang digunakan. Mode resmi menggunakan layanan dan akun tersendiri.

## Mencoba satu pekan

1. Buka halaman kompetisi dalam mode demo. Jam simulasi dimulai pada Selasa pukul 10.00 waktu Kuala Lumpur di pekan perangkat. Ada 26 lawan simulasi, empat pekan riwayat, satu hadiah yang bisa diklaim, dan tiga latihan contoh.
2. Ubah nama profil dan avatar bila diperlukan. Coba pencarian di klasemen, filter teman, tim atau kelas. Anda dapat menerima satu contoh undangan pertemanan. Kode contoh grup adalah `VOCAB01` dan `CLASS01`.
3. Mulai latihan lima soal. Setiap soal mengambil kata dari bank kosakata aplikasi. Pilih kategori dan level tertentu untuk latihan terarah. Jika bank kata terlalu kecil untuk menyediakan soal dan pilihan unik, perluas filter.
4. Setelah memenuhi salah satu syarat awal, tiga latihan atau 30 kata dikuasai, setujui aturan serta janji fair play untuk mendaftar. Pendaftaran dibuka Selasa pukul 00.00 dan tetap tersedia selama turnamen. Waktu mulai standar Jumat pukul 18.00. Batas akhir adalah Senin pukul 00.00, tepat sesudah Minggu berakhir. Waktu mengacu pada `Asia/Kuala_Lumpur`.
5. Gunakan kontrol simulasi untuk memulai turnamen. Batas awal lima percobaan, 20 soal per ronde, 10 detik per soal. Memulai ronde memakai satu percobaan termasuk bila pemain kemudian keluar. Memuat ulang halaman mempertahankan ronde serta tenggat. Memulai ronde menjelang penutupan memerlukan waktu yang cukup untuk seluruh ronde.
6. Majukan simulasi ke peninjauan. Jika ada tanda aktivitas mencurigakan, gunakan panel admin untuk memeriksa peserta dan mencatat alasan keputusan sebelum mengesahkan hasil.
7. Sahkan hasil dan bagikan hadiah. Cek riwayat dan Hall of Fame, lalu klaim hadiah. Ulangi klaim untuk menguji bahwa saldo hanya bertambah satu kali. Setelah itu lanjutkan ke pekan baru. Tombol reset demo menghapus data simulasi saja.

## Aturan simulasi

- Skor benar dihitung dari 100 poin dasar dan bonus kecepatan linear hingga 50 poin. Kalikan jumlah tersebut dengan bobot level dan pengali jawaban benar beruntun, lalu bulatkan ke bilangan terdekat. Jawaban salah atau terlambat bernilai nol dan memutus rentetan.
- Bobot A1 hingga C2 berturut-turut 1,0 / 1,1 / 1,2 / 1,4 / 1,6 / 2,0. Pengali rentetan naik dari 1,0 ke 1,1 / 1,2 / 1,3 / 1,4 / 1,5 pada jawaban benar ke-3, 5, 8, 11 dan 16.
- Mode turnamen memakai satu skor terbaik atau jumlah tiga ronde terbaik. Jika seri, urutan berikutnya ditentukan oleh akurasi, durasi yang lebih singkat, waktu pencapaian lebih awal dan ID pemain. Pencarian mempertahankan posisi di dalam lingkup klasemen terpilih.
- Ronde sah di arena memberikan 10 XP per jawaban benar dan satu LP per 10 poin penuh. Latihan arena mencatat kata dikuasai setelah tiga jawaban benar berturut-turut untuk kata itu. Kesalahan mengulang penghitung. Latihan kosong atau yang terindikasi tidak wajar dikecualikan.
- Tiga perpindahan layar yang terpisah, setidaknya tiga jawaban di bawah 250 milidetik, atau satu pilihan identik dalam seluruh ronde berisi sedikitnya 10 soal memicu peninjauan turnamen. Selama menunggu, hasil tidak masuk klasemen.
- Setiap peserta memperoleh paling banyak satu tingkat hadiah per pekan, dengan urutan podium, 10% teratas, 25% teratas, lalu partisipasi. Hadiah standar berlaku 30 hari.

## Batas simulasi dan pengujian

`competition/demo.js` menyimpan satu dokumen JSON di kunci localStorage `vocabnesia-competition-demo-v1`. Web Locks mengurutkan akses antartab pada peramban yang mendukungnya. Tanpa Web Locks gunakan satu tab. Permintaan terakhir untuk mulai, jawab, atau catat perpindahan layar dapat diulang dengan ID dan isi yang sama. Klaim diperiksa dengan catatan hadiah per pekan. Reset demo tidak mengubah kamus, progres, atau akun utama.

Jam perangkat dan data lokal dapat diubah oleh pengguna. Simulasi memakai divisi Open. Pemain contoh, statistik, penerimaan undangan, dompet, log admin, dan pemberitahuan berada di perangkat. Undangan yang dikirim keluar tetap menunggu. Jadwal, pesan dan aktivitas lawan diperbarui saat aplikasi mengakses simulasi. Tidak ada pengiriman push, transfer poin ke akun resmi, atau sinkronisasi lawan lintas perangkat dari mode ini. Rekap permainan aplikasi lama yang diterima melalui `localGame` hanya memengaruhi simulasi. Simulasi tidak memiliki otoritas untuk menerbitkan hadiah atau hasil resmi.

Jalankan `node --test tests/demo_competition.mjs` dari akar proyek untuk menguji aturan, penyimpanan, pergantian pekan, validasi ronde, peninjauan dan klaim dengan jam terkontrol. Pengujian ini terpisah dari pengujian SQL, antarmuka dan APK.
