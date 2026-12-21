import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  Plus,
  Upload,
  Eye,
  Edit3,
  Trash2,
  ShieldAlert,
  Lock,
} from 'lucide-react';
import {
  AppUser,
  SchoolClass,
  Student,
  StudentHealthProfile,
  SystemSettings,
  UksVisit,
  UserRole,
  formatIndonesianDate,
} from '../types/uks';
import {
  deleteDocumentById,
  getStudentHealthProfile,
  saveDocument,
  saveStudentHealthProfile,
} from '../lib/firestoreService';
import {
  ConfirmModal,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  StatusBadge,
  btnDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  inputClassName,
} from '../components/ui/Primitives';
import { useToast } from '../components/ToastContext';

export function StudentsPage({
  user,
  activeRole,
  students,
  classes,
  visits,
  settings,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  students: Student[];
  classes: SchoolClass[];
  visits: UksVisit[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [healthProfile, setHealthProfile] = useState<StudentHealthProfile | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [editingHealth, setEditingHealth] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canManageStudents = activeRole === 'admin';
  const canViewHealthProfile = activeRole === 'admin' || activeRole === 'petugas_uks';

  const [form, setForm] = useState({
    nis: '',
    fullName: '',
    gender: 'L' as 'L' | 'P',
    birthPlace: '',
    birthDate: '',
    classId: '',
    academicYear: settings.academicYear,
    parentName: '',
    parentPhone: '',
    parentUid: '',
    emergencyContact: '',
    address: '',
  });

  const [healthForm, setHealthForm] = useState({
    allergies: '',
    knownConditions: '',
    currentMedications: '',
    emergencyNotes: '',
    assistanceNeeds: '',
    parentalConsentSigned: false,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === 'ALL' || s.classId === classFilter || s.className === classFilter;
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [students, search, classFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      nis: '',
      fullName: '',
      gender: 'L',
      birthPlace: '',
      birthDate: '',
      classId: classes[0]?.id || '',
      academicYear: settings.academicYear,
      parentName: '',
      parentPhone: '',
      parentUid: '',
      emergencyContact: '',
      address: '',
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      nis: s.nis,
      fullName: s.fullName,
      gender: s.gender,
      birthPlace: s.birthPlace || '',
      birthDate: s.birthDate || '',
      classId: s.classId,
      academicYear: s.academicYear,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
      parentUid: s.parentUid || '',
      emergencyContact: s.emergencyContact || '',
      address: s.address || '',
    });
    setFormOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === form.classId);
    if (!form.nis.trim() || !form.fullName.trim() || !cls) {
      showToast('Lengkapi Data Wajib', 'Pastikan NIS, nama lengkap, dan kelas sudah terisi.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        'students',
        {
          ...form,
          nis: form.nis.trim(),
          fullName: form.fullName.trim(),
          className: cls.name,
          homeroomTeacherName: cls.homeroomTeacherName,
        },
        user,
        editing?.id,
        editing ? `Memperbarui data siswa ${form.fullName}` : `Menambah siswa baru ${form.fullName}`
      );
      showToast(editing ? 'Data Siswa Diperbarui' : 'Siswa Berhasil Ditambahkan', form.fullName);
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa hak akses atau kelengkapan formulir.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteDocumentById('students', deleteTarget.id, user, `Menghapus data siswa ${deleteTarget.fullName}`);
      showToast('Data Siswa Dihapus', deleteTarget.fullName, 'info');
      setDeleteTarget(null);
      await onReload();
    } catch {
      showToast('Gagal Menghapus', 'Pastikan Anda memiliki akses Admin.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (s: Student) => {
    setDetailStudent(s);
    setEditingHealth(false);
    setHealthProfile(null);
    if (canViewHealthProfile) {
      setHealthLoading(true);
      try {
        const hp = await getStudentHealthProfile(s.id);
        setHealthProfile(hp);
        setHealthForm({
          allergies: hp?.allergies || '',
          knownConditions: hp?.knownConditions || '',
          currentMedications: hp?.currentMedications || '',
          emergencyNotes: hp?.emergencyNotes || '',
          assistanceNeeds: hp?.assistanceNeeds || '',
          parentalConsentSigned: Boolean(hp?.parentalConsentSigned),
        });
      } catch {
        showToast('Profil Kesehatan Dibatasi', 'Tidak dapat memuat profil kesehatan siswa.', 'warning');
      } finally {
        setHealthLoading(false);
      }
    }
  };

  const handleSaveHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailStudent) return;
    setSaving(true);
    try {
      await saveStudentHealthProfile(
        {
          studentId: detailStudent.id,
          ...healthForm,
        },
        user
      );
      showToast('Profil Kesehatan Tersimpan', `Catatan dasar ${detailStudent.fullName} diperbarui.`);
      setEditingHealth(false);
      const hp = await getStudentHealthProfile(detailStudent.id);
      setHealthProfile(hp);
    } catch {
      showToast('Gagal Menyimpan Profil', 'Periksa hak akses petugas UKS atau Admin.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      let imported = 0;
      for (const r of rows.slice(0, 50)) {
        const nis = String(r.NIS ?? r.nis ?? '').trim();
        const fullName = String(r['Nama Lengkap'] ?? r.fullName ?? r.nama ?? '').trim();
        const className = String(r.Kelas ?? r.className ?? r.kelas ?? '').trim();
        const parentName = String(r['Nama Orang Tua'] ?? r.parentName ?? 'Wali Siswa').trim();
        const parentPhone = String(r['No HP'] ?? r.parentPhone ?? '-').trim();
        const genderRaw = String(r['Jenis Kelamin'] ?? r.gender ?? 'L').trim().toUpperCase();
        const gender: 'L' | 'P' = genderRaw.startsWith('P') ? 'P' : 'L';
        if (!nis || !fullName) continue;
        const matchedClass = classes.find((c) => c.name.toLowerCase() === className.toLowerCase()) || classes[0];
        if (!matchedClass) continue;
        await saveDocument(
          'students',
          {
            nis,
            fullName,
            gender,
            classId: matchedClass.id,
            className: matchedClass.name,
            homeroomTeacherName: matchedClass.homeroomTeacherName,
            academicYear: settings.academicYear,
            parentName,
            parentPhone,
          },
          user,
          undefined,
          `Impor siswa ${fullName} (${nis})`
        );
        imported++;
      }
      showToast('Impor Selesai', `${imported} data siswa berhasil ditambahkan dari file.`);
      await onReload();
    } catch {
      showToast('Gagal Impor File', 'Gunakan kolom NIS, Nama Lengkap, Kelas, Jenis Kelamin, Nama Orang Tua, No HP.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const studentVisits = detailStudent
    ? visits.filter((v) => v.studentId === detailStudent.id)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Induk Siswa"
        description="Daftar siswa SD Islam Al Ikhlas. Informasi kesehatan pribadi disimpan terpisah dan hanya dapat diakses oleh pihak berwenang."
        actions={
          canManageStudents && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={btnSecondaryClass}
              >
                <Upload className="w-4 h-4" />
                Impor Excel/CSV
              </button>
              <button type="button" onClick={openAdd} className={btnPrimaryClass}>
                <Plus className="w-4 h-4" />
                Tambah Siswa
              </button>
            </>
          )
        }
      />

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-[#E2E4E8] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa atau NIS..."
            className={`${inputClassName} pl-9`}
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className={`${inputClassName} sm:w-48`}
        >
          <option value="ALL">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Students Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Siswa"
          description={
            search || classFilter !== 'ALL'
              ? 'Tidak ditemukan siswa yang sesuai dengan pencarian atau filter kelas.'
              : 'Tambahkan data siswa atau impor file CSV/Excel melalui tombol di atas.'
          }
          action={
            canManageStudents && !search && classFilter === 'ALL' ? (
              <button type="button" onClick={openAdd} className={btnPrimaryClass}>
                Tambah Siswa Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                <tr>
                  <th className="px-5 py-3">NIS</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">L/P</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3">Orang Tua / Wali</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E8]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="px-5 py-3.5 tabular-nums text-[#646A74] whitespace-nowrap">{s.nis}</td>
                    <td className="px-4 py-3.5 font-medium text-[#243B64] whitespace-nowrap">{s.fullName}</td>
                    <td className="px-4 py-3.5 text-[#30343B]">{s.gender}</td>
                    <td className="px-4 py-3.5 text-[#30343B] whitespace-nowrap">{s.className}</td>
                    <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">{s.homeroomTeacherName || '-'}</td>
                    <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">
                      {s.parentName} · <span className="tabular-nums">{s.parentPhone}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(s)}
                          className="p-2 rounded-lg text-[#243B64] hover:bg-[#EDF1F7] cursor-pointer"
                          title="Detail siswa"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManageStudents && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="p-2 rounded-lg text-[#3D5A80] hover:bg-[#EEF3F8] cursor-pointer"
                              title="Edit siswa"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              className="p-2 rounded-lg text-[#9E2118] hover:bg-[#FDF0EE] cursor-pointer"
                              title="Hapus siswa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-[#E2E4E8] text-xs text-[#646A74]">
            Menampilkan <strong className="text-[#243B64] tabular-nums">{filtered.length}</strong> dari {students.length} siswa. Informasi kesehatan pribadi disembunyikan pada daftar ini.
          </div>
        </div>
      )}

      {/* Add/Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Data Siswa' : 'Tambah Data Siswa Baru'}
        subtitle="Pastikan data identitas dan kontak darurat sesuai administrasi sekolah."
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="NIS" required>
              <input className={inputClassName} value={form.nis} onChange={(e) => setForm({ ...form, nis: e.target.value })} required />
            </Field>
            <Field label="Jenis Kelamin" required>
              <select className={inputClassName} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}>
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </Field>
          </div>
          <Field label="Nama Lengkap Siswa" required>
            <input className={inputClassName} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Kelas" required>
              <select className={inputClassName} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
                <option value="">Pilih Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.homeroomTeacherName}</option>
                ))}
              </select>
            </Field>
            <Field label="Tempat Lahir">
              <input className={inputClassName} value={form.birthPlace} onChange={(e) => setForm({ ...form, birthPlace: e.target.value })} />
            </Field>
            <Field label="Tanggal Lahir">
              <input type="date" className={inputClassName} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Orang Tua / Wali" required>
              <input className={inputClassName} value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} required />
            </Field>
            <Field label="Nomor WhatsApp Orang Tua" required>
              <input className={inputClassName} value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} required placeholder="0812-xxxx-xxxx" />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kontak Darurat Cadangan">
              <input className={inputClassName} value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} />
            </Field>
            <Field label="UID Akun Orang Tua (Opsional)" hint="Untuk menautkan siswa ke Portal Orang Tua">
              <input className={inputClassName} value={form.parentUid} onChange={(e) => setForm({ ...form, parentUid: e.target.value })} />
            </Field>
          </div>
          <Field label="Alamat">
            <textarea rows={2} className={inputClassName} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E4E8]">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Menyimpan...' : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Detail & Protected Health Profile Modal */}
      <Modal
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title={detailStudent?.fullName || 'Detail Siswa'}
        subtitle={detailStudent ? `NIS ${detailStudent.nis} · Kelas ${detailStudent.className} · TA ${detailStudent.academicYear}` : ''}
        maxWidth="max-w-3xl"
      >
        {detailStudent && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border border-[#E2E4E8] rounded-xl p-4 bg-[#FAF8F4]">
              <div>
                <p className="text-xs text-[#646A74]">Wali Kelas</p>
                <p className="font-medium text-[#243B64]">{detailStudent.homeroomTeacherName || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-[#646A74]">Orang Tua / Wali</p>
                <p className="font-medium text-[#243B64]">{detailStudent.parentName} · {detailStudent.parentPhone}</p>
              </div>
              <div>
                <p className="text-xs text-[#646A74]">Kontak Darurat</p>
                <p className="font-medium text-[#30343B]">{detailStudent.emergencyContact || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-[#646A74]">Tempat / Tanggal Lahir</p>
                <p className="font-medium text-[#30343B]">
                  {detailStudent.birthPlace || '-'} {detailStudent.birthDate ? `· ${formatIndonesianDate(detailStudent.birthDate)}` : ''}
                </p>
              </div>
            </div>

            {/* Protected Health Profile */}
            <div className="border border-[#E2E4E8] rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-[#EDF1F7] border-b border-[#D5DCE8] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#243B64]" />
                  <h3 className="text-sm font-semibold text-[#243B64]">Profil Kesehatan Dasar (Akses Terbatas)</h3>
                </div>
                {canViewHealthProfile && !editingHealth && (
                  <button type="button" onClick={() => setEditingHealth(true)} className="text-xs font-medium text-[#243B64] hover:underline cursor-pointer">
                    Edit Catatan
                  </button>
                )}
              </div>

              {!canViewHealthProfile ? (
                <div className="p-4 text-xs text-[#646A74] flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#9E7E42] shrink-0 mt-0.5" />
                  <span>
                    Informasi kesehatan pribadi hanya dapat diakses oleh Admin dan Petugas UKS yang berwenang.
                  </span>
                </div>
              ) : healthLoading ? (
                <div className="p-4 text-xs text-[#646A74]">Memuat catatan kesehatan dasar...</div>
              ) : editingHealth ? (
                <form onSubmit={handleSaveHealth} className="p-4 space-y-3">
                  <Field label="Riwayat Alergi yang Relevan">
                    <textarea rows={2} className={inputClassName} value={healthForm.allergies} onChange={(e) => setHealthForm({ ...healthForm, allergies: e.target.value })} />
                  </Field>
                  <Field label="Kondisi Kesehatan yang Perlu Diketahui Petugas">
                    <textarea rows={2} className={inputClassName} value={healthForm.knownConditions} onChange={(e) => setHealthForm({ ...healthForm, knownConditions: e.target.value })} />
                  </Field>
                  <Field label="Informasi Obat yang Sedang Digunakan">
                    <textarea rows={2} className={inputClassName} value={healthForm.currentMedications} onChange={(e) => setHealthForm({ ...healthForm, currentMedications: e.target.value })} />
                  </Field>
                  <Field label="Catatan Khusus Penanganan Darurat">
                    <textarea rows={2} className={inputClassName} value={healthForm.emergencyNotes} onChange={(e) => setHealthForm({ ...healthForm, emergencyNotes: e.target.value })} />
                  </Field>
                  <Field label="Kebutuhan Pendampingan Kesehatan">
                    <input className={inputClassName} value={healthForm.assistanceNeeds} onChange={(e) => setHealthForm({ ...healthForm, assistanceNeeds: e.target.value })} />
                  </Field>
                  <label className="flex items-center gap-2 text-xs text-[#30343B] pt-1">
                    <input
                      type="checkbox"
                      checked={healthForm.parentalConsentSigned}
                      onChange={(e) => setHealthForm({ ...healthForm, parentalConsentSigned: e.target.checked })}
                      className="w-4 h-4 accent-[#243B64]"
                    />
                    Persetujuan orang tua/wali untuk pencatatan data kesehatan dasar telah diterima.
                  </label>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={() => setEditingHealth(false)} className={btnSecondaryClass}>Batal</button>
                    <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Profil</button>
                  </div>
                </form>
              ) : (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-[#646A74]">Alergi</p>
                    <p className="text-[#30343B] mt-0.5">{healthProfile?.allergies || 'Belum ada catatan'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#646A74]">Kondisi Khusus</p>
                    <p className="text-[#30343B] mt-0.5">{healthProfile?.knownConditions || 'Belum ada catatan'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#646A74]">Obat yang Sedang Digunakan</p>
                    <p className="text-[#30343B] mt-0.5">{healthProfile?.currentMedications || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#646A74]">Catatan Darurat</p>
                    <p className="text-[#30343B] mt-0.5">{healthProfile?.emergencyNotes || '-'}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Visit History */}
            {canViewHealthProfile && (
              <div>
                <h3 className="text-sm font-semibold text-[#243B64] mb-3">
                  Riwayat Kunjungan UKS ({studentVisits.length})
                </h3>
                {studentVisits.length === 0 ? (
                  <p className="text-xs text-[#646A74] py-4 border border-[#E2E4E8] rounded-xl text-center">
                    Belum ada riwayat kunjungan UKS untuk siswa ini.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E4E8] border border-[#E2E4E8] rounded-xl overflow-hidden">
                    {studentVisits.map((v) => (
                      <div key={v.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-[#243B64]">{v.complaintCategory}</p>
                          <p className="text-[#646A74]">{formatIndonesianDate(v.visitDate)} · {v.checkInTime} · Petugas: {v.staffName}</p>
                        </div>
                        <StatusBadge status={v.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Siswa?"
        message={`Apakah Anda yakin ingin menghapus data ${deleteTarget?.fullName}? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
