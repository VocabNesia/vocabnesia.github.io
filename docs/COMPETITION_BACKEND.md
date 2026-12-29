# Kompetisi VocabNesia di Supabase

## Pemasangan

Jalankan dahulu pada proyek staging dengan Supabase Auth. Gunakan akun pemilik database yang dapat membaca `auth.users`, membuat schema privat, serta memasang fungsi dan jadwal. Simpan cadangan database sebelum migrasi. Contoh di bawah memakai alias koneksi PostgreSQL `vocabnesia` yang sudah disiapkan operator. Jangan sertakan kredensial database atau service role di APK, dalam repositori, atau di browser.

Dari direktori utama proyek, gunakan Node untuk mengambil bank soal dari kamus bawaan beserta pengayaan yang tersedia di rilis ini. Tahap ini tidak membaca data pribadi atau IndexedDB.

```sh
export PGSERVICE=vocabnesia
psql -X -v ON_ERROR_STOP=1 -f supabase/competition.sql
bankfile="$(mktemp)"
node tools/competition-bank.cjs > "$bankfile" && psql -X -v ON_ERROR_STOP=1 -f "$bankfile"
```

Migrasi menyiapkan schema privat `vn`, mengaktifkan RLS pada tabel, mencabut akses langsung dan memberi peran authenticated hak mengeksekusi satu RPC `public.vn_competition(action text, payload jsonb)`. Jangan tambahkan `vn` ke daftar schema API. Migrasi dapat dijalankan ulang. Tabel sinkronisasi akun dari `supabase/schema.sql` terpisah dan tidak dimodifikasi.

Importer memakai pemeriksaan mutu soal yang sama dengan game dan membutuhkan setidaknya tiga pengecoh. Pada bank rilis yang diuji, 23.791 entri lolos. Hitungan dapat berubah setelah penyuntingan kamus. Perbarui kembali dengan proses yang sama saat tidak ada turnamen aktif. Upsert berdasarkan ID tidak menghapus entri lama yang keluar dari bank. Tinjau dan nonaktifkan entri usang secara terpisah sebelum turnamen berikutnya. Berkas sementara berisi kunci jawaban. Simpan hanya di lingkungan pengelola dan hapus setelah validasi.

Aktifkan ekstensi pg_cron pada Supabase lalu pasang penjadwal berikut satu kali.

```sh
psql -X -v ON_ERROR_STOP=1 -f supabase/competition-cron.sql
```

Periksa bank, musim, jadwal, dan log operasional di SQL Editor.

```sql
select category,level,count(*) from vn.bank group by 1,2 order by 1,2;
select id,status,reg,starts,ends from vn.seasons order by starts desc;
select last_tick,last_error,failures from vn.settings;
select jobname,schedule,active from cron.job where jobname='vn-competition-minute';
select status,return_message,start_time from cron.job_run_details
 where jobid in (select jobid from cron.job where jobname='vn-competition-minute')
 order by start_time desc limit 5;
```

Untuk menunjuk admin, periksa identitas pengguna di Supabase Auth lalu ganti placeholder sebelum menjalankan SQL ini sebagai pemilik. Pengguna tetap harus masuk melalui Auth. Cabut akses dengan menghapus baris yang sesuai di `vn.admins`.

```sql
insert into vn.admins(uid) values ('<UUID admin terverifikasi>'::uuid) on conflict do nothing;
```

Sambungkan aplikasi ke proyek yang sama. Pastikan panggilan `state` memakai JWT pengguna terverifikasi. Respons bisa berupa penolakan SQL atau JSON dengan properti `error`. Dalam kedua kasus tampilkan kesalahan dan jangan memasukkan skor latihan lokal ke basis data. Gunakan ID permintaan yang sama ketika koneksi terputus dan periksa `state.active` sebelum memulai ronde pengganti.

## Aturan server

