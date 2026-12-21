import { useState } from 'react';
import { Plus, Edit3 } from 'lucide-react';
import {
  AppUser,
  REFERRAL_STATUSES,
  Referral,
  ReferralStatus,
  Student,
  UserRole,
  getJakartaDateString,
  getJakartaTimeString,
} from '../types/uks';
import { createNotification, saveDocument } from '../lib/firestoreService';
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

export function ReferralsPage({
  user,
  activeRole,
  students,
  referrals,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  students: Student[];
  referrals: Referral[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Referral | null>(null);
  const [saving, setSaving] = useState(false);

  const canWrite = activeRole === 'admin' || activeRole === 'petugas_uks';
  const canSeeIdentity = activeRole === 'admin' || activeRole === 'petugas_uks';

  const [form, setForm] = useState({
    studentId: students[0]?.id || '',
    referralDate: `${getJakartaDateString()} ${getJakartaTimeString()}`,
    reason: '',
    observedCondition: '',
    parentContactedName: '',
    destinationFacility: 'Puskesmas Kecamatan Terdekat',
    status: 'Belum Dihubungi' as ReferralStatus,
    notes: '',
    historyNotes: '',
  });

  const openNew = () => {
    setEditing(null);
    const st = students[0];
    setForm({
      studentId: st?.id || '',
      referralDate: `${getJakartaDateString()} ${getJakartaTimeString()}`,
      reason: '',
      observedCondition: '',
      parentContactedName: st?.parentName || '',
      destinationFacility: 'Puskesmas Kecamatan Terdekat',
      status: 'Belum Dihubungi',
      notes: '',
      historyNotes: `${getJakartaDateString()} ${getJakartaTimeString()} Catatan rujukan dibuat`,
    });
    setFormOpen(true);
  };

  const openEdit = (ref: Referral) => {
    setEditing(ref);
    setForm({
      studentId: ref.studentId,
      referralDate: ref.referralDate,
      reason: ref.reason,
      observedCondition: ref.observedCondition,
      parentContactedName: ref.parentContactedName || '',
      destinationFacility: ref.destinationFacility,
      status: ref.status,
      notes: ref.notes || '',
      historyNotes: ref.historyNotes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === form.studentId);
    if (!st || !form.reason.trim() || !form.destinationFacility.trim()) {
      showToast('Lengkapi Data Rujukan', 'Pastikan siswa, alasan, dan fasilitas tujuan terisi.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const stamp = `${getJakartaDateString()} ${getJakartaTimeString()}`;
      const historyLine = editing && editing.status !== form.status
        ? `${form.historyNotes ? `${form.historyNotes} · ` : ''}${stamp} Status → ${form.status}`
        : form.historyNotes;

      await saveDocument(
        'referrals',
        {
          studentId: st.id,
          studentName: st.fullName,
          className: st.className,
          referralDate: form.referralDate,
          reason: form.reason.trim(),
          observedCondition: form.observedCondition.trim() || '-',
          parentContactedName: form.parentContactedName.trim(),
          destinationFacility: form.destinationFacility.trim(),
          staffUid: editing?.staffUid || user.uid,
          staffName: editing?.staffName || user.displayName,
          status: form.status,
          notes: form.notes.trim(),
          historyNotes: historyLine.slice(0, 1000),
          parentUid: st.parentUid || undefined,
        },
        user,
        editing?.id,
        `${editing ? 'Memperbarui' : 'Mencatat'} rujukan ${st.fullName} (${form.status})`
      );
      if (form.status === 'Orang Tua Dihubungi' || form.status === 'Menunggu Penjemputan' || form.status === 'Dirujuk') {
        await createNotification({
          recipientRole: st.parentUid ? 'orang_tua' : 'all_staff',
          recipientUid: st.parentUid || undefined,
          studentId: st.id,
          studentName: st.fullName,
          title: `Pembaruan Rujukan: ${form.status}`,
          message: `Mohon membuka portal UKS terautentikasi untuk melihat detail tindak lanjut rujukan ananda ke ${form.destinationFacility}.`,
          type: 'rujukan',
          read: false,
          createdByUid: user.uid,
        });
      }
      showToast('Data Rujukan Disimpan', `${st.fullName} — ${form.status}`);
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa status rujukan dan hak akses Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rujukan & Tindak Lanjut"
        description="Catat siswa yang membutuhkan pemeriksaan lanjutan di fasilitas kesehatan beserta riwayat komunikasi dengan orang tua/wali."
        actions={
          canWrite && (
            <button type="button" onClick={openNew} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Catat Rujukan Baru
            </button>
          )
        }
      />

      {referrals.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Rujukan"
          description="Catat rujukan hanya apabila siswa memerlukan pemeriksaan lebih lanjut dari tenaga medis profesional."
          action={
            canWrite ? (
              <button type="button" onClick={openNew} className={btnPrimaryClass}>
                Catat Rujukan Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {referrals.map((r, idx) => (
            <div key={r.id} className="bg-white border border-[#E2E4E8] rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-semibold text-[#243B64]">
                    {canSeeIdentity ? r.studentName : `Siswa #${idx + 1} (Anonim)`}
                  </h3>
                  <span className="text-xs text-[#646A74]">Kelas {r.className || '-'}</span>
                  <span aria-hidden="true" className="text-[#C5CBD4]">·</span>
                  <span className="text-xs text-[#646A74] tabular-nums">{r.referralDate}</span>
                </div>
                <p className="text-sm text-[#30343B]">
                  <strong>Tujuan:</strong> {r.destinationFacility} — {r.reason}
                </p>
                <p className="text-xs text-[#646A74]">
                  Kondisi diamati: {r.observedCondition} · Wali dihubungi: {r.parentContactedName || '-'}
                </p>
                {r.historyNotes && (
                  <p className="text-xs text-[#3D5A80] bg-[#EEF3F8] rounded-lg px-3 py-2 leading-relaxed">
                    <strong>Riwayat Tindak Lanjut:</strong> {r.historyNotes}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusBadge status={r.status} />
                {canWrite && (r.status !== 'Selesai' || activeRole === 'admin') && (
                  <button type="button" onClick={() => openEdit(r)} className={btnSecondaryClass}>
                    <Edit3 className="w-4 h-4" />
                    Perbarui
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Perbarui Status Rujukan' : 'Catat Rujukan Siswa'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Siswa" required>
            <select
              className={inputClassName}
              value={form.studentId}
              onChange={(e) => {
                const st = students.find((s) => s.id === e.target.value);
                setForm({ ...form, studentId: e.target.value, parentContactedName: st?.parentName || form.parentContactedName });
              }}
              disabled={Boolean(editing)}
              required
            >
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tanggal & Waktu Rujukan" required>
              <input className={inputClassName} value={form.referralDate} onChange={(e) => setForm({ ...form, referralDate: e.target.value })} required />
            </Field>
            <Field label="Fasilitas Kesehatan Tujuan" required>
              <input className={inputClassName} value={form.destinationFacility} onChange={(e) => setForm({ ...form, destinationFacility: e.target.value })} required />
            </Field>
          </div>
          <Field label="Alasan Rujukan" required>
            <textarea rows={2} className={inputClassName} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
          </Field>
          <Field label="Kondisi yang Diamati" required>
            <textarea rows={2} className={inputClassName} value={form.observedCondition} onChange={(e) => setForm({ ...form, observedCondition: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Orang Tua / Wali Dihubungi">
              <input className={inputClassName} value={form.parentContactedName} onChange={(e) => setForm({ ...form, parentContactedName: e.target.value })} />
            </Field>
            <Field label="Status Tindak Lanjut" required>
              <select className={inputClassName} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ReferralStatus })}>
                {REFERRAL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Catatan Tambahan">
            <textarea rows={2} className={inputClassName} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Rujukan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
