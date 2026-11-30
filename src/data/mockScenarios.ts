import {
  ClarificationTemplateId,
  CleanRecord,
  ComputedAnalytics,
  DataMode,
  MonitoringConfig,
  PlatformBreakdown,
  PlatformType,
  RecommendationItem,
  RemovedRecord,
  ScenarioId,
  SentimentLabel,
  TopicItem,
  TrendPoint,
} from '../types/sentiment';

export const ALL_PLATFORMS: PlatformType[] = ['Komentar', 'Mention', 'Berita', 'Forum'];

export interface ScenarioPresetMeta {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  defaultKeyword: string;
  defaultCategory: 'Brand' | 'Hashtag' | 'Tokoh' | 'Isu';
  description: string;
}

export const SCENARIO_PRESETS: Record<ScenarioId, ScenarioPresetMeta> = {
  normal: {
    id: 'normal',
    name: 'Skenario Normal (20% Negatif)',
    shortLabel: 'Normal (20%)',
    defaultKeyword: '#KotaHijau2026',
    defaultCategory: 'Hashtag',
    description:
      '20 data contoh bersih: 11 Positif (55%), 5 Netral (25%), 4 Negatif (20%). Tidak melebihi batas 30%, status terkendali dan pemantauan rutin.',
  },
  batas30: {
    id: 'batas30',
    name: 'Skenario Batas 30% (Tepat Ambang)',
    shortLabel: 'Batas 30%',
    defaultKeyword: 'Layanan Publik Digital',
    defaultCategory: 'Isu',
    description:
      '20 data contoh bersih: 9 Positif (45%), 5 Netral (25%), 6 Negatif (30%). Tepat di angka 30%, tidak melebihi batas (>30%), pemantauan rutin.',
  },
  krisis: {
    id: 'krisis',
    name: 'Skenario Krisis (45% Negatif)',
    shortLabel: 'Krisis (45%)',
    defaultKeyword: 'Kebijakan Tarif Layanan Digital',
    defaultCategory: 'Isu',
    description:
      '20 data contoh bersih: 6 Positif (30%), 5 Netral (25%), 9 Negatif (45%). Melebihi batas 30%, memicu peringatan tim Humas dan klarifikasi.',
  },
};

const TIME_SLOTS = ['09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00'];

