# Proyek Kosakata Science — Target 3.000 Entri

## Tujuan dan batas cakupan

Menyiapkan **3.000 lema baru dan unik** untuk koleksi **Science / Sains** di VocabNesia. Science menjadi salah satu koleksi di dalam aplikasi, bukan branding umum. Kosakata dibagi dengan tag subtopik, sehingga pengguna dapat memilih misalnya Biology atau Physics tanpa membuat empat koleksi STEM tercampur.

Cakupan mencakup metode ilmiah, pengukuran dan analisis data ilmiah, fisika, kimia, biologi/genetika, ekologi/lingkungan, ilmu bumi/laut, serta astronomi/planetologi. Kosakata teknologi terapan, rekayasa, dan matematika murni disimpan untuk koleksi STEM berikutnya. Istilah medis dimasukkan hanya saat menunjang ilmu biomedis; daftar ini bukan panduan diagnosis.

| Tag subtopik | Target lema |
|---|---:|
| Metode ilmiah dan laboratorium | 300 |
| Fisika | 450 |
| Kimia dan material | 450 |
| Biologi, genetika, dan biomedis | 550 |
| Ekologi dan ilmu lingkungan | 350 |
| Ilmu bumi, laut, dan iklim | 400 |
| Astronomi dan ilmu planet | 300 |
| Pengukuran, data, dan statistik sains | 200 |
| **Total** | **3.000** |

Target berarti **3.000 entri bersih yang belum ada** setelah deduplikasi terhadap semua kata yang sudah ada dan antarbatch. Istilah sains yang sudah menjadi bagian koleksi IELTS tetap berada di IELTS dan tidak dihitung lagi sebagai kata baru. Tidak ada perubahan pada ID, arti, kategori, progres, favorit, XP, atau riwayat kata lama.

## Format data yang akan digunakan

Skema mencakup lema/frasa, kelas kata, arti Indonesia, kategori utama `Science`, tag subtopik, definisi Inggris, contoh bilingual, sumber, status editorial, dan CEFR beserta metode. Pada build draf ini, definisi dan terjemahan tersedia untuk semua 3.000 baris, tetapi kolom contoh dan usage masih kosong; ejaan alternatif/pelafalan belum menjadi cakupan.

Arti Indonesia adalah padanan belajar, bukan pengganti definisi teknis. Sebagian besar arti Indonesia pada build ini diterjemahkan otomatis dengan Google Sheets dan tetap berstatus draf untuk tinjauan manusia; beberapa istilah kunci telah dikoreksi editorial. Level CEFR mengukur perkiraan kesulitan leksikal bahasa Inggris, bukan penguasaan konsep sains. Kecocokan dari daftar rujukan ditandai `source:`; hasil estimasi ditandai `estimate:`. Level estimasi bukan level resmi.

## Riset sumber dan hak penggunaan

Sumber digunakan untuk memeriksa lema, kelas kata, konsep, dan keluasan bidang. Pada build ini, 2.981 gloss OEWN tetap disajikan dengan atribusi per lema; 19 definisi editorial dibuat untuk entri pilot yang tidak memiliki synset OEWN. Contoh orisinal belum ditulis.

