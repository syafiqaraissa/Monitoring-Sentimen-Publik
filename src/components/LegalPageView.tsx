import React from 'react';
import { ArrowLeft, FileText, Mail, ShieldCheck } from 'lucide-react';

export type LegalPageType = 'terms' | 'privacy';

interface LegalPageViewProps {
  page: LegalPageType;
  onBack: () => void;
  onSwitchPage: (next: LegalPageType) => void;
}

export const LegalPageView: React.FC<LegalPageViewProps> = ({
  page,
  onBack,
  onSwitchPage,
}) => {
  const isTerms = page === 'terms';

  return (
    <section
      aria-label={isTerms ? 'Ketentuan Penggunaan' : 'Kebijakan Privasi'}
      className="animate-screen-enter mx-auto max-w-[1000px]"
    >
      <div className="liquid-glass-shell rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 text-white space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-5">
          <button
            type="button"
            onClick={onBack}
            className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[#38BDF8]" />
            <span>Kembali</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchPage('terms')}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                isTerms
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              Ketentuan Penggunaan
            </button>
            <button
              type="button"
              onClick={() => onSwitchPage('privacy')}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                !isTerms
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              Kebijakan Privasi
            </button>
          </div>
        </div>

        <header className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#38BDF8]">
            {isTerms ? (
              <FileText className="h-4 w-4" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>Monitoring Sentimen Publik</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white">
            {isTerms ? 'Ketentuan Penggunaan' : 'Kebijakan Privasi'}
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Pembaruan terakhir: November 2026
          </p>
        </header>

        {isTerms ? (
          <div className="space-y-5 text-sm sm:text-base leading-relaxed text-[#CBD5E1]">
            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                1. Ruang Lingkup Layanan
              </h2>
              <p>
                Aplikasi Monitoring Sentimen Publik menyediakan sarana pemantauan, penyaringan
                gangguan data, klasifikasi sentimen, dan persiapan draf klarifikasi tim Humas
                berdasarkan data publik dari sumber resmi yang aktif serta mode simulasi pengujian.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                2. Penggunaan yang Diperbolehkan &amp; Batas API
              </h2>
              <p>
                Pengguna wajib memanfaatkan layanan secara wajar untuk analisis opini publik,
                riset komunikasi, dan evaluasi layanan masyarakat tanpa menyalahgunakan kuota
                permintaan API pihak ketiga atau melakukan pengumpulan data secara otomatis di
                luar batas akses resmi yang diberikan.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                3. Klasifikasi Otomatis &amp; Verifikasi Manual
              </h2>
              <p>
                Hasil klasifikasi sentimen (Positif, Netral, Negatif) dan rekomendasi tindak lanjut
                disediakan sebagai dukungan keputusan awal. Tim Humas bertanggung jawab melakukan
                verifikasi konteks melalui tautan sumber asli sebelum mempublikasikan klarifikasi
                resmi.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                4. Kontak Layanan
              </h2>
              <p>
                Pertanyaan mengenai ketentuan penggunaan atau pelaporan kendala teknis dapat
                dikirimkan melalui alamat email resmi{' '}
                <a
                  href="mailto:pantaupublik@gmail.com"
                  className="inline-flex items-center gap-1.5 font-medium text-[#38BDF8] hover:text-[#7DD3FC] underline underline-offset-4"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>pantaupublik@gmail.com</span>
                </a>
                .
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-5 text-sm sm:text-base leading-relaxed text-[#CBD5E1]">
            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                1. Informasi yang Diproses
              </h2>
              <p>
                Pada mode Data Nyata, aplikasi hanya memproses kata kunci pencarian yang Anda
                masukkan untuk mengambil komentar dan unggahan publik secara langsung melalui API
                resmi yang aktif di sisi server. Aplikasi tidak meminta pendaftaran akun pribadi
                atau menyimpan kata sandi pengguna.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                2. Keamanan Kredensial &amp; Pemrosesan Server
              </h2>
              <p>
                Seluruh kunci API dan token integrasi dikelola secara aman melalui variabel
                lingkungan di sisi server dan tidak pernah diekspos ke kode browser maupun
                antarmuka pengguna. Teks publik yang dianalisis diproses hanya untuk menghasilkan
                ringkasan statistik dan klasifikasi sentimen pada sesi aktif.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                3. Retensi Sesi &amp; Tautan Sumber Eksternal
              </h2>
              <p>
                Data hasil pemantauan disimpan sementara di memori sesi browser Anda selama halaman
                terbuka dan akan bersih saat sesi dimulai ulang atau halaman dimuat ulang. Setiap
                tautan sumber asli mengarahkan ke platform publik eksternal yang tunduk pada
                kebijakan privasi penyedia layanan masing-masing.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-5 space-y-2">
              <h2 className="font-heading text-base sm:text-lg font-semibold text-white">
                4. Hubungi Kami
              </h2>
              <p>
                Untuk pertanyaan terkait kebijakan privasi atau pengelolaan data, silakan hubungi{' '}
                <a
                  href="mailto:pantaupublik@gmail.com"
                  className="inline-flex items-center gap-1.5 font-medium text-[#38BDF8] hover:text-[#7DD3FC] underline underline-offset-4"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>pantaupublik@gmail.com</span>
                </a>
                .
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
