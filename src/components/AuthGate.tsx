import { useState } from 'react';
import {
  ShieldCheck,
  LogIn,
  ClipboardList,
  HeartHandshake,
  PackageCheck,
  Mail,
  KeyRound,
  UserPlus,
} from 'lucide-react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ROLE_LABELS, UserRole } from '../types/uks';

const HERO_IMG = '/src/assets/images/school_uks_hero_1797845303881.jpg';
const EMBLEM_IMG = '/src/assets/images/al_ikhlas_emblem_1797845305850.jpg';
const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0404990868/authentication/providers';

export function AuthGate() {
  const [authTab, setAuthTab] = useState<'google' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showConsoleGuide, setShowConsoleGuide] = useState(false);
  const [heroBroken, setHeroBroken] = useState(false);
  const [emblemBroken, setEmblemBroken] = useState(false);

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user')) return 'Jendela login ditutup sebelum proses selesai.';
    if (msg.includes('operation-not-allowed')) {
      setShowConsoleGuide(true);
      return 'Metode login Email & Kata Sandi belum diaktifkan di Firebase Console.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
      return 'Email atau kata sandi tidak sesuai.';
    }
    if (msg.includes('email-already-in-use')) return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.';
    if (msg.includes('weak-password')) return 'Kata sandi minimal 6 karakter.';
    if (msg.includes('invalid-email')) return 'Format alamat email tidak valid.';
    if (msg.includes('too-many-requests')) return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat.';
    return 'Tidak dapat menyelesaikan autentikasi. Silakan coba kembali.';
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMsg('');
    setShowConsoleGuide(false);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setShowConsoleGuide(false);
    setLoading(true);
    try {
      if (emailMode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await sendEmailVerification(cred.user);
        setInfoMsg('Akun berhasil dibuat. Email verifikasi telah dikirim ke kotak masuk Anda.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Masukkan alamat email terlebih dahulu untuk menerima tautan atur ulang kata sandi.');
      return;
    }
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Tautan atur ulang kata sandi telah dikirim ke email Anda (jika terdaftar).');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F0E6] text-[#30343B] flex flex-col lg:flex-row">
      {/* Left Institutional Brand Showcase */}
      <div className="relative lg:w-[54%] bg-[#243B64] text-white flex flex-col justify-between overflow-hidden min-h-[340px] lg:min-h-screen">
        {!heroBroken && (
          <img
            src={HERO_IMG}
            alt="Ruang Unit Kesehatan Sekolah SD Islam Al Ikhlas"
            referrerPolicy="no-referrer"
            onError={() => setHeroBroken(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1B2D4E] via-[#243B64]/80 to-[#243B64]/65" />

        <div className="relative z-10 p-8 sm:p-12 lg:p-14 flex flex-col justify-between flex-1">
          <div className="flex items-center gap-3.5">
            {!emblemBroken ? (
              <img
                src={EMBLEM_IMG}
                alt="Lambang UKS SD Islam Al Ikhlas"
                referrerPolicy="no-referrer"
                onError={() => setEmblemBroken(true)}
                className="w-12 h-12 rounded-xl bg-white p-1 object-contain border border-[#C6A66B]/60"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#C6A66B] text-[#1B2D4E] flex items-center justify-center font-display font-bold">
                AI
              </div>
            )}
            <div>
              <p className="font-display font-semibold text-base tracking-wide text-white leading-tight">
                UKS Digital
              </p>
              <p className="text-xs text-[#E5D5B5]">SD Islam Al Ikhlas</p>
            </div>
          </div>

          <div className="my-10 lg:my-0 max-w-xl">
            <p className="text-xs font-medium tracking-wider text-[#C6A66B] mb-3">
              Sistem Informasi Unit Kesehatan Sekolah
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight text-balance">
              Pelayanan Kesehatan Sekolah yang Tertib, Aman, dan Terdokumentasi
            </h1>
            <p className="text-sm sm:text-base text-[#DDE3EE] mt-4 leading-relaxed max-w-lg">
              Platform terintegrasi bagi Admin, Petugas UKS, Guru/Wali Kelas, Kepala Sekolah,
              serta Orang Tua/Wali untuk mencatat kunjungan, memantau tumbuh kembang siswa,
              mengelola perlengkapan P3K, dan menyusun laporan sekolah.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-9 pt-8 border-t border-white/15">
              <div>
                <ClipboardList className="w-5 h-5 text-[#C6A66B] mb-2" />
                <p className="text-sm font-medium text-white">Pencatatan Kunjungan</p>
                <p className="text-xs text-[#CDD6E5] mt-0.5 leading-relaxed">
                  Riwayat pelayanan dan tindakan tercatat rapi.
                </p>
              </div>
              <div>
                <HeartHandshake className="w-5 h-5 text-[#C6A66B] mb-2" />
                <p className="text-sm font-medium text-white">Koordinasi Wali</p>
                <p className="text-xs text-[#CDD6E5] mt-0.5 leading-relaxed">
                  Notifikasi singkat dan tindak lanjut transparan.
                </p>
              </div>
              <div>
                <PackageCheck className="w-5 h-5 text-[#C6A66B] mb-2" />
                <p className="text-sm font-medium text-white">Inventaris P3K</p>
                <p className="text-xs text-[#CDD6E5] mt-0.5 leading-relaxed">
                  Pengingat stok minimum dan tanggal kedaluwarsa.
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#BCC6D8]">
            SD Islam Al Ikhlas · Zona Waktu Layanan WIB (Asia/Jakarta)
          </p>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:w-[46%] flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md bg-white border border-[#E2E4E8] rounded-2xl p-7 sm:p-9">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold text-[#243B64]">
              Masuk ke Portal UKS
            </h2>
            <p className="text-sm text-[#646A74] mt-1 leading-relaxed">
              Pilih metode masuk sesuai akun peran yang telah didaftarkan Admin sekolah.
            </p>
          </div>

          {/* Auth Method Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F3F5] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthTab('google');
                setError('');
                setInfoMsg('');
                setShowConsoleGuide(false);
              }}
              className={`min-h-[38px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                authTab === 'google' ? 'bg-white text-[#243B64] shadow-sm' : 'text-[#646A74] hover:text-[#243B64]'
              }`}
            >
              Akun Google
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('email');
                setError('');
                setInfoMsg('');
              }}
              className={`min-h-[38px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                authTab === 'email' ? 'bg-white text-[#243B64] shadow-sm' : 'text-[#646A74] hover:text-[#243B64]'
              }`}
            >
              Email & Kata Sandi
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-lg bg-[#FDF0EE] border border-[#EFC7C3] text-xs text-[#9E2118] leading-relaxed">
              <p>{error}</p>
              {showConsoleGuide && (
                <div className="mt-2 pt-2 border-t border-[#EFC7C3] space-y-1 text-[#7F1A13]">
                  <p className="font-semibold">Langkah mengaktifkan di Firebase Console:</p>
                  <p>1. Buka Authentication → Sign-in method → Email/Password.</p>
                  <p>2. Aktifkan toggle Enable lalu klik Save.</p>
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block underline font-medium mt-1"
                  >
                    Buka Pengaturan Autentikasi Firebase
                  </a>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3.5 rounded-lg bg-[#EDF1F7] border border-[#CDD6E5] text-xs text-[#243B64] leading-relaxed">
              {infoMsg}
            </div>
          )}

          {authTab === 'google' ? (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 px-5 py-3 bg-[#243B64] text-white text-sm font-medium rounded-xl hover:bg-[#1B2D4E] transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Menghubungkan akun...' : 'Masuk dengan Akun Google'}
            </button>
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div className="flex items-center justify-between text-xs pb-1">
                <span className="font-medium text-[#243B64]">
                  {emailMode === 'login' ? 'Masuk dengan Akun Terdaftar' : 'Daftar Akun Baru'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode(emailMode === 'login' ? 'register' : 'login');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="text-[#9E7E42] font-medium hover:underline cursor-pointer"
                >
                  {emailMode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
                </button>
              </div>

              {emailMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#30343B] mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Siti Rahmawati"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-[#D4D8DF] rounded-lg focus:border-[#243B64] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#30343B] mb-1">Alamat Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@sdislamalikhlas.sch.id"
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm border border-[#D4D8DF] rounded-lg focus:border-[#243B64] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#30343B] mb-1">Kata Sandi</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm border border-[#D4D8DF] rounded-lg focus:border-[#243B64] focus:outline-none"
                  />
                </div>
              </div>

              {emailMode === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs text-[#646A74] hover:text-[#243B64] hover:underline cursor-pointer"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 px-5 py-2.5 bg-[#243B64] text-white text-sm font-medium rounded-xl hover:bg-[#1B2D4E] transition-colors cursor-pointer disabled:opacity-60"
              >
                {emailMode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {loading ? 'Memproses...' : emailMode === 'login' ? 'Masuk' : 'Buat Akun'}
              </button>
            </form>
          )}

          {/* Role Directory Guide */}
          <div className="mt-6 pt-5 border-t border-[#E2E4E8] space-y-2.5">
            <p className="text-[11px] font-semibold text-[#243B64]">Peran Akses yang Tersedia:</p>
            <div className="grid grid-cols-1 gap-1.5 text-[11px] text-[#646A74]">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                <div key={roleKey} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#30343B]">{ROLE_LABELS[roleKey]}</span>
                  <span className="text-[#8E95A0] text-right">
                    {roleKey === 'admin'
                      ? 'amihndyn@gmail.com'
                      : roleKey === 'orang_tua'
                        ? 'Daftar langsung tanpa undangan'
                        : 'Ditetapkan Admin / Undangan Email'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E2E4E8] space-y-2.5">
            <div className="flex items-start gap-2 text-[11px] text-[#646A74] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#C6A66B] shrink-0 mt-0.5" />
              <span>
                Data kesehatan siswa dilindungi RBAC dan audit log. Aplikasi ini adalah sistem
                administrasi sekolah, bukan alat diagnosis medis atau resep obat.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