// Skenario 1: Normal — 20 data bersih: 11 Positif (55%), 5 Netral (25%), 4 Negatif (20%)
const NORMAL_ITEMS: Omit<CleanRecord, 'location' | 'sourceId'>[] = [
  { id: 'n-1', platform: 'Komentar', author: '@nadia_prasetyo', content: 'Program #KotaHijau2026 terasa nyata dampaknya, taman kota makin rapi dan teduh.', sentiment: 'Positif', topic: 'Ruang Terbuka Hijau', timestamp: '09:12', slotIndex: 0 },
  { id: 'n-2', platform: 'Mention', author: '@komunitas_sepeda', content: 'Jalur sepeda baru di koridor pusat kini tersambung mulus ke halte utama.', sentiment: 'Positif', topic: 'Transportasi Ramah Lingkungan', timestamp: '09:40', slotIndex: 0 },
  { id: 'n-3', platform: 'Berita', author: 'Portal Warta Kota', content: 'Pemkot merilis peta rencana perluasan area resapan air untuk tahap pertama.', sentiment: 'Netral', topic: 'Ruang Terbuka Hijau', timestamp: '10:10', slotIndex: 1 },
  { id: 'n-4', platform: 'Forum', author: 'warga_utara88', content: 'Jadwal pengangkutan sampah terpilah mulai konsisten setiap Selasa pagi.', sentiment: 'Positif', topic: 'Pengelolaan Sampah', timestamp: '10:35', slotIndex: 1 },
  { id: 'n-5', platform: 'Komentar', author: '@bayu.hidayat', content: 'Penanaman pohon peneduh di sekitar sekolah sangat membantu mengurangi panas siang.', sentiment: 'Positif', topic: 'Ruang Terbuka Hijau', timestamp: '11:05', slotIndex: 1 },
  { id: 'n-6', platform: 'Mention', author: '@rani_kusuma', content: 'Apakah pengajuan bank sampah tingkat RW bisa dilakukan lewat aplikasi warga?', sentiment: 'Netral', topic: 'Pengelolaan Sampah', timestamp: '11:48', slotIndex: 2 },
  { id: 'n-7', platform: 'Komentar', author: '@faris_m', content: 'Lampu penerangan taman di blok barat masih redup dan perlu dicek ulang.', sentiment: 'Negatif', topic: 'Fasilitas & Penerangan', timestamp: '12:15', slotIndex: 2 },
  { id: 'n-8', platform: 'Berita', author: 'Harian Metropolis', content: 'Tingkat partisipasi warga dalam program pemilahan sampah organik naik di 12 kelurahan.', sentiment: 'Positif', topic: 'Pengelolaan Sampah', timestamp: '12:50', slotIndex: 2 },
  { id: 'n-9', platform: 'Forum', author: 'pejalan_kaki_id', content: 'Trotoar baru nyaman dilalui, namun beberapa titik parkir liar masih menutup akses.', sentiment: 'Negatif', topic: 'Transportasi Ramah Lingkungan', timestamp: '13:20', slotIndex: 3 },
  { id: 'n-10', platform: 'Mention', author: '@dina_wulandari', content: 'Apresiasi untuk petugas kebersihan kanal yang sigap sejak subuh.', sentiment: 'Positif', topic: 'Pengelolaan Sampah', timestamp: '13:55', slotIndex: 3 },
  { id: 'n-11', platform: 'Komentar', author: '@rizki_setiawan', content: 'Acara festival bebas plastik akhir pekan lalu berlangsung tertib dan informatif.', sentiment: 'Positif', topic: 'Edukasi Publik', timestamp: '14:25', slotIndex: 4 },
  { id: 'n-12', platform: 'Berita', author: 'Kanal Ekonomi Daerah', content: 'Daftar lokasi halte pengumpan listrik yang beroperasi mulai bulan depan telah diumumkan.', sentiment: 'Netral', topic: 'Transportasi Ramah Lingkungan', timestamp: '14:52', slotIndex: 4 },
  { id: 'n-13', platform: 'Forum', author: 'arsitek_muda', content: 'Desain drainase berpori pada proyek #KotaHijau2026 layak jadi percontohan nasional.', sentiment: 'Positif', topic: 'Ruang Terbuka Hijau', timestamp: '15:18', slotIndex: 4 },
  { id: 'n-14', platform: 'Komentar', author: '@sari_amelia', content: 'Air mancur di alun-alun belum menyala lagi sejak pemeliharaan minggu lalu.', sentiment: 'Negatif', topic: 'Fasilitas & Penerangan', timestamp: '15:44', slotIndex: 5 },
  { id: 'n-15', platform: 'Mention', author: '@kelas_ekologi', content: 'Materi panduan kompos rumah tangga tersedia gratis untuk diunduh sekolah.', sentiment: 'Positif', topic: 'Edukasi Publik', timestamp: '16:12', slotIndex: 5 },
  { id: 'n-16', platform: 'Berita', author: 'Suara Warga Digital', content: 'Dinas terkait menjadwalkan diskusi terbuka bersama komunitas lingkungan hari Jumat.', sentiment: 'Netral', topic: 'Edukasi Publik', timestamp: '16:38', slotIndex: 5 },
  { id: 'n-17', platform: 'Komentar', author: '@hendro_wijaya', content: 'Kualitas udara pagi di koridor hijau terasa jauh lebih segar dibanding bulan lalu.', sentiment: 'Positif', topic: 'Ruang Terbuka Hijau', timestamp: '17:04', slotIndex: 6 },
  { id: 'n-18', platform: 'Forum', author: 'warga_selatan', content: 'Petugas pos layanan aduan masih lambat merespons laporan kerusakan bangku taman.', sentiment: 'Negatif', topic: 'Fasilitas & Penerangan', timestamp: '17:29', slotIndex: 6 },
  { id: 'n-19', platform: 'Mention', author: '@taman_baca_jkt', content: 'Kegiatan tukar buku dan bibit tanaman di taman kota ramai diikuti pelajar.', sentiment: 'Positif', topic: 'Edukasi Publik', timestamp: '17:50', slotIndex: 6 },
  { id: 'n-20', platform: 'Forum', author: 'pengamat_tata_kota', content: 'Dokumen evaluasi kuartal pertama #KotaHijau2026 dapat dibaca melalui portal resmi.', sentiment: 'Netral', topic: 'Edukasi Publik', timestamp: '18:10', slotIndex: 6 },
];

