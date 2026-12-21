import { useState } from 'react';
import { Plus, CheckCircle2, MessageSquarePlus } from 'lucide-react';
import {
  AppUser,
  Student,
  TeacherReport,
  UserRole,
  formatIndonesianDate,
  getJakartaDateString,
  getJakartaTimeString,
} from '../types/uks';
import {
  createNotification,
  saveDocument,
  updateDocumentFields,
} from '../lib/firestoreService';
import {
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

export function TeacherReportsPage({
  user,
  activeRole,
  students,
  reports,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  students: Student[];
  reports: TeacherReport[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [handling, setHandling] = useState<TeacherReport | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [nextStatus, setNextStatus] = useState<TeacherReport['status']>('Sedang Ditangani');
  const [saving, setSaving] = useState(false);

  const isStaff = activeRole === 'admin' || activeRole === 'petugas_uks';

  const [form, setForm] = useState({
    studentId: students[0]?.id || '',
    complaintSummary: '',
    urgency: 'Biasa' as TeacherReport['urgency'],
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = students.find((st) => st.id === form.studentId);
    if (!s || !form.complaintSummary.trim()) return;
    setSaving(true);
    try {
      await saveDocument(
        'teacher_reports',
        {
          studentId: s.id,
          studentName: s.fullName,
          className: s.className,
          teacherUid: user.uid,
          teacherName: user.displayName,
          complaintSummary: form.complaintSummary.trim(),
          urgency: form.urgency,
          notes: form.notes.trim(),
          status: 'Menunggu Verifikasi',
        },
        user,
        undefined,
        `Laporan guru untuk siswa ${s.fullName}`
      );
      await createNotification({
        recipientRole: 'all_staff',
        studentId: s.id,
        studentName: s.fullName,
        title: `Laporan Guru (${form.urgency}): Kelas ${s.className}`,
        message: `${user.displayName} melaporkan siswa memerlukan bantuan UKS. Buka menu Laporan Guru untuk menindaklanjuti.`,
        type: form.urgency === 'Darurat' ? 'darurat' : 'kunjungan',
        read: false,
        createdByUid: user.uid,
      });
      showToast('Laporan Terkirim', 'Petugas UKS telah menerima pemberitahuan Anda.');
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Mengirim Laporan', 'Periksa koneksi atau hak akses akun.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handling) return;
    setSaving(true);
    try {
      let linkedVisitId = handling.linkedVisitId;
      if (nextStatus === 'Sedang Ditangani' && !linkedVisitId) {
        const s = students.find((st) => st.id === handling.studentId);
        linkedVisitId = await saveDocument(
          'uks_visits',
          {
            studentId: handling.studentId,
            studentName: handling.studentName,
            nis: s?.nis || '',
            classId: s?.classId || '',
            className: handling.className,
            homeroomTeacherName: s?.homeroomTeacherName || '',
            visitDate: getJakartaDateString(),
            checkInTime: getJakartaTimeString(),
            escortingTeacher: handling.teacherName,
            complaintCategory: 'Keluhan lainnya',
            complaintDetail: handling.complaintSummary,
            status: 'Sedang Ditangani',
            isEmergency: handling.urgency === 'Darurat',
            isFinalized: false,
            staffUid: user.uid,
            staffName: user.displayName,
            parentUid: s?.parentUid || undefined,
          },
          user,
          undefined,
          `Membuat kunjungan UKS dari laporan guru ${handling.studentName}`
        );
      }
      await updateDocumentFields(
        'teacher_reports',
        handling.id,
        { status: nextStatus, followUpSummary: followUp.trim(), linkedVisitId },
        user,
        `Memperbarui status laporan guru ${handling.studentName} → ${nextStatus}`
      );
      showToast('Laporan Diperbarui', `Status laporan menjadi ${nextStatus}.`);
      setHandling(null);
      await onReload();
    } catch {
      showToast('Gagal Memperbarui', 'Periksa hak akses Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Guru / Wali Kelas"
        description="Kirim laporan siswa yang membutuhkan bantuan UKS dan pantau informasi tindak lanjut yang relevan bagi keselamatan siswa di kelas."
        actions={
          <button
            type="button"
            onClick={() => {
              setForm({ studentId: students[0]?.id || '', complaintSummary: '', urgency: 'Biasa', notes: '' });
              setFormOpen(true);
            }}
            className={btnPrimaryClass}
          >
            <Plus className="w-4 h-4" />
            Kirim Laporan Baru
          </button>
        }
      />

      {reports.length === 0 ? (
        <EmptyState
          title="Belum Ada Laporan dari Guru"
          description="Guru dapat mengirimkan laporan kondisi siswa yang membutuhkan pendampingan UKS di sini."
          action={
            <button type="button" onClick={() => setFormOpen(true)} className={btnPrimaryClass}>
              <MessageSquarePlus className="w-4 h-4" />
              Buat Laporan Pertama
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reports.map((r) => (
            <div key={r.id} className="bg-white border border-[#E2E4E8] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#243B64]">{r.studentName}</h3>
                    <p className="text-xs text-[#646A74]">
                      Kelas {r.className} · Pelapor: {r.teacherName} · {formatIndonesianDate(r.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={r.urgency} />
                </div>
                <p className="text-sm text-[#30343B] leading-relaxed">{r.complaintSummary}</p>
                {r.notes && <p className="text-xs text-[#646A74]">Catatan: {r.notes}</p>}
                {r.followUpSummary && (
                  <div className="mt-2 p-3 rounded-lg bg-[#EDF1F7] text-xs text-[#243B64]">
                    <strong>Tindak lanjut UKS:</strong> {r.followUpSummary}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#E2E4E8]">
                <StatusBadge status={r.status} />
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      setHandling(r);
                      setNextStatus(r.status === 'Menunggu Verifikasi' ? 'Sedang Ditangani' : 'Selesai');
                      setFollowUp(r.followUpSummary || '');
                    }}
                    className={btnSecondaryClass}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Tindak Lanjut
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Teacher Report Form */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Kirim Laporan Siswa ke UKS" maxWidth="max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Pilih Siswa" required>
            <select className={inputClassName} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required>
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>
              ))}
            </select>
          </Field>
          <Field label="Tingkat Kebutuhan" required>
            <select className={inputClassName} value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value as TeacherReport['urgency'] })}>
              <option value="Biasa">Biasa</option>
              <option value="Perlu Segera">Perlu Segera</option>
              <option value="Darurat">Darurat</option>
            </select>
          </Field>
          <Field label="Ringkasan Kondisi / Keluhan Siswa" required>
            <textarea rows={3} className={inputClassName} value={form.complaintSummary} onChange={(e) => setForm({ ...form, complaintSummary: e.target.value })} required />
          </Field>
          <Field label="Catatan Tambahan untuk Petugas">
            <textarea rows={2} className={inputClassName} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Kirim ke UKS</button>
          </div>
        </form>
      </Modal>

      {/* Staff Follow-up Modal */}
      <Modal open={Boolean(handling)} onClose={() => setHandling(null)} title="Tindak Lanjut Laporan Guru" maxWidth="max-w-lg">
        <form onSubmit={handleVerify} className="space-y-4">
          <p className="text-xs text-[#646A74]">
            Siswa: <strong className="text-[#243B64]">{handling?.studentName} ({handling?.className})</strong>
          </p>
          <Field label="Perbarui Status" required>
            <select className={inputClassName} value={nextStatus} onChange={(e) => setNextStatus(e.target.value as TeacherReport['status'])}>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Sedang Ditangani">Sedang Ditangani (Otomatis buat catatan kunjungan)</option>
              <option value="Selesai">Selesai</option>
            </select>
          </Field>
          <Field label="Informasi Tindak Lanjut untuk Wali Kelas" hint="Bagikan hanya informasi yang relevan untuk keselamatan siswa di kelas.">
            <textarea rows={3} className={inputClassName} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setHandling(null)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Tindak Lanjut</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
