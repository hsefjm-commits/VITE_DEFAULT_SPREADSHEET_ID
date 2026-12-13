import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  HardHat,
  Lock,
  Shield,
  ShieldCheck,
  User,
  UserCog,
} from 'lucide-react';
import { getRoleLabel, UserRole } from '../types/hse';

export const DEFAULT_SPREADSHEET_NAME = 'HSE K3 — Sistem Manajemen APD (SMK3)';
export const DEFAULT_DRIVE_FOLDER_NAME = 'HSE K3 — Arsip Dokumen APD';

const HERO_IMAGE_URL = '/src/assets/images/login_hse_industrial_1797051230865.jpg';

interface LoginPortalProps {
  onLoginCredentials: (
    role: UserRole,
    username: string,
    password: string
  ) => Promise<string | null>;
}

const ROLE_OPTIONS: Array<{
  id: UserRole;
  title: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'SAFETY_OFFICER',
    title: 'Safety Officer',
    placeholder: 'Masukkan username Safety Officer',
    icon: Shield,
  },
  {
    id: 'PIC_APD',
    title: 'PIC APD',
    placeholder: 'Masukkan username PIC APD',
    icon: HardHat,
  },
  {
    id: 'ADMIN_IT_K3',
    title: 'Admin K3',
    placeholder: 'Masukkan username Admin K3',
    icon: UserCog,
  },
];

export const LoginPortal: React.FC<LoginPortalProps> = ({
  onLoginCredentials,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('SAFETY_OFFICER');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const selectedMeta =
    ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);
    if (!username.trim() || !password) {
      setErrorText('Masukkan username dan password Anda.');
      return;
    }
    setIsSubmitting(true);
    try {
      const err = await onLoginCredentials(selectedRole, username.trim(), password);
      if (err) {
        setErrorText(err);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      {/* Top Bar */}
      <header className="flex h-16 items-center justify-between gap-6 border-b border-slate-200 bg-white px-6 lg:px-10">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <ShieldCheck className="h-5 w-5 text-[#087E8B]" />
          <span className="font-display text-sm font-bold tracking-tight text-[#0B1F30]">
            HSE K3 Manajemen APD
          </span>
        </div>
      </header>

      {/* Split Enterprise Login Workspace */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 py-10 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
          {/* Left Architectural HSE Panel with Editorial Visual & Measured Scrim */}
          <section className="relative flex flex-col justify-between overflow-hidden bg-[#0B1F30] p-8 text-slate-100 lg:col-span-5 lg:p-9">
            {!heroImgError && (
              <img
                src={HERO_IMAGE_URL}
                alt="Ruang inspeksi dan penyimpanan APD standar industri internasional"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071522] via-[#0B1F30]/85 to-[#0B1F30]/75"
            />

            <div className="relative z-10">
              <div className="text-xs font-medium tracking-wide text-[#FBBF24]">
                SMK3 PP No. 50/2012 (166 Kriteria) · ISO 45001:2018
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold leading-snug text-white">
                Sistem Manajemen APD & Kesiapan Audit SMK3
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                Pengendalian terpadu penerimaan Riksama, distribusi berbasis matriks HIRADC,
                penarikan APD rusak, serta pembuktian objektif standar internasional.
              </p>

              <div className="mt-8 space-y-4 border-t border-white/15 pt-6 text-xs">
                <div>
                  <div className="font-semibold text-white">
                    01. Verifikasi Riksama & Karantina (Kriteria 6.1.6)
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    Pemeriksaan kesesuaian spesifikasi teknis standar SNI/ANSI/EN sebelum APD
                    dinyatakan laik distribusi.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-white">
                    02. Kendali HIRADC & Kuota Tahunan (Kriteria 6.1.7)
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    Validasi otomatis kelayakan APD berdasarkan potensi bahaya Kode OK dan rekam
                    jejak penerima per NIK.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-white">
                    03. Penarikan & Jejak Audit 166 Kriteria (Kriteria 6.1.8)
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    Dokumentasi pemusnahan APD kedaluwarsa, Cut-Off bulanan 1–31, dan laporan audit
                    resmi siap periksa.
                  </p>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-8 border-t border-white/15 pt-4 text-[11px] leading-relaxed text-slate-300">
              Akses akun dan hak peran dikelola oleh Admin K3. Hubungi Admin K3 apabila membutuhkan
              akun baru atau pemulihan kata sandi.
            </div>
          </section>

          {/* Right Panel: Clean Role Selection & Credentials Form */}
          <section className="flex flex-col justify-center bg-white p-8 lg:col-span-7 lg:p-10">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Masuk ke Aplikasi HSE K3
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pilih peran akses Anda lalu masukkan username dan password yang diatur oleh Admin K3.
              </p>
            </div>

            {/* 3 Role Selector Cards: Safety Officer, PIC APD, Admin K3 */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedRole === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setSelectedRole(option.id);
                      setErrorText(null);
                    }}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-[#087E8B] bg-[#087E8B]/5 ring-1 ring-[#087E8B]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <Icon
                          className={`h-5 w-5 ${
                            isSelected ? 'text-[#087E8B]' : 'text-slate-500'
                          }`}
                        />
                        <span
                          className={`h-4 w-4 rounded-full border-2 ${
                            isSelected
                              ? 'border-[#087E8B] bg-[#087E8B]'
                              : 'border-slate-300'
                          }`}
                        />
                      </div>
                      <div className="mt-3 text-sm font-semibold text-slate-900 whitespace-nowrap">
                        {option.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Username & Password Form */}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorText && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorText}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Username
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorText) setErrorText(null);
                    }}
                    placeholder={selectedMeta.placeholder}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorText) setErrorText(null);
                    }}
                    placeholder="Masukkan password"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#087E8B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60"
              >
                <span>
                  {isSubmitting
                    ? 'Memverifikasi...'
                    : `Masuk sebagai ${getRoleLabel(selectedRole)}`}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};
