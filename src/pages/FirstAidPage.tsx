import { useState } from 'react';
import { Plus, AlertTriangle, PhoneCall } from 'lucide-react';
import {
  AppUser,
  EMERGENCY_WARNING_SIGNS,
  FIRST_AID_INCIDENT_TYPES,
  FirstAidRecord,
  Student,
  SystemSettings,
  formatIndonesianDate,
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

export function FirstAidPage({
  user,
  students,
  records,
  settings,
  onReload,
}: {
  user: AppUser;
  students: Student[];
  records: FirstAidRecord[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emergencyModal, setEmergencyModal] = useState(false);

  const [form, setForm] = useState({
    studentId: students[0]?.id || '',
    incidentDate: getJakartaDateString(),
    incidentTime: getJakartaTimeString(),
    incidentType: FIRST_AID_INCIDENT_TYPES[0],
    isEmergency: false,
    emergencySigns: [] as string[],
    conditionFound: '',
    actionsTaken: '',
    progressNotes: '',
    outcome: '',
    followUpNotes: '',
  });

  const toggleSign = (sign: string) => {
    setForm((prev) => {
      const exists = prev.emergencySigns.includes(sign);
      const nextSigns = exists
        ? prev.emergencySigns.filter((s) => s !== sign)
        : [...prev.emergencySigns, sign];
      return {
        ...prev,
        emergencySigns: nextSigns,
        isEmergency: nextSigns.length > 0 ? true : prev.isEmergency,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === form.studentId);
    if (!st || !form.conditionFound.trim() || !form.actionsTaken.trim()) {
      showToast('Lengkapi Formulir', 'Pilih siswa serta isi kondisi ditemukan dan tindakan.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        'first_aid_records',
        {
          studentId: st.id,
          studentName: st.fullName,
          className: st.className,
          incidentDate: form.incidentDate,
          incidentTime: form.incidentTime,
          incidentType: form.incidentType,
          isEmergency: form.isEmergency,
          emergencySigns: form.emergencySigns,
          conditionFound: form.conditionFound.trim(),
          actionsTaken: form.actionsTaken.trim(),
          staffUid: user.uid,
          staffName: user.displayName,
          progressNotes: form.progressNotes.trim(),
          outcome: form.outcome.trim(),
          followUpNotes: form.followUpNotes.trim(),
          parentUid: st.parentUid || undefined,
        },
        user,
        undefined,
        `Mencatat tindakan pertolongan pertama (${form.incidentType}) untuk ${st.fullName}`
      );
      if (form.isEmergency) {
        await createNotification({
          recipientRole: 'all_staff',
          studentId: st.id,
          studentName: st.fullName,
          title: 'PERINGATAN: Kejadian Darurat Tercatat',
          message: `Terdapat kejadian ${form.incidentType} yang memerlukan perhatian segera pada kelas ${st.className}. Pastikan prosedur darurat sekolah berjalan.`,
          type: 'darurat',
          read: false,
          createdByUid: user.uid,
        });
      }
      showToast('Tindakan Tercatat', `Dokumentasi P3K untuk ${st.fullName} berhasil disimpan.`);
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa hak akses petugas UKS.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penanganan & Pertolongan Pertama"
        description="Dokumentasikan tindakan pertolongan pertama dan kejadian cedera ringan hingga kondisi darurat secara tertib."
        actions={
          <>
            <button
              type="button"
              onClick={() => setEmergencyModal(true)}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-[#9E2118] bg-[#FDF0EE] border border-[#EFC7C3] rounded-lg hover:bg-[#F9DFDC] cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4" />
              Prosedur & Kontak Darurat
            </button>
            <button type="button" onClick={() => setFormOpen(true)} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Catat Tindakan P3K
            </button>
          </>
        }
      />

      {/* Safety Reminder Banner */}
      <div className="bg-[#FDF0EE] border border-[#EFC7C3] rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#9E2118] shrink-0 mt-0.5" />
        <div className="text-xs text-[#9E2118] leading-relaxed">
          <strong>Utamakan Keselamatan Siswa:</strong> Jangan menunda pertolongan darurat hanya untuk
          mengisi formulir digital. Untuk tanda bahaya seperti kesulitan bernapas, penurunan
          kesadaran, kejang, perdarahan berat, reaksi alergi berat, atau cedera serius — segera
          aktifkan prosedur kedaruratan sekolah dan hubungi tenaga medis!
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Pertolongan Pertama"
          description="Seluruh tindakan P3K yang diberikan petugas UKS akan terdokumentasi di halaman ini."
          action={
            <button type="button" onClick={() => setFormOpen(true)} className={btnPrimaryClass}>
              Catat Tindakan Pertama
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...records]
            .sort((a, b) => `${b.incidentDate} ${b.incidentTime}`.localeCompare(`${a.incidentDate} ${a.incidentTime}`))
            .map((rec) => (
              <div key={rec.id} className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#243B64]">
                      {rec.studentName} · Kelas {rec.className || '-'}
                    </h3>
                    <p className="text-xs text-[#646A74] tabular-nums">
                      {formatIndonesianDate(rec.incidentDate)} pukul {rec.incidentTime} WIB · {rec.incidentType}
                    </p>
                  </div>
                  <StatusBadge status={rec.isEmergency ? 'Darurat' : 'Selesai'} />
                </div>
                <div className="text-xs space-y-2 text-[#30343B]">
                  <p>
                    <strong className="text-[#243B64]">Kondisi Saat Ditemukan:</strong> {rec.conditionFound}
                  </p>
                  <p>
                    <strong className="text-[#243B64]">Tindakan yang Diberikan:</strong> {rec.actionsTaken}
                  </p>
                  {rec.progressNotes && (
                    <p>
                      <strong className="text-[#243B64]">Perkembangan:</strong> {rec.progressNotes}
                    </p>
                  )}
                  {rec.outcome && (
                    <p>
                      <strong className="text-[#243B64]">Hasil:</strong> {rec.outcome}
                    </p>
                  )}
                  {rec.followUpNotes && (
                    <p className="text-[#646A74]">Tindak lanjut: {rec.followUpNotes}</p>
                  )}
                </div>
                <p className="text-[11px] text-[#646A74] pt-2 border-t border-[#E2E4E8]">
                  Petugas: {rec.staffName}
                </p>
              </div>
            ))}
        </div>
      )}

      {/* Create First Aid Record Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Dokumentasi Tindakan Pertolongan Pertama" maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Siswa" required>
              <select className={inputClassName} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required>
                <option value="">-- Pilih Siswa --</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
              </select>
            </Field>
            <Field label="Kategori Kejadian" required>
              <select className={inputClassName} value={form.incidentType} onChange={(e) => setForm({ ...form, incidentType: e.target.value })}>
                {FIRST_AID_INCIDENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tanggal Kejadian" required>
              <input type="date" className={inputClassName} value={form.incidentDate} onChange={(e) => setForm({ ...form, incidentDate: e.target.value })} required />
            </Field>
            <Field label="Waktu (WIB)" required>
              <input type="time" className={inputClassName} value={form.incidentTime} onChange={(e) => setForm({ ...form, incidentTime: e.target.value })} required />
            </Field>
          </div>

          <div className="border border-[#EFC7C3] bg-[#FDF0EE]/60 rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#9E2118]">Indikasi Kondisi Serius (Centang jika ada)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EMERGENCY_WARNING_SIGNS.map((sign) => (
                <label key={sign} className="flex items-center gap-2 text-xs text-[#9E2118] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.emergencySigns.includes(sign)}
                    onChange={() => toggleSign(sign)}
                    className="w-4 h-4 accent-[#9E2118]"
                  />
                  {sign}
                </label>
              ))}
            </div>
            {form.emergencySigns.length > 0 && (
              <p className="text-[11px] font-medium text-[#9E2118] pt-1">
                Segera aktifkan prosedur darurat sekolah, hubungi orang tua/wali, dan cari bantuan medis!
              </p>
            )}
          </div>

          <Field label="Kondisi Saat Ditemukan" required>
            <textarea rows={2} className={inputClassName} value={form.conditionFound} onChange={(e) => setForm({ ...form, conditionFound: e.target.value })} required />
          </Field>
          <Field label="Tindakan Pertolongan Pertama yang Diberikan" required>
            <textarea rows={2} className={inputClassName} value={form.actionsTaken} onChange={(e) => setForm({ ...form, actionsTaken: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Perkembangan Kondisi">
              <input className={inputClassName} value={form.progressNotes} onChange={(e) => setForm({ ...form, progressNotes: e.target.value })} />
            </Field>
            <Field label="Hasil Penanganan">
              <input className={inputClassName} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} />
            </Field>
          </div>
          <Field label="Catatan Tindak Lanjut">
            <textarea rows={2} className={inputClassName} value={form.followUpNotes} onChange={(e) => setForm({ ...form, followUpNotes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Dokumentasi</button>
          </div>
        </form>
      </Modal>

      <Modal open={emergencyModal} onClose={() => setEmergencyModal(false)} title="Kontak Darurat Sekolah" maxWidth="max-w-lg">
        <div className="divide-y divide-[#E2E4E8] border border-[#E2E4E8] rounded-xl overflow-hidden">
          {(settings.emergencyContacts || []).map((c, idx) => (
            <div key={idx} className="px-4 py-3 text-sm text-[#30343B] flex items-center gap-3">
              <PhoneCall className="w-4 h-4 text-[#9E2118] shrink-0" />
              <span className="tabular-nums">{c}</span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