// Skenario 2: Batas 30% — 20 data bersih: 9 Positif (45%), 5 Netral (25%), 6 Negatif (30%) -> Tetap Terkendali
const BATAS30_ITEMS: Omit<CleanRecord, 'location' | 'sourceId'>[] = [
  { id: 'b-1', platform: 'Komentar', author: '@putri_ramadhani', content: 'Pendaftaran antrean layanan daring kini lebih singkat tanpa perlu fotokopi berulang.', sentiment: 'Positif', topic: 'Kemudahan Akses Layanan', timestamp: '09:10', slotIndex: 0 },
  { id: 'b-2', platform: 'Mention', author: '@agus_santoso', content: 'Verifikasi berkas di portal selesai dalam satu hari kerja, cukup membantu.', sentiment: 'Positif', topic: 'Kemudahan Akses Layanan', timestamp: '09:42', slotIndex: 0 },
  { id: 'b-3', platform: 'Berita', author: 'Info Layanan Publik', content: 'Pembaruan sistem antrean digital mulai diuji coba serentak di delapan kecamatan.', sentiment: 'Netral', topic: 'Pembaruan Sistem Antrean', timestamp: '10:08', slotIndex: 1 },
  { id: 'b-4', platform: 'Forum', author: 'warga_barat92', content: 'Halaman unggah dokumen sering memuat lambat saat jam sibuk pagi.', sentiment: 'Negatif', topic: 'Kestabilan Aplikasi', timestamp: '10:36', slotIndex: 1 },
  { id: 'b-5', platform: 'Komentar', author: '@maya_indriani', content: 'Petugas loket sangat sabar mendampingi warga lanjut usia mengisi formulir digital.', sentiment: 'Positif', topic: 'Kualitas Pendampingan', timestamp: '11:12', slotIndex: 1 },
  { id: 'b-6', platform: 'Mention', author: '@fajar_nugroho', content: 'Kode OTP masuk agak terlambat hampir lima menit pada operator tertentu.', sentiment: 'Negatif', topic: 'Kestabilan Aplikasi', timestamp: '11:45', slotIndex: 2 },
  { id: 'b-7', platform: 'Berita', author: 'Portal Berita Daerah', content: 'Jam operasional loket bantuan teknis tetap buka hingga pukul 16.00 selama masa transisi.', sentiment: 'Netral', topic: 'Kualitas Pendampingan', timestamp: '12:18', slotIndex: 2 },
  { id: 'b-8', platform: 'Forum', author: 'pengguna_portal', content: 'Fitur lacak status pengajuan memudahkan warga memantau progres tanpa datang ke kantor.', sentiment: 'Positif', topic: 'Kemudahan Akses Layanan', timestamp: '12:55', slotIndex: 2 },
  { id: 'b-9', platform: 'Komentar', author: '@dedi_kurniawan', content: 'Belum ada keterangan jelas mengenai alasan berkas dikembalikan di menu notifikasi.', sentiment: 'Negatif', topic: 'Kejelasan Informasi Status', timestamp: '13:24', slotIndex: 3 },
  { id: 'b-10', platform: 'Mention', author: '@lina_marlina', content: 'Panduan video singkat sangat membantu untuk memahami alur unggah PDF.', sentiment: 'Positif', topic: 'Kualitas Pendampingan', timestamp: '13:58', slotIndex: 3 },
  { id: 'b-11', platform: 'Komentar', author: '@yusuf_hakim', content: 'Aplikasi menutup sesi otomatis terlalu cepat saat mengisi formulir panjang.', sentiment: 'Negatif', topic: 'Kestabilan Aplikasi', timestamp: '14:22', slotIndex: 4 },
  { id: 'b-12', platform: 'Berita', author: 'Warta Administrasi', content: 'Daftar jenis dokumen yang telah terintegrasi dengan basis data kependudukan dirilis resmi.', sentiment: 'Netral', topic: 'Pembaruan Sistem Antrean', timestamp: '14:55', slotIndex: 4 },
  { id: 'b-13', platform: 'Forum', author: 'komunitas_layanan', content: 'Waktu tunggu di ruang pelayanan turun signifikan sejak sistem kuota online aktif.', sentiment: 'Positif', topic: 'Pembaruan Sistem Antrean', timestamp: '15:20', slotIndex: 4 },
  { id: 'b-14', platform: 'Mention', author: '@ratna_dewi', content: 'Apakah bukti daftar daring tetap perlu dicetak sebelum datang ke loket verifikasi?', sentiment: 'Netral', topic: 'Kejelasan Informasi Status', timestamp: '15:49', slotIndex: 5 },
  { id: 'b-15', platform: 'Komentar', author: '@andre_wijaya', content: 'Tampilan halaman riwayat permohonan kini lebih rapi dan mudah dibaca di ponsel.', sentiment: 'Positif', topic: 'Kemudahan Akses Layanan', timestamp: '16:14', slotIndex: 5 },
  { id: 'b-16', platform: 'Forum', author: 'warga_timur04', content: 'Nomor telepon pusat bantuan sulit tersambung pada jam istirahat siang.', sentiment: 'Negatif', topic: 'Kejelasan Informasi Status', timestamp: '16:40', slotIndex: 5 },
  { id: 'b-17', platform: 'Berita', author: 'Media Publik Lokal', content: 'Pengelola sistem menyebut perbaikan kapasitas server dijadwalkan akhir pekan ini.', sentiment: 'Netral', topic: 'Kestabilan Aplikasi', timestamp: '17:02', slotIndex: 6 },
  { id: 'b-18', platform: 'Mention', author: '@siska_pratama', content: 'Notifikasi WhatsApp saat dokumen selesai sangat membantu jadwal kerja saya.', sentiment: 'Positif', topic: 'Kemudahan Akses Layanan', timestamp: '17:28', slotIndex: 6 },
  { id: 'b-19', platform: 'Komentar', author: '@ilham_maulana', content: 'Format batas ukuran unggah foto KTP masih membingungkan bagi pengguna baru.', sentiment: 'Negatif', topic: 'Kejelasan Informasi Status', timestamp: '17:48', slotIndex: 6 },
  { id: 'b-20', platform: 'Forum', author: 'pelayan_prima', content: 'Secara keseluruhan pelayanan tatap muka makin tertib dengan penjadwalan slot.', sentiment: 'Positif', topic: 'Kualitas Pendampingan', timestamp: '18:06', slotIndex: 6 },
];