- [Open English WordNet 2025](https://en-word.net/view/lemma/documentation) menyediakan jaringan lema, POS, dan makna. Halaman proyek menyatakan lisensi CC BY 4.0; atribusi kepada Princeton WordNet dan komunitas Open English WordNet harus dipertahankan. Salinan OEWN yang sudah ada di proyek dicatat di `sources/README.md`.
- [USGS Thesaurus](https://apps.usgs.gov/thesaurus/) menyediakan vocabulary terkontrol dan hubungan hierarkis untuk konsep sains, terutama geosains. USGS menyatakan data/informasi yang dibuat USGS berada di domain publik AS, tetapi materi pihak ketiga di situsnya bisa memiliki hak terpisah; sumber setiap bahan tetap perlu diperiksa dan kredit USGS diberikan.
- [NASA Universe Glossary](https://science.nasa.gov/universe/glossary/) dan [NASA Lunar Science Glossary](https://science.nasa.gov/lunar-science/resources/glossary/) menjadi rujukan istilah astronomi/planetologi. Panduan NASA menyatakan materi NASA umumnya tidak dilindungi hak cipta AS, dengan pengecualian untuk materi pihak ketiga; penggunaan tidak boleh menyiratkan dukungan NASA dan identitas/logonya tidak ikut digunakan.
- [NHGRI Talking Glossary](https://www.genome.gov/genetics-glossary) memuat hampir 250 istilah genomik yang dijelaskan oleh spesialis NHGRI. Glossary ini digunakan sebagai pemeriksaan konsep biologi/genetika, bukan untuk menyalin uraian dan contoh kalimatnya.
- [NIST SI Units](https://www.nist.gov/pml/owm/metric-si/si-units) dan [NIST Copyrights & Disclaimers](https://www.nist.gov/copyrights-disclaimers) menjadi rujukan pengukuran dan satuan. NIST menyebut informasi webnya dapat disebarkan kecuali bagian yang ditandai berhak cipta; atribusi yang sesuai tetap diberikan.
- **OpenStax tidak dijadikan sumber teks untuk paket yang dapat dimonetisasi**: kebijakan lisensi saat ini menyatakan buku-bukunya CC BY-NC-SA 4.0, yang melarang penggunaan komersial tanpa izin.

OEWN memberi sumber leksikal berlisensi terbuka, tetapi tidak dengan sendirinya menetapkan bahwa setiap lema adalah istilah Science. Keanggotaan subtopik harus tetap diperiksa oleh editor bidang. Kecocokan CEFR-J/Octanove dari versi rancangan awal telah dikeluarkan dari semua 3.000 baris Science sebelum integrasi; seluruh level Science saat ini adalah perkiraan editorial. Data CEFR untuk seed lama IELTS tetap memiliki provenance sendiri. Sebelum distribusi komersial, pertahankan atribusi OEWN, ikuti ketentuan sumber, dan tinjau hak sumber pihak ketiga lainnya.

## Tahapan editorial

1. Bangun bank kandidat menurut kuota subtopik; normalisasi ejaan, bentuk tunggal/jamak, tanda hubung, dan frasa istilah.
2. Deduplikasi terhadap seed 3.064 kata IELTS dan semua kandidat baru. Jangan menghidupkan kata yang pernah dihapus pengguna saat migrasi seed.
3. Tinjau apakah lema benar-benar berguna untuk pembelajar bahasa Inggris; singkirkan nama dagang, akronim yang terlalu sempit, varian ejaan duplikat, dan istilah yang tidak relevan.
4. Tulis arti Indonesia, definisi ringkas, usage/collocation, dan contoh bilingual yang orisinal. Verifikasi akurasi dengan sumber utama bidangnya.
5. Tambahkan atribusi/provenance per sumber yang benar-benar digunakan; tandai `editorial_draft` sampai ditinjau. Periksa lisensi setiap snapshot sebelum memasukkannya ke data yang disebarkan.
6. Cocokkan CEFR dengan CEFR-J/Octanove bila tersedia; untuk istilah teknis yang tidak ada, isi perkiraan yang jelas ditandai dan ditinjau. CEFR tidak digunakan untuk memutuskan apakah konsepnya mudah.
7. Baru setelah semua batch lolos pemeriksaan, bentuk impor kategori Science dan tambahkan ke seed sebagai versi baru. Penambahan harus memakai alur migrasi versi master agar data lama, kata yang sudah dihapus, dan progres pribadi tetap aman.

## Status awal sebelum build — 30 November 2026

- Seed lokal berisi 3.064 entri, dan seluruhnya berkategori utama `ielts`.
- Sejumlah istilah sains dasar sudah tercakup dalam IELTS (misalnya `hypothesis`, `experiment`, `evidence`, `molecule`, `genome`, dan `biodiversity`). Istilah tersebut tetap di IELTS; daftar Science menghitung hanya lema baru.
- **Batch pilot 001: 59 lema kandidat** dalam `data/science/science-pilot-batch-001.csv` dan `.json`. Pemeriksaan NFKC/huruf kecil/frasa terhadap seed saat ini tidak menemukan duplikat pada batch ini. Ini baru bank istilah dengan padanan ringkas; definisi, contoh bilingual, sumber spesifik per lema, dan level CEFR masih perlu diteliti sebelum dapat diimpor. Semua baris ditandai `candidate_unverified`.
- Belum ada kata Science yang ditambahkan ke aplikasi publik. Langkah berikutnya adalah review ejaan/POS/arti dan verifikasi satu per satu, lengkapi definisi serta contoh orisinal, lalu lanjutkan bank kandidat bertahap sampai kuota 3.000 terpenuhi.

## Hasil build — 30 November 2026 (draf untuk review)

### Capaian dan pemeriksaan data

- Target tercapai pada tingkat **bank kandidat: 3.000 lema baru** dengan ID `SCI-0001`–`SCI-3000`. Normalisasi NFKC/huruf kecil/frasa menghasilkan 3.000 istilah unik; pemeriksaan terhadap 3.064 istilah seed IELTS lokal menemukan 0 benturan. Seed lama tidak diubah.
- Semua 3.000 baris memiliki padanan Indonesia, kelas kata, kategori utama `Science`/`Sains`, subtopik, definisi Inggris, metode CEFR, status dan jejak sumber. Status ini belum sama dengan persetujuan editorial untuk aplikasi.
- Arti Indonesia pada dataset V4.6.1: 58 baris memakai padanan dari batch pilot; 2.934 baris memakai saran Google Translate; 8 baris memakai istilah/koreksi editorial. Semua tetap perlu tinjauan manusia. Rumus terjemahan sudah dibekukan sebagai nilai, bukan formula.
- Definisi Inggris: 2.981 berasal dari gloss OEWN yang diberi atribusi per baris; 19 definisi untuk istilah pilot tak berpasangan dengan synset OEWN ditulis sebagai draf editorial. Seluruh 3.000 contoh kalimat dan kolom usage masih kosong.
- POS: noun 2.736; adjective 220; verb 36; noun phrase 8. CEFR: C1 721; C2 2.279; estimator pada build ini tidak memberi entri Science level A1–B2. Semua 3.000 level merupakan estimasi editorial, bukan level resmi dan tidak menyalin level dari daftar eksternal.

### Distribusi subtopik aktual

| Subtopik | Jumlah |
|---|---:|
| Metode ilmiah dan laboratorium | 148 |
| Fisika | 850 |
| Kimia dan material | 591 |
| Biologi dan biomedis | 916 |
| Ekologi dan lingkungan | 31 |
| Bumi, laut, dan iklim | 238 |
| Astronomi dan ilmu planet | 157 |
| Pengukuran, data, dan statistik | 69 |
| **Total** | **3.000** |

Distribusi ini mengikuti kandidat OEWN yang lolos filter/deduplikasi, bukan kuota awal. Ketimpangan terutama menunjukkan keterbatasan sumber dan filter otomatis; bagian dengan jumlah rendah perlu diperluas melalui sumber bidang resmi.

### Sumber, lisensi, dan penggunaan

- Open English WordNet 2025 dipakai untuk lema, POS, synset, dan 2.981 gloss definisi; data dirilis CC BY 4.0. Atribusi dan ID synset disimpan per entri serta dicantumkan di `THIRD_PARTY_NOTICES.md`. Definisi tetap perlu pemeriksaan konteks karena sense pertama WordNet belum tentu sense sains yang paling tepat.
- Google Translate dipakai hanya untuk menyusun draf padanan Indonesia. Ini bukan pengesahan terminologi dan tidak menjamin padanan teknis; editor harus memeriksa istilah ambigu dan ragam Indonesia.
- Build awal sempat memakai 97 kecocokan kata+POS CEFR-J/Octanove. Sebelum integrasi, seluruhnya diganti menjadi estimasi editorial agar daftar level eksternal tidak ikut didistribusikan. Jika kelak ingin memakai level tersebut lagi, ikuti acknowledgment/konsultasi CEFR-J dan lisensi CC BY-SA 4.0 Octanove.
- USGS/NASA/NHGRI/NIST dipakai sebagai rencana rujukan pemeriksaan konsep pada tahap editorial, bukan sebagai sumber teks yang disalin per lema pada build otomatis ini.

### Status aplikasi dan tindak lanjut editorial

Dataset disimpan di folder Google Drive proyek:

- Lembar kerja: https://docs.google.com/spreadsheets/d/16KmLW2au-EaUGolI0RnO6vHffmhc0ncG1n-Q8NAorp8/edit
- CSV: https://drive.google.com/file/d/1S9wiNmTTIlNfQgXg6cBESFV9pjJdm1_l/view
- JSON: https://drive.google.com/file/d/1-68c0nfrHJT5a75aQtgSnWq7Psrc82KY/view
- Backup Excel: https://drive.google.com/file/d/12UzYdgsoXyGoZ5v95IyDrKATBPVfB-j7/view

Integrasi V4.6 memakai branch dari `main` V4.5. Seed 6 menambahkan SCI-* secara satu kali, menjaga seed lama/progres dan tidak mengembalikan kata yang dihapus; kategori Science terdaftar terpisah. Rincian integrasi aktual, pemeriksaan, dan deploy dicatat di `docs/SCIENCE_3000_INTEGRATION_AUDIT.json` serta `docs/QA.md`. Sebelum menganggap bank siap publikasi/editorial atau monetisasi, tetap tinjau lema/sense/terjemahan, lengkapi contoh/usage, validasi perkiraan CEFR dan provenance sumber.

## Audit tindak lanjut V4.6.1 — 30 November 2026

### Target dan pemeriksaan sumber

- Target jumlah telah tercapai: **3.000 entri Science** dengan ID `SCI-0001`–`SCI-3000`, unik setelah normalisasi, dan tanpa benturan dengan 3.064 seed IELTS. Total seed aplikasi tetap 6.064.
- Seluruh 2.981 baris yang merujuk Open English WordNet dicocokkan kembali dengan paket JSON resmi OEWN 2025. Semua ID synset ditemukan, lema tercantum sebagai anggota synset yang benar, dan lexfile cocok. Sebanyak 2.979 gloss sama persis; `photometer` berbeda hanya pada kapitalisasi/tanda baca, sedangkan definisi `abrasion` merupakan parafrasa editorial ringan dan tetap perlu review. [Rilis resmi OEWN 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) menyediakan snapshot dan riwayat lisensinya.
- Delapan tag subtopik yang jelas keliru diperbaiki tanpa mengganti kata atau ID: `biomedicine`, `biometrics`, dan `biometry` dipindah ke Biologi dan biomedis; `conservation of matter` dan `conservation of parity` ke Fisika; `meteortropism` ke Ekologi dan lingkungan; `orbitale` dan `orbital point` ke Biologi dan biomedis karena definisi sumbernya menyebut titik anatomi rongga mata. Arti `variance` juga dibetulkan menjadi “varians; ukuran sebaran nilai dari rerata”. Sebanyak 39 isian lexfile OEWN yang kosong dilengkapi dari synset resmi setelah diverifikasi.

### Batas mutu yang masih terbuka

Hitungan 3.000 adalah capaian bank draf, bukan persetujuan editorial atas semua isi. Audit menemukan contoh yang masih perlu ditinjau: `market analysis`, `ratio analysis`, dan `technical analysis` memakai sense bisnis/keuangan; `paleocontact hypothesis` ditandai sumber sebagai pseudo-sains; `microscopical` memiliki padanan Indonesia yang tidak sesuai dengan sense adjektiva; dan `asteroid` memakai sense adjektiva “berbentuk bintang”, bukan sense astronomi sebagai nomina. Ini menunjukkan pencocokan synset dan lema yang benar belum menjamin setiap sense cocok untuk koleksi Science.

Sebaran tag setelah koreksi tetap tidak merata: metode/laboratorium 148, fisika 852, kimia/material 591, biologi/biomedis 921, ekologi/lingkungan 27, bumi/laut/iklim 238, astronomi/planet 154, dan data/statistik 69. Sebagian besar arti Indonesia tetap merupakan draf terjemahan otomatis, semua CEFR adalah estimasi, dan contoh kalimat serta usage belum ditulis. Karena itu daftar masih berstatus **draf untuk review**, termasuk untuk penggunaan komersial.

### Migrasi koreksi yang aman

Versi aplikasi 4.6.1 menaikkan `seedVersion` ke 7. Pengguna V4.6 menerima koreksi kategori hanya jika tag tersimpan masih persis sama dengan nilai seed lama; padanan `variance` hanya berubah jika arti tersimpan masih persis nilai terjemahan lama; lexfile OEWN hanya diisi jika kolom lokal kosong. Nilai yang berbeda dipertahankan sebagai perubahan pengguna. Migrasi tidak mengganti ID/lema dan tidak mengubah favorit, progres review, XP, histori, atau data pribadi. Karena semua kata Science tetap memiliki `introduced_version: 6`, pengguna yang telah mencapai seedVersion 6 tidak mendapat kembali entri Science yang sebelumnya mereka hapus.

Ekspor CSV, JSON, XLSX, seed aplikasi, dan audit telah dibangun kembali dari korpus 3.000 yang sama. Rincian audit sumber dan daftar contoh review ada di `docs/SCIENCE_3000_INTEGRATION_AUDIT.json`.

## Daftar sumber

1. Open English WordNet, dokumentasi lisensi dan kontribusi: https://en-word.net/view/lemma/documentation
2. USGS Thesaurus: https://apps.usgs.gov/thesaurus/
3. USGS Copyrights and Credits: https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits
4. NASA Universe Glossary: https://science.nasa.gov/universe/glossary/
5. NASA media usage guidance: https://www.nasa.gov/nasa-brand-center/images-and-media/
6. NHGRI Talking Glossary: https://www.genome.gov/genetics-glossary
7. NIST SI Units: https://www.nist.gov/pml/owm/metric-si/si-units
8. NIST Copyrights and Disclaimers: https://www.nist.gov/copyrights-disclaimers
9. OpenStax license information: https://help.openstax.org/s/article/Licensing-information-of-OpenStax-textbooks
10. CEFR-J Wordlist and usage conditions: https://cefr-j.org/download_eng
11. CEFR-J commercial-use contact guidance: https://cefr-j.org/contact_eng.html
12. Octanove Vocabulary Profile, CC BY-SA 4.0: https://github.com/openlanguageprofiles/olp-en-cefrj
13. Google Sheets GOOGLETRANSLATE function: https://support.google.com/docs/answer/3093331?hl=en

## Audit ulang level CEFR — 1 Desember 2026

Label awal semua 3.000 entri hanya C1/C2 (721/2.279). Pemeriksaan panjang lema menunjukkan hampir seluruh kata dengan 11 karakter atau lebih masuk C2; panjang kata saja tidak cukup untuk menilai level. Versi koreksi final tidak memakai panjang sebagai dasar C2: A1 4, A2 18, B1 57, B2 95, C1 2.815, dan C2 11.

Urutan sumber: (1) kecocokan exact lemma+POS dengan CEFR-J 1.5 atau Octanove 1.0, 101 entri; (2) estimasi dari 25 tetangga dengan hitungan akademik di daftar frekuensi OANC/Lingevo saat lemma+POS tersedia tetapi tidak ada label rujukan, 122 entri; (3) estimasi sementara C1 untuk 2.777 istilah khusus yang tidak tercakup profil/frekuensi. Kelompok ini belum dipisah per kata; sebagian mungkin lebih tepat B2 atau perlu evaluasi ahli, dan tidak ada C2 yang diputuskan dari panjang ejaan. File `data/science/science-cefr-review.csv` menyimpan level lama/baru, metode, hitungan frekuensi, serta alasan untuk setiap ID.

Model frekuensi diuji pada holdout acak 80/20 dari pasangan profil+POS yang tercatat di OANC: akurasi label tepat 33,71%, galat absolut rata-rata 0,887 level, dan 80,19% berada dalam satu level. Model ini berguna sebagai petunjuk kasar dan tetap berisiko salah pada makna khusus Science. Rubrik 2.777 lema yang tidak cocok dengan profil/frekuensi adalah estimasi editorial; CEFR tidak mempublikasikan level resmi per lema dan ketiadaan dalam korpus kecil bukan bukti level C2. Rujuk `docs/SCIENCE_CEFR_AUDIT.json` untuk jumlah, transisi, hash sumber, dan kebijakan migrasi.

Migrasi aplikasi V11 memperbarui CEFR pada record SCI yang masih membawa metode otomatis Science V9/V10 lama saja. Level yang diedit pengguna atau metode manual tidak ditimpa; migrasi tidak mengubah arti, definisi, POS, tag, ID, progres, favorit, XP, histori, ataupun mengembalikan kata yang dihapus.
