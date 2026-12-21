import { useState } from 'react';
import { Plus, Database, ShieldCheck, Save, Trash2, UserPlus, ExternalLink, KeyRound } from 'lucide-react';
import {
  AppUser,
  AuditLog,
  ROLE_LABELS,
  RoleInvite,
  SchoolClass,
  SystemSettings,
  UserRole,
  formatIndonesianDate,
} from '../types/uks';
import { adminCreateAuthAccount } from '../lib/firebase';
import {
  deleteDocumentById,
  saveDocument,
  saveSystemSettings,
  updateDocumentFields,
} from '../lib/firestoreService';
import {
  Field,
  Modal,
  PageHeader,
  StatusBadge,
  btnGoldClass,
  btnPrimaryClass,
  btnSecondaryClass,
  inputClassName,
} from '../components/ui/Primitives';
import { useToast } from '../components/ToastContext';

export function SettingsPage({
  user,
  settings,
  users,
  roleInvites,
  classes,
  auditLogs,
  onReload,
  onSeedDemo,
  seeding,
}: {
  user: AppUser;
  settings: SystemSettings;
  users: AppUser[];
  roleInvites: RoleInvite[];
  classes: SchoolClass[];
  auditLogs: AuditLog[];
  onReload: () => Promise<void>;
  onSeedDemo: () => void;
  seeding: boolean;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'umum' | 'pengguna' | 'kelas' | 'audit'>('umum');
  const [saving, setSaving] = useState(false);
  const [classModal, setClassModal] = useState(false);
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    displayName: '',
    role: 'petugas_uks' as UserRole,
    notes: '',
  });
  const [directUserModal, setDirectUserModal] = useState(false);
  const [directUserForm, setDirectUserForm] = useState({
    displayName: '',
    email: '',
    password: '',
    role: 'petugas_uks' as UserRole,
  });
  const [directUserError, setDirectUserError] = useState('');

  const [cfg, setCfg] = useState({
    schoolName: settings.schoolName,
    address: settings.address || '',
    phone: settings.phone || '',
    principalName: settings.principalName || '',
    uksCoordinatorName: settings.uksCoordinatorName || '',
    academicYear: settings.academicYear,
    operatingHours: settings.operatingHours,
    defaultMinStock: String(settings.defaultMinStock ?? 10),
    emergencyContactsText: (settings.emergencyContacts || []).join('\n'),
    complaintCategoriesText: (settings.complaintCategories || []).join('\n'),
    actionTypesText: (settings.actionTypes || []).join('\n'),
    activityCategoriesText: (settings.activityCategories || []).join('\n'),
    screeningCategoriesText: (settings.screeningCategories || []).join('\n'),
  });

  const [classForm, setClassForm] = useState({
    name: '',
    grade: '1',
    academicYear: settings.academicYear,
    homeroomTeacherName: '',
    homeroomTeacherEmail: '',
  });

  const splitLines = (text: string) =>
    text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSystemSettings(
        {
          schoolName: cfg.schoolName.trim(),
          address: cfg.address.trim(),
          phone: cfg.phone.trim(),
          principalName: cfg.principalName.trim(),
          uksCoordinatorName: cfg.uksCoordinatorName.trim(),
          academicYear: cfg.academicYear.trim(),
          operatingHours: cfg.operatingHours.trim(),
          defaultMinStock: Math.max(0, Number(cfg.defaultMinStock) || 10),
          emergencyContacts: splitLines(cfg.emergencyContactsText),
          complaintCategories: splitLines(cfg.complaintCategoriesText),
          actionTypes: splitLines(cfg.actionTypesText),
          activityCategories: splitLines(cfg.activityCategoriesText),
          screeningCategories: splitLines(cfg.screeningCategoriesText),
        },
        user
      );
      showToast('Pengaturan Disimpan', 'Konfigurasi sistem UKS telah diperbarui.');
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Pengaturan', 'Periksa hak akses Admin Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUserRole = async (target: AppUser, nextRole: UserRole) => {
    try {
      await updateDocumentFields('users', target.id, { role: nextRole }, user, `Mengubah peran ${target.email} → ${nextRole}`);
      showToast('Peran Diperbarui', `${target.displayName} sekarang ${ROLE_LABELS[nextRole]}.`);
      await onReload();
    } catch {
      showToast('Gagal Mengubah Peran', 'Periksa hak akses Admin.', 'error');
    }
  };

  const handleToggleUserStatus = async (target: AppUser) => {
    const next = target.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await updateDocumentFields('users', target.id, { status: next }, user, `Mengubah status akun ${target.email} → ${next}`);
      showToast('Status Akun Diperbarui', `${target.displayName}: ${next}`);
      await onReload();
    } catch {
      showToast('Gagal Mengubah Status', 'Periksa hak akses Admin.', 'error');
    }
  };

  const handleSaveInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.email.trim() || !inviteForm.displayName.trim()) return;
    setSaving(true);
    try {
      await saveDocument(
        'role_invites',
        {
          email: inviteForm.email.trim().toLowerCase(),
          displayName: inviteForm.displayName.trim(),
          role: inviteForm.role,
          status: 'aktif',
          notes: inviteForm.notes.trim(),
        },
        user,
        undefined,
        `Pra-daftar akun peran ${inviteForm.role} untuk ${inviteForm.email}`
      );
      showToast('Undangan Peran Tersimpan', `${inviteForm.email} akan otomatis menjadi ${ROLE_LABELS[inviteForm.role]} saat login.`);
      setInviteModal(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Undangan', 'Periksa email dan hak akses Admin.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedRoleTemplates = async () => {
    setSaving(true);
    const templates: { id: string; email: string; displayName: string; role: UserRole; notes: string }[] = [
      { id: 'invite_petugas_uks', email: 'petugas.uks@sdislamalikhlas.sch.id', displayName: 'Siti Rahmawati, S.Keb', role: 'petugas_uks', notes: 'Akun Petugas UKS (ganti email sesuai akun Google/Email aktif)' },
      { id: 'invite_guru', email: 'guru.wali@sdislamalikhlas.sch.id', displayName: 'Ustadzah Dewi Lestari, S.Pd', role: 'guru', notes: 'Akun Guru / Wali Kelas' },
      { id: 'invite_kepala_sekolah', email: 'kepala.sekolah@sdislamalikhlas.sch.id', displayName: 'H. Ahmad Fauzi, S.Pd.I', role: 'kepala_sekolah', notes: 'Akun Kepala Sekolah' },
      { id: 'invite_orang_tua', email: 'orangtua.wali@sdislamalikhlas.sch.id', displayName: 'Bpk. Hendra Ibrahim', role: 'orang_tua', notes: 'Akun Orang Tua / Wali' },
    ];
    try {
      for (const tpl of templates) {
        await saveDocument(
          'role_invites',
          {
            email: tpl.email,
            displayName: tpl.displayName,
            role: tpl.role,
            status: 'aktif',
            notes: tpl.notes,
          },
          user,
          tpl.id,
          `Membuat template undangan peran ${tpl.role}`
        );
      }
      showToast('Template 5 Role Siap', 'Silakan ganti alamat email contoh dengan email aktif masing-masing pengguna.');
      await onReload();
    } catch {
      showToast('Gagal Membuat Template', 'Periksa koneksi Firestore Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDirectAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectUserError('');
    const cleanEmail = directUserForm.email.trim().toLowerCase();
    const cleanName = directUserForm.displayName.trim();
    if (!cleanName || !cleanEmail || directUserForm.password.length < 6) {
      setDirectUserError('Lengkapi nama, email aktif, dan kata sandi minimal 6 karakter.');
      return;
    }
    setSaving(true);
    try {
      const created = await adminCreateAuthAccount({
        email: cleanEmail,
        password: directUserForm.password,
        displayName: cleanName,
      });
      await saveDocument(
        'users',
        {
          uid: created.uid,
          email: created.email,
          displayName: cleanName,
          role: directUserForm.role,
          status: 'aktif',
        },
        user,
        created.uid,
        `Membuat akun langsung ${created.email} sebagai ${directUserForm.role}`
      );
      setDirectUserForm({ displayName: '', email: '', password: '', role: 'petugas_uks' });
      setDirectUserModal(false);
      showToast(
        'Akun Berhasil Dibuat',
        `${cleanEmail} (${ROLE_LABELS[directUserForm.role]}) telah dibuat dan email verifikasi dikirim.`
      );
      await onReload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('email-already-in-use')) {
        setDirectUserError('Email ini sudah terdaftar di Firebase Auth.');
      } else if (msg.includes('invalid-email')) {
        setDirectUserError('Format email tidak valid.');
      } else if (msg.includes('weak-password')) {
        setDirectUserError('Kata sandi minimal 6 karakter.');
      } else if (msg.includes('operation-not-allowed')) {
        setDirectUserError('Metode Email/Password belum aktif di Firebase Console.');
      } else if (msg.includes('too-many-requests')) {
        setDirectUserError('Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.');
      } else {
        setDirectUserError('Gagal membuat akun. Periksa koneksi dan coba kembali.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInvite = async (inv: RoleInvite) => {
    try {
      await deleteDocumentById('role_invites', inv.id, user, `Menghapus undangan peran ${inv.email}`);
      showToast('Undangan Dihapus', inv.email, 'info');
      await onReload();
    } catch {
      showToast('Gagal Menghapus', 'Periksa hak akses Admin.', 'error');
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.name.trim() || !classForm.homeroomTeacherName.trim()) return;
    setSaving(true);
    try {
      await saveDocument(
        'classes',
        {
          name: classForm.name.trim(),
          grade: Math.min(6, Math.max(1, Number(classForm.grade) || 1)),
          academicYear: classForm.academicYear.trim(),
          homeroomTeacherName: classForm.homeroomTeacherName.trim(),
          homeroomTeacherEmail: classForm.homeroomTeacherEmail.trim(),
        },
        user,
        undefined,
        `Menambah kelas ${classForm.name}`
      );
      showToast('Kelas Ditambahkan', `Kelas ${classForm.name} berhasil disimpan.`);
      setClassModal(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Kelas', 'Periksa isian formulir.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Sistem & Manajemen Pengguna"
        description="Kelola identitas sekolah, jam layanan, kontak darurat, kategori layanan, akun & peran pengguna, serta log audit aktivitas."
        actions={
          <button type="button" onClick={onSeedDemo} disabled={seeding} className={btnGoldClass}>
            <Database className="w-4 h-4" />
            {seeding ? 'Memuat...' : 'Muat Data Contoh'}
          </button>
        }
      />

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E4E8] rounded-xl">
        {([
          ['umum', 'Identitas & Kategori'],
          ['pengguna', 'Pengguna & Hak Akses'],
          ['kelas', 'Kelas & Wali Kelas'],
          ['audit', 'Audit Log'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === key ? 'bg-[#243B64] text-white' : 'text-[#646A74] hover:text-[#243B64]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'umum' && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-[#E2E4E8] rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Sekolah" required>
              <input className={inputClassName} value={cfg.schoolName} onChange={(e) => setCfg({ ...cfg, schoolName: e.target.value })} required />
            </Field>
            <Field label="Tahun Ajaran" required>
              <input className={inputClassName} value={cfg.academicYear} onChange={(e) => setCfg({ ...cfg, academicYear: e.target.value })} required />
            </Field>
            <Field label="Nama Kepala Sekolah">
              <input className={inputClassName} value={cfg.principalName} onChange={(e) => setCfg({ ...cfg, principalName: e.target.value })} />
            </Field>
            <Field label="Koordinator / Petugas UKS">
              <input className={inputClassName} value={cfg.uksCoordinatorName} onChange={(e) => setCfg({ ...cfg, uksCoordinatorName: e.target.value })} />
            </Field>
            <Field label="Jam Operasional UKS" required>
              <input className={inputClassName} value={cfg.operatingHours} onChange={(e) => setCfg({ ...cfg, operatingHours: e.target.value })} required />
            </Field>
            <Field label="Ambang Stok Minimum Default">
              <input type="number" className={inputClassName} value={cfg.defaultMinStock} onChange={(e) => setCfg({ ...cfg, defaultMinStock: e.target.value })} />
            </Field>
          </div>
          <Field label="Alamat Sekolah">
            <input className={inputClassName} value={cfg.address} onChange={(e) => setCfg({ ...cfg, address: e.target.value })} />
          </Field>
          <Field label="Daftar Kontak Darurat (satu per baris)">
            <textarea rows={3} className={inputClassName} value={cfg.emergencyContactsText} onChange={(e) => setCfg({ ...cfg, emergencyContactsText: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Kategori Keluhan (satu per baris)">
              <textarea rows={5} className={inputClassName} value={cfg.complaintCategoriesText} onChange={(e) => setCfg({ ...cfg, complaintCategoriesText: e.target.value })} />
            </Field>
            <Field label="Jenis Tindakan UKS (satu per baris)">
              <textarea rows={5} className={inputClassName} value={cfg.actionTypesText} onChange={(e) => setCfg({ ...cfg, actionTypesText: e.target.value })} />
            </Field>
            <Field label="Kategori Program & Kegiatan (satu per baris)">
              <textarea rows={5} className={inputClassName} value={cfg.activityCategoriesText} onChange={(e) => setCfg({ ...cfg, activityCategoriesText: e.target.value })} />
            </Field>
            <Field label="Kategori Pemeriksaan Berkala (satu per baris)">
              <textarea rows={5} className={inputClassName} value={cfg.screeningCategoriesText} onChange={(e) => setCfg({ ...cfg, screeningCategoriesText: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end pt-3 border-t border-[#E2E4E8]">
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      )}

      {tab === 'pengguna' && (
        <div className="space-y-6">
          {/* Role Invites Card */}
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E4E8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#243B64]">Pra-Pendaftaran Akun per Peran (Role)</h3>
                <p className="text-xs text-[#646A74] mt-0.5 leading-relaxed">
                  Daftarkan email untuk tiap peran. Saat pengguna masuk dengan email terverifikasi (Google atau Email/Sandi), peran akan otomatis diterapkan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDirectUserError('');
                    setDirectUserForm({ displayName: '', email: '', password: '', role: 'petugas_uks' });
                    setDirectUserModal(true);
                  }}
                  disabled={saving}
                  className={btnGoldClass}
                >
                  <KeyRound className="w-4 h-4" />
                  Buat Akun Langsung
                </button>
                <button type="button" onClick={handleSeedRoleTemplates} disabled={saving} className={btnSecondaryClass}>
                  Buat Template 5 Role
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInviteForm({ email: '', displayName: '', role: 'petugas_uks', notes: '' });
                    setInviteModal(true);
                  }}
                  className={btnPrimaryClass}
                >
                  <UserPlus className="w-4 h-4" />
                  Tambah Undangan
                </button>
              </div>
            </div>

            <div className="px-5 py-3 bg-[#FAF5EB] border-b border-[#E5D3AD] text-xs text-[#30343B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>
                Email/Password sudah aktif? Klik <strong>Buat Akun Langsung</strong> untuk membuat akun beserta kata sandi dan perannya langsung dari sini. Pengguna wajib klik tautan verifikasi di emailnya saat pertama kali masuk.
              </span>
              <a
                href="https://console.firebase.google.com/project/gen-lang-client-0404990868/authentication/users"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#243B64] hover:underline whitespace-nowrap"
              >
                Firebase Users <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Nama & Email</th>
                    <th className="px-4 py-3">Peran Otomatis</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  <tr className="bg-[#FAF9F6]">
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#243B64]">Admin Utama (Default)</p>
                      <p className="text-xs text-[#646A74]">amihndyn@gmail.com</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#243B64]">Admin Sistem</td>
                    <td className="px-4 py-3"><StatusBadge status="aktif" /></td>
                    <td className="px-5 py-3 text-right text-xs text-[#8E95A0]">Bawaan</td>
                  </tr>
                  {roleInvites.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-6 text-center text-xs text-[#646A74]">
                        Belum ada pra-pendaftaran peran lain. Klik <strong>Buat Template 5 Role</strong> atau <strong>Tambah Akun Role</strong>.
                      </td>
                    </tr>
                  ) : (
                    roleInvites.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#243B64]">{inv.displayName}</p>
                          <p className="text-xs text-[#646A74]">{inv.email}</p>
                          {inv.notes && <p className="text-[11px] text-[#8E95A0]">{inv.notes}</p>}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#243B64]">{ROLE_LABELS[inv.role]}</td>
                        <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteInvite(inv)}
                            className="p-2 rounded-lg text-[#9E2118] hover:bg-[#FDF0EE] cursor-pointer"
                            title="Hapus undangan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Registered Users Table */}
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E4E8] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6A66B]" />
              <p className="text-xs text-[#646A74]">
                Daftar akun yang sudah pernah login. Pengguna baru tanpa undangan otomatis terdaftar sebagai <strong>Orang Tua / Wali</strong> hingga diubah Admin.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Nama & Email</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Kontrol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#243B64]">{u.displayName}</p>
                        <p className="text-xs text-[#646A74]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleUpdateUserRole(u, e.target.value as UserRole)}
                          className="text-xs border border-[#D4D8DF] rounded-lg px-2.5 py-1.5 bg-white"
                        >
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                      <td className="px-5 py-3 text-right">
                        {u.uid !== user.uid && (
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u)}
                            className="text-xs font-medium text-[#243B64] hover:underline cursor-pointer"
                          >
                            {u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'kelas' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setClassForm({ name: '', grade: '1', academicYear: settings.academicYear, homeroomTeacherName: '', homeroomTeacherEmail: '' });
                setClassModal(true);
              }}
              className={btnPrimaryClass}
            >
              <Plus className="w-4 h-4" />
              Tambah Kelas
            </button>
          </div>
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Nama Kelas</th>
                    <th className="px-4 py-3">Tingkat</th>
                    <th className="px-4 py-3">Wali Kelas</th>
                    <th className="px-4 py-3">Tahun Ajaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  {classes.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3 font-medium text-[#243B64]">{c.name}</td>
                      <td className="px-4 py-3 tabular-nums">Kelas {c.grade}</td>
                      <td className="px-4 py-3 text-[#30343B]">{c.homeroomTeacherName}</td>
                      <td className="px-4 py-3 tabular-nums text-[#646A74]">{c.academicYear}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                <tr>
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E8]">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#646A74]">Belum ada riwayat audit tercatat.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-5 py-3 text-xs tabular-nums text-[#646A74] whitespace-nowrap">{formatIndonesianDate(log.createdAt)}</td>
                      <td className="px-4 py-3 text-xs text-[#243B64]">{log.actorEmail} ({log.actorRole})</td>
                      <td className="px-4 py-3 text-xs font-medium text-[#30343B]">{log.action}</td>
                      <td className="px-4 py-3 text-xs text-[#646A74]">{log.entityType}</td>
                      <td className="px-4 py-3 text-xs text-[#30343B]">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={classModal} onClose={() => setClassModal(false)} title="Tambah Data Kelas" maxWidth="max-w-md">
        <form onSubmit={handleAddClass} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nama Kelas" required>
              <input className={inputClassName} value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} placeholder="Contoh: 1B" required />
            </Field>
            <Field label="Tingkat (1–6)" required>
              <input type="number" min="1" max="6" className={inputClassName} value={classForm.grade} onChange={(e) => setClassForm({ ...classForm, grade: e.target.value })} required />
            </Field>
          </div>
          <Field label="Nama Wali Kelas" required>
            <input className={inputClassName} value={classForm.homeroomTeacherName} onChange={(e) => setClassForm({ ...classForm, homeroomTeacherName: e.target.value })} required />
          </Field>
          <Field label="Tahun Ajaran" required>
            <input className={inputClassName} value={classForm.academicYear} onChange={(e) => setClassForm({ ...classForm, academicYear: e.target.value })} required />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setClassModal(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Kelas</button>
          </div>
        </form>
      </Modal>

      <Modal open={inviteModal} onClose={() => setInviteModal(false)} title="Pra-Daftarkan Akun Peran" maxWidth="max-w-md">
        <form onSubmit={handleSaveInvite} className="space-y-4">
          <Field label="Nama Lengkap" required>
            <input className={inputClassName} value={inviteForm.displayName} onChange={(e) => setInviteForm({ ...inviteForm, displayName: e.target.value })} placeholder="Contoh: Siti Rahmawati" required />
          </Field>
          <Field label="Alamat Email Aktif" required>
            <input type="email" className={inputClassName} value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} placeholder="nama@gmail.com" required />
          </Field>
          <Field label="Peran (Role)" required>
            <select className={inputClassName} value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as UserRole })}>
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </Field>
          <Field label="Catatan (Opsional)">
            <input className={inputClassName} value={inviteForm.notes} onChange={(e) => setInviteForm({ ...inviteForm, notes: e.target.value })} placeholder="Mis. Petugas UKS Shift Pagi" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteModal(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Undangan</button>
          </div>
        </form>
      </Modal>
      <Modal
        open={directUserModal}
        onClose={() => {
          setDirectUserModal(false);
          setDirectUserError('');
          setDirectUserForm({ displayName: '', email: '', password: '', role: 'petugas_uks' });
        }}
        title="Buat Akun Login Langsung"
        subtitle="Akun dibuat langsung di Firebase Authentication tanpa keluar dari sesi Admin Anda."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateDirectAccount} className="space-y-4">
          {directUserError && (
            <div className="p-3 rounded-lg bg-[#FDF0EE] border border-[#EFC7C3] text-xs text-[#9E2118]">
              {directUserError}
            </div>
          )}
          <Field label="Nama Lengkap" required>
            <input
              className={inputClassName}
              value={directUserForm.displayName}
              onChange={(e) => setDirectUserForm({ ...directUserForm, displayName: e.target.value })}
              placeholder="Contoh: Siti Rahmawati"
              required
            />
          </Field>
          <Field label="Alamat Email Aktif" required>
            <input
              type="email"
              className={inputClassName}
              value={directUserForm.email}
              onChange={(e) => setDirectUserForm({ ...directUserForm, email: e.target.value })}
              placeholder="nama@gmail.com"
              required
            />
          </Field>
          <Field label="Kata Sandi Awal (min. 6 karakter)" required>
            <input
              type="password"
              minLength={6}
              className={inputClassName}
              value={directUserForm.password}
              onChange={(e) => setDirectUserForm({ ...directUserForm, password: e.target.value })}
              placeholder="Kata sandi tidak disimpan di database"
              required
            />
          </Field>
          <Field label="Peran (Role)" required>
            <select
              className={inputClassName}
              value={directUserForm.role}
              onChange={(e) => setDirectUserForm({ ...directUserForm, role: e.target.value as UserRole })}
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </Field>
          <p className="text-[11px] text-[#646A74] leading-relaxed">
            Gunakan alamat email aktif agar pemilik akun dapat membuka tautan verifikasi sebelum login pertama kali.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setDirectUserModal(false);
                setDirectUserError('');
                setDirectUserForm({ displayName: '', email: '', password: '', role: 'petugas_uks' });
              }}
              className={btnSecondaryClass}
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Membuat Akun...' : 'Buat Akun'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