// Skenario 3: Krisis — 20 data bersih: 6 Positif (30%), 5 Netral (25%), 9 Negatif (45%) -> Peringatan Tim Humas (>30%)
const KRISIS_ITEMS: Omit<CleanRecord, 'location' | 'sourceId'>[] = [
  { id: 'k-1', platform: 'Komentar', author: '@reza_aditya', content: 'Kenaikan biaya admin mendadak tanpa pemberitahuan H-7 membuat pengguna bingung.', sentiment: 'Negatif', topic: 'Kenaikan Tarif Mendadak', timestamp: '09:08', slotIndex: 0 },
  { id: 'k-2', platform: 'Mention', author: '@konsumen_digital', content: 'Aplikasi tidak menampilkan rincian komponen biaya sebelum tombol konfirmasi ditekan.', sentiment: 'Negatif', topic: 'Transparansi Rincian Biaya', timestamp: '09:35', slotIndex: 0 },
  { id: 'k-3', platform: 'Berita', author: 'Bisnis & Teknologi', content: 'Penyesuaian skema tarif layanan digital mulai diberlakukan per tanggal 1 bulan ini.', sentiment: 'Netral', topic: 'Kenaikan Tarif Mendadak', timestamp: '10:05', slotIndex: 1 },
  { id: 'k-4', platform: 'Forum', author: 'umkm_kuliner99', content: 'Potongan tarif baru terasa memberatkan pelaku usaha kecil dengan margin tipis.', sentiment: 'Negatif', topic: 'Dampak bagi Pelaku UMKM', timestamp: '10:42', slotIndex: 1 },
  { id: 'k-5', platform: 'Komentar', author: '@amelia_putri', content: 'Proses transfer antar rekening tetap cepat meski ada penyesuaian jadwal pemeliharaan.', sentiment: 'Positif', topic: 'Kecepatan Layanan Dasar', timestamp: '11:10', slotIndex: 1 },
  { id: 'k-6', platform: 'Mention', author: '@budi_hartono', content: 'Layanan pengaduan hanya membalas template otomatis tanpa solusi pengembalian dana.', sentiment: 'Negatif', topic: 'Respons Layanan Pelanggan', timestamp: '11:46', slotIndex: 2 },
  { id: 'k-7', platform: 'Forum', author: 'forum_fintech', content: 'Banyak pengguna meminta penjelasan resmi mengenai perbedaan paket reguler dan prioritas.', sentiment: 'Negatif', topic: 'Transparansi Rincian Biaya', timestamp: '12:14', slotIndex: 2 },
  { id: 'k-8', platform: 'Berita', author: 'Portal Konsumen Nusantara', content: 'Asosiasi pengguna meminta penyelenggara mempublikasikan tabel tarif lengkap di beranda.', sentiment: 'Netral', topic: 'Transparansi Rincian Biaya', timestamp: '12:48', slotIndex: 2 },
  { id: 'k-9', platform: 'Komentar', author: '@galuh_pratama', content: 'Riwayat tagihan ganda terjadi dua kali pagi ini namun status tiket belum berubah.', sentiment: 'Negatif', topic: 'Gangguan Penagihan Ganda', timestamp: '13:18', slotIndex: 3 },
  { id: 'k-10', platform: 'Mention', author: '@tiara_lesmana', content: 'Fitur pencatatan kasir harian masih sangat membantu usaha kami selama ini.', sentiment: 'Positif', topic: 'Kecepatan Layanan Dasar', timestamp: '13:52', slotIndex: 3 },
  { id: 'k-11', platform: 'Komentar', author: '@irfan_syah', content: 'Sosialisasi kebijakan sangat minim, kami baru tahu tarif naik setelah saldo terpotong.', sentiment: 'Negatif', topic: 'Kenaikan Tarif Mendadak', timestamp: '14:19', slotIndex: 4 },
  { id: 'k-12', platform: 'Berita', author: 'Ekonomi Digital Harian', content: 'Manajemen layanan menjadwalkan konferensi pers penjelasan skema biaya sore ini.', sentiment: 'Netral', topic: 'Kenaikan Tarif Mendadak', timestamp: '14:44', slotIndex: 4 },
  { id: 'k-13', platform: 'Forum', author: 'merchant_bandung', content: 'Apakah UMKM mikro mendapat masa penyesuaian tarif tiga bulan seperti program lama?', sentiment: 'Netral', topic: 'Dampak bagi Pelaku UMKM', timestamp: '15:11', slotIndex: 4 },
  { id: 'k-14', platform: 'Mention', author: '@naufal_rizqi', content: 'Sangat mengecewakan karena email konfirmasi tidak menyertakan rincian potongan admin.', sentiment: 'Negatif', topic: 'Transparansi Rincian Biaya', timestamp: '15:39', slotIndex: 5 },
  { id: 'k-15', platform: 'Komentar', author: '@citra_ayu', content: 'Antarmuka laporan bulanan terbaru rapi dan gampang diekspor untuk pembukuan.', sentiment: 'Positif', topic: 'Kecepatan Layanan Dasar', timestamp: '16:04', slotIndex: 5 },
  { id: 'k-16', platform: 'Forum', author: 'pengguna_lama', content: 'Jika tidak segera diklarifikasi, banyak pelanggan mempertimbangkan pindah ke penyedia lain.', sentiment: 'Negatif', topic: 'Respons Layanan Pelanggan', timestamp: '16:33', slotIndex: 5 },
  { id: 'k-17', platform: 'Berita', author: 'Monitor Industri', content: 'Saluran pengaduan terpusat disiapkan untuk menampung laporan selisih tagihan pengguna.', sentiment: 'Netral', topic: 'Gangguan Penagihan Ganda', timestamp: '16:58', slotIndex: 6 },
  { id: 'k-18', platform: 'Mention', author: '@danny_wijaya', content: 'Petugas cabang tadi cukup ramah membantu pengecekan transaksi yang tertunda.', sentiment: 'Positif', topic: 'Respons Layanan Pelanggan', timestamp: '17:20', slotIndex: 6 },
  { id: 'k-19', platform: 'Komentar', author: '@viona_sari', content: 'Notifikasi keamanan masuk cepat saat ada perangkat baru yang login.', sentiment: 'Positif', topic: 'Kecepatan Layanan Dasar', timestamp: '17:44', slotIndex: 6 },
  { id: 'k-20', platform: 'Forum', author: 'komunitas_seller', content: 'Integrasi pembayaran QR tetap stabil di jam ramai akhir pekan.', sentiment: 'Positif', topic: 'Kecepatan Layanan Dasar', timestamp: '18:05', slotIndex: 6 },
];