- Jam database menjadi acuan. Jadwal bawaan memakai Asia/Kuala_Lumpur dan nomor pekan ISO. Pendaftaran dibuka Selasa pukul 00.00. Pertandingan berlangsung Jumat pukul 18.00 sampai sebelum Senin pukul 00.00. Pendaftaran ketika LIVE mensyaratkan waktu tersisa cukup untuk satu ronde penuh. Waktu pada formulir admin menggunakan UTC.
- Penjadwal mengunci proses per transaksi, membuat pekan yang terlewat, meninjau status, mengirim pesan dalam aplikasi, memfinalkan hasil dan mendistribusikan hadiah. Jika cron terhenti, beberapa permintaan pengguna juga memicu pemeriksaan berkala. Setelah gangguan, periksa log dan jalankan `select vn.tick();` sebagai pemilik. Pantau `last_error` serta riwayat cron.
- Putaran latihan terverifikasi terdiri dari lima soal. Syarat awal turnamen ialah tiga sesi terverifikasi atau penguasaan 30 kata melalui latihan server. Tiga jawaban benar berurutan untuk kata yang sama menunjukkan penguasaan. Data belajar lama, XP lokal, mode tamu dan simulasi perangkat tetap terpisah. Pemain juga harus menyetujui aturan serta ikrar.
- Aturan awal turnamen memakai 20 soal, 10 detik per soal dan maksimal 5 percobaan. Percobaan dihitung sejak mulai, termasuk jika ditinggalkan. Server memilih soal dengan susunan tingkat kesulitan yang konsisten, mengacak opsi, menyimpan kunci privat dan mengirim satu soal aktif. Keterlambatan jaringan ikut memengaruhi waktu. Jawaban terlambat atau dilewati mendapat nol.
- Server memvalidasi pemilik token, batas ronde, urutan dan ID soal, serta pengulangan permintaan. Poin dihitung di database. Tiga perpindahan tab yang tercatat, tiga respons kurang dari 250 milidetik, atau satu posisi jawaban yang sama untuk sedikitnya sepuluh soal dapat memicu tinjauan. Latihan mencurigakan tidak masuk klasemen. Turnamen yang ditahan perlu keputusan admin beserta alasan sebelum hasil dikunci. Sinyal dari browser tidak selalu tersedia dan tidak menjamin pencegahan kecurangan.
- Papan reguler menggabungkan ronde valid. Klasemen turnamen memakai ronde terbaik atau jumlah tiga terbaik menurut konfigurasi. Penyelesaian seri mempertimbangkan akurasi, waktu, urutan selesai dan ID yang stabil. Divisi awal Open. Papan tim dan kelompok membandingkan anggota secara individual. Hasil final disimpan sebagai rekaman per musim.
- LP bawaan adalah poin tiap ronde valid dibagi 10 dan dibulatkan ke bawah. XP kompetisi mencakup 10 XP per jawaban benar dan hadiah yang diklaim. Setiap peserta memperoleh satu tingkat hadiah virtual. Batas klaim awal 30 hari, nilai 0 berarti tanpa kedaluwarsa. Ledger mengunci klaim ganda. Tidak ada pembayaran uang atau voucher.
- Aksi konfigurasi dan tinjauan dicatat dalam audit. Batasi akses ekspor admin. Tentukan kebijakan retensi untuk riwayat jawaban, identitas, log dan tanda kecurigaan sebelum peluncuran. Pengumuman melalui kotak masuk aplikasi tidak memerlukan pengiriman push eksternal.

## Pengujian dan batas validasi

```sh
npm install --prefix /tmp/vn-sql @electric-sql/pglite@0.6.4
NODE_PATH=/tmp/vn-sql/node_modules VN_TEST_BANK="$bankfile" node tests/sql-competition.cjs
```

Tes membuat PostgreSQL sementara, menyimulasikan tiga akun Auth dan jam server, memasang migrasi dua kali, lalu menjalankan skenario dengan 72 contoh soal. Jika VN_TEST_BANK diisi, tes juga memasukkan seluruh SQL bank rilis. Pengujian mencakup larangan akses langsung dan admin, pergantian tahun ISO pekan ke-53, konfigurasi dan pembuatan musim, pendaftaran, duplikasi permintaan, pemalsuan skor, tenggat waktu, kelompok, tinjauan, hadiah dan arsip.

PGlite menggunakan satu koneksi. Permintaan simultan dalam pengujian diantrikan. Sebelum produksi, uji ulang memakai dua sesi PostgreSQL sungguhan dan dua perangkat melalui Supabase Auth dan PostgREST, termasuk kehilangan jaringan saat klaim. Ukur kinerja klasemen pada volume pengguna yang dituju dan tinjau contoh soal per kategori. Uji lokal tidak mengaktifkan proyek Supabase, memeriksa konfigurasi eksternal atau menjalankan ekstensi cron terkelola.
