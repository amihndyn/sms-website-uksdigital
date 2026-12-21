import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  Lock,
  Bell,
  Edit3,
  Trash2,
} from 'lucide-react';
import {
  AppUser,
  EMERGENCY_WARNING_SIGNS,
  Student,
  SystemSettings,
  UksVisit,
  UserRole,
  VISIT_STATUSES,
  VisitStatus,
  formatIndonesianDate,
  getJakartaDateString,
  getJakartaTimeString,
} from '../types/uks';
import {
  createNotification,
  deleteDocumentById,
  saveDocument,
  updateDocumentFields,
} from '../lib/firestoreService';
import {
  ConfirmModal,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
  inputClassName,
} from '../components/ui/Primitives';
import { useToast } from '../components/ToastContext';

export function VisitsPage({
  user,
  activeRole,
  students,
  visits,
  settings,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  students: Student[];
  visits: UksVisit[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UksVisit | null>(null);
  const [correctionVisit, setCorrectionVisit] = useState<UksVisit | null>(null);
  const [correctionNote, setCorrectionNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<UksVisit | null>(null);
  const [saving, setSaving] = useState(false);
  const [notifyParent, setNotifyParent] = useState(true);

  const canWrite = activeRole === 'admin' || activeRole === 'petugas_uks';
  const canDelete = activeRole === 'admin';
  const canSeeIdentity = activeRole === 'admin' || activeRole === 'petugas_uks';

  const complaintOptions = settings.complaintCategories || [];
  const actionOptions = settings.actionTypes || [];

  const [form, setForm] = useState({
    studentId: '',
    visitDate: getJakartaDateString(),
    checkInTime: getJakartaTimeString(),
    checkOutTime: '',
    escortingTeacher: '',
    complaintCategory: complaintOptions[0] || 'Sakit kepala',
    complaintDetail: '',
    complaintStartedAt: '',
    additionalNotes: '',
    temperature: '',
    pulseRate: '',
    bloodPressure: '',
    generalCondition: '',
    consciousness: 'Sadar penuh (Compos Mentis)',
    observationNotes: '',
    actions: [] as string[],
    actionNotes: '',
    status: 'Sedang Ditangani' as VisitStatus,
    isEmergency: false,
    isFinalized: false,
  });

  const selectedStudent = students.find((s) => s.id === form.studentId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...visits]
      .sort((a, b) => `${b.visitDate} ${b.checkInTime}`.localeCompare(`${a.visitDate} ${a.checkInTime}`))
      .filter((v) => {
        const matchStatus = statusFilter === 'ALL' || v.status === statusFilter;
        const matchSearch =
          !q ||
          (canSeeIdentity && v.studentName.toLowerCase().includes(q)) ||
          v.className.toLowerCase().includes(q) ||
          v.complaintCategory.toLowerCase().includes(q);
        return matchStatus && matchSearch;
      });
  }, [visits, search, statusFilter, canSeeIdentity]);

  const openNewVisit = () => {
    setEditing(null);
    setNotifyParent(true);
    setForm({
      studentId: students[0]?.id || '',
      visitDate: getJakartaDateString(),
      checkInTime: getJakartaTimeString(),
      checkOutTime: '',
      escortingTeacher: '',
      complaintCategory: complaintOptions[0] || 'Demam atau merasa panas',
      complaintDetail: '',
      complaintStartedAt: '',
      additionalNotes: '',
      temperature: '',
      pulseRate: '',
      bloodPressure: '',
      generalCondition: '',
      consciousness: 'Sadar penuh (Compos Mentis)',
      observationNotes: '',
      actions: [],
      actionNotes: '',
      status: 'Sedang Ditangani',
      isEmergency: false,
      isFinalized: false,
    });
    setFormOpen(true);
  };

  const openEditVisit = (v: UksVisit) => {
    if (v.isFinalized && activeRole === 'petugas_uks') {
      setCorrectionVisit(v);
      setCorrectionNote(v.correctionNote || '');
      return;
    }
    setEditing(v);
    setNotifyParent(false);
    setForm({
      studentId: v.studentId,
      visitDate: v.visitDate,
      checkInTime: v.checkInTime,
      checkOutTime: v.checkOutTime || '',
      escortingTeacher: v.escortingTeacher || '',
      complaintCategory: v.complaintCategory,
      complaintDetail: v.complaintDetail || '',
      complaintStartedAt: v.complaintStartedAt || '',
      additionalNotes: v.additionalNotes || '',
      temperature: v.temperature || '',
      pulseRate: v.pulseRate || '',
      bloodPressure: v.bloodPressure || '',
      generalCondition: v.generalCondition || '',
      consciousness: v.consciousness || 'Sadar penuh (Compos Mentis)',
      observationNotes: v.observationNotes || '',
      actions: v.actions || [],
      actionNotes: v.actionNotes || '',
      status: v.status,
      isEmergency: Boolean(v.isEmergency),
      isFinalized: Boolean(v.isFinalized),
    });
    setFormOpen(true);
  };

  const toggleAction = (act: string) => {
    setForm((prev) => {
      const exists = prev.actions.includes(act);
      if (exists) return { ...prev, actions: prev.actions.filter((a) => a !== act) };
      if (prev.actions.length >= 10) return prev;
      return { ...prev, actions: [...prev.actions, act] };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      showToast('Pilih Siswa', 'Pilih siswa dari daftar terlebih dahulu.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const finalizeFlag = form.isFinalized || form.status === 'Selesai';
      const payload = {
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        nis: selectedStudent.nis,
        classId: selectedStudent.classId,
        className: selectedStudent.className,
        homeroomTeacherName: selectedStudent.homeroomTeacherName || '',
        visitDate: form.visitDate,
        checkInTime: form.checkInTime,
        checkOutTime: form.checkOutTime || (form.status === 'Selesai' ? getJakartaTimeString() : ''),
        escortingTeacher: form.escortingTeacher,
        complaintCategory: form.complaintCategory,
        complaintDetail: form.complaintDetail,
        complaintStartedAt: form.complaintStartedAt,
        additionalNotes: form.additionalNotes,
        temperature: form.temperature,
        pulseRate: form.pulseRate,
        bloodPressure: form.bloodPressure,
        generalCondition: form.generalCondition,
        consciousness: form.consciousness,
        observationNotes: form.observationNotes,
        actions: form.actions,
        actionNotes: form.actionNotes,
        status: form.status,
        isEmergency: form.isEmergency,
        isFinalized: finalizeFlag,
        staffUid: editing?.staffUid || user.uid,
        staffName: editing?.staffName || user.displayName,
        parentUid: selectedStudent.parentUid || undefined,
      };
      const id = await saveDocument(
        'uks_visits',
        payload,
        user,
        editing?.id,
        `${editing ? 'Memperbarui' : 'Mencatat'} kunjungan UKS ${selectedStudent.fullName} (${form.status})`
      );

      // Brief, privacy-safe notification (no sensitive details)
      if (notifyParent || form.isEmergency || form.status === 'Menghubungi Orang Tua' || form.status === 'Dirujuk') {
        await createNotification({
          recipientRole: selectedStudent.parentUid ? 'orang_tua' : 'all_staff',
          recipientUid: selectedStudent.parentUid || undefined,
          studentId: selectedStudent.id,
          studentName: selectedStudent.fullName,
          title: form.isEmergency
            ? 'Pemberitahuan Darurat UKS'
            : `Informasi Kunjungan UKS: ${form.status}`,
          message: `Ananda berkunjung ke UKS pada ${formatIndonesianDate(form.visitDate)} pukul ${form.checkInTime} WIB. Silakan buka portal terautentikasi untuk melihat ringkasan tindak lanjut.`,
          type: form.isEmergency ? 'darurat' : form.status === 'Dirujuk' ? 'rujukan' : 'kunjungan',
          read: false,
          createdByUid: user.uid,
        });
      }

      showToast('Kunjungan Tersimpan', `Data pelayanan ${selectedStudent.fullName} berhasil dicatat (${id.slice(0, 6)}).`);
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Kunjungan', 'Pastikan seluruh kolom wajib sudah diisi dengan benar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionVisit || !correctionNote.trim()) return;
    setSaving(true);
    try {
      await updateDocumentFields(
        'uks_visits',
        correctionVisit.id,
        { correctionNote: correctionNote.trim() },
        user,
        `Catatan koreksi pada kunjungan terfinalisasi ${correctionVisit.studentName}`
      );
      showToast('Catatan Koreksi Disimpan', 'Riwayat asli tetap terjaga utuh.');
      setCorrectionVisit(null);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Koreksi', 'Terjadi kesalahan saat menyimpan catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteDocumentById('uks_visits', deleteTarget.id, user, `Menghapus catatan kunjungan ${deleteTarget.studentName}`);
      showToast('Catatan Dihapus', 'Data kunjungan telah dihapus oleh Admin.', 'info');
      setDeleteTarget(null);
      await onReload();
    } catch {
      showToast('Akses Ditolak', 'Hanya Admin yang dapat menghapus riwayat kunjungan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pendaftaran & Kunjungan UKS"
        description="Catat identitas siswa, keluhan awal, hasil pengamatan sesuai kewenangan, tindakan pertolongan pertama, dan status pelayanan."
        actions={
          canWrite && (
            <button type="button" onClick={openNewVisit} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Catat Kunjungan Baru
            </button>
          )
        }
      />

      {/* Disclaimer */}
      <div className="bg-[#FAF5EB] border border-[#E5D3AD] rounded-xl px-4 py-3 text-xs text-[#30343B] leading-relaxed">
        <strong className="text-[#243B64]">Penting:</strong> Kategori keluhan dan hasil pengukuran
        hanya digunakan untuk pencatatan administratif, bukan diagnosis penyakit otomatis. Apabila
        ditemukan tanda kegawatan, segera utamakan pertolongan dan aktifkan prosedur darurat sekolah.
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E4E8] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={canSeeIdentity ? 'Cari nama siswa, kelas, atau keluhan...' : 'Cari kelas atau kategori keluhan...'}
            className={`${inputClassName} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClassName} sm:w-56`}
        >
          <option value="ALL">Semua Status</option>
          {VISIT_STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {/* Visits Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Kunjungan"
          description="Catat kedatangan siswa ke UKS untuk mendokumentasikan tindakan pertolongan pertama."
          action={
            canWrite ? (
              <button type="button" onClick={openNewVisit} className={btnPrimaryClass}>
                Catat Kunjungan Pertama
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
                  <th className="px-5 py-3">Tanggal & Jam</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Keluhan</th>
                  <th className="px-4 py-3">Suhu</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E8]">
                {filtered.map((v, idx) => (
                  <tr key={v.id} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="px-5 py-3.5 text-[#646A74] tabular-nums whitespace-nowrap">
                      {formatIndonesianDate(v.visitDate)} · {v.checkInTime}
                      {v.checkOutTime ? `–${v.checkOutTime}` : ''}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#243B64] whitespace-nowrap">
                      {canSeeIdentity ? v.studentName : `Siswa #${idx + 1} (Anonim)`}
                      {v.isFinalized && (
                        <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] text-[#646A74]" title="Telah difinalisasi">
                          <Lock className="w-3 h-3" /> Final
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#30343B]">{v.className}</td>
                    <td className="px-4 py-3.5 text-[#30343B]">
                      {v.complaintCategory}
                      {v.isEmergency && (
                        <span className="ml-2 text-xs font-semibold text-[#9E2118]">· Darurat</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#646A74] tabular-nums whitespace-nowrap">
                      {v.temperature ? `${v.temperature} °C` : '-'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEditVisit(v)}
                            className="p-2 rounded-lg text-[#243B64] hover:bg-[#EDF1F7] cursor-pointer"
                            title={v.isFinalized && activeRole === 'petugas_uks' ? 'Tambah catatan koreksi' : 'Edit kunjungan'}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(v)}
                            className="p-2 rounded-lg text-[#9E2118] hover:bg-[#FDF0EE] cursor-pointer"
                            title="Hapus kunjungan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Visit Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Perbarui Catatan Kunjungan UKS' : 'Formulir Pendaftaran Kunjungan UKS'}
        subtitle="Semua waktu dicatat sesuai zona waktu Asia/Jakarta (WIB)."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-6">
          {/* Section A: Student Identity */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#243B64] border-b border-[#E2E4E8] pb-1.5">
              A. Identitas Siswa
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Pilih Nama Siswa" required>
                <select
                  className={inputClassName}
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  disabled={Boolean(editing)}
                  required
                >
                  <option value="">-- Pilih Siswa --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.className} · {s.nis})
                    </option>
                  ))}
                </select>
              </Field>
              <div className="bg-[#FAF8F4] border border-[#E2E4E8] rounded-lg px-3.5 py-2.5 text-xs space-y-0.5">
                <p className="text-[#646A74]">NIS: <strong className="text-[#243B64] tabular-nums">{selectedStudent?.nis || '-'}</strong> · Kelas: <strong className="text-[#243B64]">{selectedStudent?.className || '-'}</strong></p>
                <p className="text-[#646A74]">Wali Kelas: <span className="text-[#30343B]">{selectedStudent?.homeroomTeacherName || '-'}</span></p>
              </div>
            </div>
          </div>

          {/* Section B: Visit Info */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#243B64] border-b border-[#E2E4E8] pb-1.5">
              B. Informasi Kunjungan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Tanggal Kunjungan" required>
                <input type="date" className={inputClassName} value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} required />
              </Field>
              <Field label="Jam Masuk (WIB)" required>
                <input type="time" className={inputClassName} value={form.checkInTime} onChange={(e) => setForm({ ...form, checkInTime: e.target.value })} required />
              </Field>
              <Field label="Jam Selesai (Opsional)">
                <input type="time" className={inputClassName} value={form.checkOutTime} onChange={(e) => setForm({ ...form, checkOutTime: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Kategori Keluhan (Klasifikasi)" required>
                <select className={inputClassName} value={form.complaintCategory} onChange={(e) => setForm({ ...form, complaintCategory: e.target.value })}>
                  {complaintOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Guru yang Mengantar (Jika Ada)">
                <input className={inputClassName} value={form.escortingTeacher} onChange={(e) => setForm({ ...form, escortingTeacher: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Uraian Keluhan Utama">
                <textarea rows={2} className={inputClassName} value={form.complaintDetail} onChange={(e) => setForm({ ...form, complaintDetail: e.target.value })} />
              </Field>
              <Field label="Waktu Mulai Keluhan & Keterangan">
                <textarea rows={2} className={inputClassName} value={form.complaintStartedAt} onChange={(e) => setForm({ ...form, complaintStartedAt: e.target.value })} placeholder="Contoh: Sejak pelajaran pertama" />
              </Field>
            </div>
          </div>

          {/* Emergency Toggle & Alert */}
          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-[#9E2118] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isEmergency}
                onChange={(e) => setForm({ ...form, isEmergency: e.target.checked })}
                className="w-4 h-4 accent-[#9E2118]"
              />
              Tandai sebagai kejadian yang membutuhkan perhatian darurat segera
            </label>
            {form.isEmergency && (
              <div className="p-3.5 rounded-xl bg-[#FDF0EE] border border-[#EFC7C3] text-xs text-[#9E2118] flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <strong>Peringatan Kedaruratan Sekolah:</strong> Apabila terindikasi{' '}
                  {EMERGENCY_WARNING_SIGNS.join(', ').toLowerCase()}, segera hentikan pengisian
                  formulir, aktifkan prosedur darurat sekolah, hubungi orang tua/wali, dan cari
                  bantuan medis profesional!
                </div>
              </div>
            )}
          </div>

          {/* Section C: Initial Observations */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#243B64] border-b border-[#E2E4E8] pb-1.5">
              C. Pemeriksaan Awal (Sesuai Kewenangan)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Suhu Tubuh (°C)">
                <input className={inputClassName} value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} placeholder="Contoh: 36.7" />
              </Field>
              <Field label="Denyut Nadi (opsional)">
                <input className={inputClassName} value={form.pulseRate} onChange={(e) => setForm({ ...form, pulseRate: e.target.value })} placeholder="x/menit" />
              </Field>
              <Field label="Tingkat Kesadaran">
                <select className={inputClassName} value={form.consciousness} onChange={(e) => setForm({ ...form, consciousness: e.target.value })}>
                  <option value="Sadar penuh (Compos Mentis)">Sadar penuh</option>
                  <option value="Mengantuk / Lemas">Mengantuk / Lemas</option>
                  <option value="Penurunan kesadaran (Darurat)">Penurunan kesadaran (Darurat)</option>
                </select>
              </Field>
            </div>
            <Field label="Kondisi Umum yang Diamati">
              <input className={inputClassName} value={form.generalCondition} onChange={(e) => setForm({ ...form, generalCondition: e.target.value })} />
            </Field>
          </div>

          {/* Section D: Actions Taken */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#243B64] border-b border-[#E2E4E8] pb-1.5">
              D. Tindakan yang Dilakukan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {actionOptions.map((act) => (
                <label
                  key={act}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    form.actions.includes(act)
                      ? 'bg-[#EDF1F7] border-[#243B64] text-[#243B64] font-medium'
                      : 'bg-white border-[#E2E4E8] text-[#30343B] hover:bg-[#FAF8F4]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={form.actions.includes(act)}
                    onChange={() => toggleAction(act)}
                    className="w-4 h-4 accent-[#243B64]"
                  />
                  {act}
                </label>
              ))}
            </div>
            <Field label="Catatan Petugas atas Tindakan">
              <textarea rows={2} className={inputClassName} value={form.actionNotes} onChange={(e) => setForm({ ...form, actionNotes: e.target.value })} />
            </Field>
          </div>

          {/* Section E: Status & Notification */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#243B64] border-b border-[#E2E4E8] pb-1.5">
              E. Status Kunjungan & Notifikasi
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <Field label="Status Penanganan" required>
                <select className={inputClassName} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as VisitStatus })}>
                  {VISIT_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </Field>
              <label className="flex items-center gap-2 text-xs text-[#30343B] pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyParent}
                  onChange={(e) => setNotifyParent(e.target.checked)}
                  className="w-4 h-4 accent-[#243B64]"
                />
                <Bell className="w-3.5 h-3.5 text-[#C6A66B]" />
                Kirim pemberitahuan ringkas (tanpa detail medis sensitif)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E4E8]">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Menyimpan...' : 'Simpan Catatan Kunjungan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Finalized Visit Correction Modal for Petugas */}
      <Modal
        open={Boolean(correctionVisit)}
        onClose={() => setCorrectionVisit(null)}
        title="Prosedur Koreksi Catatan Terfinalisasi"
        subtitle="Petugas UKS tidak dapat menghapus/mengubah isi asli catatan yang telah difinalisasi. Tambahkan catatan koreksi resmi."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCorrection} className="space-y-4">
          <Field label="Catatan Koreksi Resmi" required>
            <textarea
              rows={3}
              className={inputClassName}
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Tuliskan alasan dan informasi koreksi yang perlu dilampirkan..."
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCorrectionVisit(null)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Koreksi</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Riwayat Kunjungan?"
        message={`Hapus catatan kunjungan ${deleteTarget?.studentName}? Tindakan ini dicatat dalam Audit Log.`}
        confirmLabel="Hapus"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