const REMOVED_SAMPLE_ITEMS: Record<ScenarioId, RemovedRecord[]> = {
  normal: [
    { id: 'rm-n-1', platform: 'Komentar', author: '@promo_cepat99', content: 'Klik tautan ini untuk klaim hadiah saldo gratis hari ini!!!', reason: 'Spam', timestamp: '09:30' },
    { id: 'rm-n-2', platform: 'Mention', author: '@bot_buzzer_01', content: 'Program bagus sekali mantap 100% #KotaHijau2026 [pola berulang otomatis]', reason: 'Akun Bot', timestamp: '10:44' },
    { id: 'rm-n-3', platform: 'Forum', author: 'akun_ganda_77', content: 'Jalur sepeda baru di koridor pusat kini tersambung mulus ke halte utama.', reason: 'Duplikat', timestamp: '11:20' },
    { id: 'rm-n-4', platform: 'Komentar', author: '@jasa_followers_id', content: 'Butuh ribuan komentar dan like murah? Hubungi kontak profil kami.', reason: 'Spam', timestamp: '13:05' },
    { id: 'rm-n-5', platform: 'Mention', author: '@auto_retweet_94', content: 'Auto-posting tanpa riwayat interaksi manusia terdeteksi pada lonjakan 14:00.', reason: 'Akun Bot', timestamp: '14:15' },
  ],
  batas30: [
    { id: 'rm-b-1', platform: 'Komentar', author: '@joki_antrean_vip', content: 'Terima jasa percepat berkas tanpa antre resmi, DM sekarang!', reason: 'Spam', timestamp: '09:50' },
    { id: 'rm-b-2', platform: 'Mention', author: '@bot_layanan_02', content: 'Salinan identik terdeteksi dikirim 14 kali dari jaringan bot terotomasi.', reason: 'Akun Bot', timestamp: '11:30' },
    { id: 'rm-b-3', platform: 'Forum', author: 'repost_otomatis', content: 'Halaman unggah dokumen sering memuat lambat saat jam sibuk pagi.', reason: 'Duplikat', timestamp: '13:12' },
    { id: 'rm-b-4', platform: 'Komentar', author: '@iklan_pinjol_88', content: 'Solusi dana instan 5 menit cair tanpa syarat klik link bio.', reason: 'Spam', timestamp: '15:05' },
  ],
  krisis: [
    { id: 'rm-k-1', platform: 'Komentar', author: '@spam_pinjaman_07', content: 'Pinjaman dana cepat bunga 0% langsung cair, cek link bio kami!', reason: 'Spam', timestamp: '09:22' },
    { id: 'rm-k-2', platform: 'Mention', author: '@buzzer_wave_19', content: 'Komentar berpola seragam terdeteksi dari 18 akun baru dalam 2 menit.', reason: 'Akun Bot', timestamp: '11:15' },
    { id: 'rm-k-3', platform: 'Forum', author: 'copy_paste_user', content: 'Kenaikan biaya admin mendadak tanpa pemberitahuan H-7 membuat pengguna bingung.', reason: 'Duplikat', timestamp: '12:30' },
    { id: 'rm-k-4', platform: 'Komentar', author: '@bot_amplifikasi_44', content: 'Pola unggahan terjadwal per 3 detik dari klaster akun non-organik.', reason: 'Akun Bot', timestamp: '14:10' },
    { id: 'rm-k-5', platform: 'Mention', author: '@promo_crypto_id', content: 'Raih profit harian otomatis tanpa risiko hanya di situs berikut.', reason: 'Spam', timestamp: '15:52' },
    { id: 'rm-k-6', platform: 'Forum', author: 'salinan_berulang', content: 'Sangat mengecewakan karena email konfirmasi tidak menyertakan rincian potongan admin.', reason: 'Duplikat', timestamp: '16:45' },
  ],
};

function getCycleShiftMinutes(cycleNumber: number): number {
  return (Math.max(1, cycleNumber) - 1) * 15;
}

function shiftClock(baseTime: string, addMinutes: number): string {
  if (addMinutes === 0) return baseTime;
  const [hhStr, mmStr] = baseTime.split(':');
  const totalMins = Number(hhStr) * 60 + Number(mmStr) + addMinutes;
  const hh = Math.floor(totalMins / 60) % 24;
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeMonitoringAnalytics(
  config: MonitoringConfig,
  cycleNumber: number
): ComputedAnalytics {
  const baseRecords =
    config.scenarioId === 'krisis'
      ? KRISIS_ITEMS
      : config.scenarioId === 'batas30'
      ? BATAS30_ITEMS
      : NORMAL_ITEMS;

  const baseRemoved = REMOVED_SAMPLE_ITEMS[config.scenarioId];

  // Rotate timestamp subtly per cycle while keeping each cycle strictly at its own 20-clean-record dataset
  const minuteShift = getCycleShiftMinutes(cycleNumber);
  const scenarioRecords: CleanRecord[] = baseRecords.map((item) => ({
    ...item,
    id: `c${cycleNumber}-${item.id}`,
    sourceId: 'simulation',
    location: 'Tidak tersedia',
    timestamp: shiftClock(item.timestamp, minuteShift),
  }));

  const scenarioRemoved: RemovedRecord[] = baseRemoved.map((item) => ({
    ...item,
    id: `c${cycleNumber}-${item.id}`,
    timestamp: shiftClock(item.timestamp, minuteShift),
  }));

  const selectedPlatforms = new Set(config.platforms);
  const cleanRecords = scenarioRecords.filter((r) => selectedPlatforms.has(r.platform));
  const removedRecords = scenarioRemoved.filter((r) => selectedPlatforms.has(r.platform));

  const spamCount = removedRecords.filter((r) => r.reason === 'Spam').length;
  const duplicateCount = removedRecords.filter((r) => r.reason === 'Duplikat').length;
  const botCount = removedRecords.filter((r) => r.reason === 'Akun Bot').length;
  const removedTotal = removedRecords.length;
  const totalClean = cleanRecords.length;
  const totalRaw = totalClean + removedTotal;

  const positifCount = cleanRecords.filter((r) => r.sentiment === 'Positif').length;
  const netralCount = cleanRecords.filter((r) => r.sentiment === 'Netral').length;
  const negatifCount = cleanRecords.filter((r) => r.sentiment === 'Negatif').length;

  const positifPct = totalClean > 0 ? (positifCount / totalClean) * 100 : 0;
  const netralPct = totalClean > 0 ? (netralCount / totalClean) * 100 : 0;
  const negatifPct = totalClean > 0 ? (negatifCount / totalClean) * 100 : 0;

  // Threshold rule: strictly greater than 30% (> 30%); exactly 30% stays controlled
  const isAlertTriggered = totalClean > 0 && negatifCount * 100 > totalClean * 30;

  const trendSeries: TrendPoint[] = TIME_SLOTS.map((label, idx) => {
    const slotItems = cleanRecords.filter((r) => r.slotIndex === idx);
    return {
      label: shiftClock(label, minuteShift),
      positif: slotItems.filter((r) => r.sentiment === 'Positif').length,
      netral: slotItems.filter((r) => r.sentiment === 'Netral').length,
      negatif: slotItems.filter((r) => r.sentiment === 'Negatif').length,
      totalClean: slotItems.length,
    };
  });

  const topicMap = new Map<string, { total: number; pos: number; net: number; neg: number }>();
  cleanRecords.forEach((item) => {
    const entry = topicMap.get(item.topic) ?? { total: 0, pos: 0, net: 0, neg: 0 };
    entry.total += 1;
    if (item.sentiment === 'Positif') entry.pos += 1;
    else if (item.sentiment === 'Netral') entry.net += 1;
    else entry.neg += 1;
    topicMap.set(item.topic, entry);
  });

  const dominantTopics: TopicItem[] = Array.from(topicMap.entries())
    .map(([topic, counts]) => {
      let dominantSentiment: SentimentLabel = 'Netral';
      if (counts.neg >= counts.pos && counts.neg >= counts.net && counts.neg > 0) {
        dominantSentiment = 'Negatif';
      } else if (counts.pos >= counts.net && counts.pos > counts.neg) {
        dominantSentiment = 'Positif';
      }
      return {
        topic,
        count: counts.total,
        dominantSentiment,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const platformBreakdowns: PlatformBreakdown[] = config.platforms.map((platform) => {
    const items = cleanRecords.filter((r) => r.platform === platform);
    return {
      platform,
      positif: items.filter((r) => r.sentiment === 'Positif').length,
      netral: items.filter((r) => r.sentiment === 'Netral').length,
      negatif: items.filter((r) => r.sentiment === 'Negatif').length,
      total: items.length,
    };
  });

  const topTopic = dominantTopics[0]?.topic ?? config.keyword;

  const recommendations: RecommendationItem[] = isAlertTriggered
    ? [
        {
          id: 'rec-crisis-1',
          priority: 'Tinggi',
          title: 'Aktifkan Rilis Klarifikasi Resmi Tim Humas',
          description: `Sentimen negatif mencapai ${negatifPct.toFixed(
            1
          )}% (${negatifCount} dari ${totalClean} data bersih), melampaui batas 30%. Segera publikasikan penjelasan faktual atas isu "${topTopic}" melalui kanal resmi.`,
          unit: 'Tim Humas & Komunikasi Publik',
        },
        {
          id: 'rec-crisis-2',
          priority: 'Tinggi',
          title: 'Koordinasikan Tanya-Jawab Layanan Pelanggan',
          description:
            'Selaraskan jawaban tim layanan pelanggan dan admin media sosial agar informasi rincian biaya dan solusi tagihan konsisten di seluruh sumber data.',
          unit: 'Layanan Pelanggan & Media Sosial',
        },
        {
          id: 'rec-crisis-3',
          priority: 'Sedang',
          title: 'Pantau Penurunan Sentimen Negatif pada Siklus Berikutnya',
          description:
            'Setelah klarifikasi dipublikasikan, lanjutkan siklus pemantauan berikutnya untuk memastikan proporsi keluhan kembali turun di bawah 30%.',
          unit: 'Tim Monitoring & Analisis',
        },
      ]
    : [
        {
          id: 'rec-norm-1',
          priority: 'Rutin',
          title: 'Lanjutkan Pemantauan Rutin Berkala',
          description: `Sentimen negatif sebesar ${negatifPct.toFixed(
            1
          )}% (${negatifCount} dari ${totalClean} data bersih) tidak melebihi batas 30%. Kondisi opini publik terkendali; pertahankan jadwal pemantauan rutin.`,
          unit: 'Tim Monitoring & Analisis',
        },
        {
          id: 'rec-norm-2',
          priority: 'Sedang',
          title: `Perkuat Komunikasi Seputar Topik "${topTopic}"`,
          description:
            'Pertahankan keterbukaan informasi dan publikasikan pembaruan berkala agar sentimen positif dan netral tetap dominan di seluruh sumber data.',
          unit: 'Tim Humas & Konten Digital',
        },
        {
          id: 'rec-norm-3',
          priority: 'Rutin',
          title: 'Tindak Lanjuti Masukan Teknis Terverifikasi',
          description:
            'Teruskan catatan minor dari komentar dan forum warga kepada unit teknis terkait sebelum berpotensi berkembang menjadi keluhan lebih luas.',
          unit: 'Unit Operasional Terkait',
        },
      ];

  return {
    totalRaw,
    removedTotal,
    spamCount,
    duplicateCount,
    botCount,
    totalClean,
    positifCount,
    netralCount,
    negatifCount,
    positifPct,
    netralPct,
    negatifPct,
    isAlertTriggered,
    cleanRecords,
    removedRecords,
    trendSeries,
    dominantTopics,
    platformBreakdowns,
    recommendations,
  };
}

export function buildClarificationTemplate(
  templateId: ClarificationTemplateId,
  keyword: string,
  analytics: ComputedAnalytics,
  mode: DataMode = 'simulation'
): { title: string; body: string; channels: string[] } {
  const topIssue = analytics.dominantTopics[0]?.topic ?? keyword;
  const negText = `${analytics.negatifPct.toFixed(1)}% (${analytics.negatifCount} dari ${analytics.totalClean} data bersih)`;
  const sourceLabel = mode === 'realtime' ? 'data publik nyata' : 'data simulasi contoh';
  const summaryHeaderLabel = mode === 'realtime' ? 'Hasil Pemantauan Data Publik Nyata' : 'Data Simulasi Contoh';

  if (templateId === 'respon_sosmed') {
    return {
      title: `Pernyataan Resmi Media Sosial — Klarifikasi Isu ${keyword}`,
      channels: ['Komentar & Mention Media Sosial', 'Situs Resmi Organisasi'],
      body: `Halo Sobat Publik,\n\nTerima kasih atas perhatian, masukan, dan pertanyaan yang masuk terkait "${keyword}", khususnya mengenai ${topIssue}.\n\nBerdasarkan pemantauan percakapan publik saat ini (tercatat ${negText} sentimen negatif pada ${sourceLabel}), kami ingin meluruskan beberapa hal penting:\n1. Seluruh informasi resmi mengenai kebijakan dan rincian layanan dapat diakses secara transparan melalui kanal informasi terverifikasi kami.\n2. Tim layanan kami tengah menindaklanjuti setiap laporan kendala teknis maupun informasi yang disampaikan publik.\n3. Pembaruan tindak lanjut akan kami sampaikan secara berkala agar publik memperoleh kepastian informasi.\n\nApabila Anda memerlukan bantuan langsung terkait kendala spesifik, silakan hubungi kanal layanan resmi kami.\n\nHormat kami,\nTim Humas & Komunikasi Publik`,
    };
  }

  if (templateId === 'tanya_jawab') {
    return {
      title: `Lembar Tanya-Jawab (FAQ) Internal Humas — ${keyword}`,
      channels: ['Pusat Bantuan Pelanggan', 'Tim Admin Media Sosial', 'Siaran Pers'],
      body: `PANDUAN TANYA-JAWAB TIM HUMAS TERKAIT "${keyword.toUpperCase()}"\n\nRingkasan Kondisi Pemantauan (${summaryHeaderLabel}):\nProporsi sentimen negatif tercatat sebesar ${negText}, dengan topik utama meliputi ${topIssue}.\n\nT1: Mengapa topik "${topIssue}" banyak diperbincangkan saat ini?\nJ1: Kami menerima masukan terkait kejelasan informasi serta dinamika isu di lapangan, dan saat ini sedang menyiapkan penjelasan terbuka bagi publik.\n\nT2: Langkah perbaikan apa yang sedang dijalankan?\nJ2: Unit operasional dan layanan publik telah mengaktifkan jalur verifikasi prioritas untuk menindaklanjuti masukan masyarakat secara tuntas.\n\nT3: Di mana masyarakat dapat memantau pembaruan resmi?\nJ3: Seluruh pembaruan jadwal, rincian ketentuan, dan saluran pengaduan terpusat dipublikasikan melalui situs resmi serta kanal komunikasi terverifikasi.`,
    };
  }

  return {
    title: `Siaran Pers Resmi: Klarifikasi dan Langkah Tindak Lanjut Terkait ${keyword}`,
    channels: ['Media Massa & Portal Berita', 'Situs Resmi Organisasi', 'Media Sosial Resmi'],
    body: `SIARAN PERS\nUntuk Diterbitkan Segera\n\nKlarifikasi Resmi Terkait Dinamika Percakapan Publik Mengenai "${keyword}"\n\nMenanggapi perhatian dan masukan masyarakat di berbagai kanal digital mengenai "${keyword}"—khususnya seputar ${topIssue}—bersama ini kami menyampaikan penjelasan resmi sebagai bentuk komitmen terhadap keterbukaan informasi.\n\nBerdasarkan evaluasi pemantauan opini publik (${summaryHeaderLabel} menunjukkan ${negText} bersentimen negatif dari total ${analytics.totalClean} data bersih yang dianalisis), tim kami telah mengidentifikasi poin-poin utama yang memerlukan penjelasan lebih rinci kepada masyarakat:\n\n1. Penjelasan Fakta dan Ketentuan: Menyampaikan rincian informasi resmi secara terbuka dan mudah diakses.\n2. Percepatan Penanganan Laporan: Mengaktifkan tim layanan terpadu untuk menindaklanjuti laporan masyarakat secara terukur.\n3. Pemantauan Berkelanjutan: Melanjutkan evaluasi persepsi publik pada siklus pemantauan berikutnya.\n\nKami mengapresiasi setiap masukan konstruktif yang disampaikan oleh masyarakat serta media sebagai bahan evaluasi peningkatan layanan.\n\nKontak Media:\nTim Hubungan Masyarakat & Komunikasi Publik`,
  };
}

