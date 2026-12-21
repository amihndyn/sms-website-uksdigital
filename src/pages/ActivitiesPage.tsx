import { useState } from 'react';
import { Plus, CalendarDays, MapPin, Users, Edit3 } from 'lucide-react';
import {
  AppUser,
  SystemSettings,
  UksActivity,
  UserRole,
  formatIndonesianDate,
  getJakartaDateString,
} from '../types/uks';
import { saveDocument } from '../lib/firestoreService';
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

const BANNER_IMG = '/src/assets/images/uks_activity_banner_1797845305282.jpg';

export function ActivitiesPage({
  user,
  activeRole,
  activities,
  settings,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  activities: UksActivity[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UksActivity | null>(null);
  const [bannerErr, setBannerErr] = useState(false);
  const [saving, setSaving] = useState(false);

  const canWrite = activeRole === 'admin' || activeRole === 'petugas_uks';
  const categories = settings.activityCategories || [];

  const [form, setForm] = useState({
    title: '',
    category: categories[0] || 'Edukasi kesehatan',
    activityDate: getJakartaDateString(),
    location: 'Halaman / Aula SD Islam Al Ikhlas',
    personInCharge: user.displayName,
    participantCount: '0',
    description: '',
    outcome: '',
    evaluationNotes: '',
    status: 'Direncanakan' as UksActivity['status'],
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      category: categories[0] || 'Edukasi kesehatan',
      activityDate: getJakartaDateString(),
      location: 'Halaman / Aula SD Islam Al Ikhlas',
      personInCharge: user.displayName,
      participantCount: '0',
      description: '',
      outcome: '',
      evaluationNotes: '',
      status: 'Direncanakan',
    });
    setFormOpen(true);
  };

  const openEdit = (a: UksActivity) => {
    setEditing(a);
    setForm({
      title: a.title,
      category: a.category,
      activityDate: a.activityDate,
      location: a.location,
      personInCharge: a.personInCharge,
      participantCount: String(a.participantCount ?? 0),
      description: a.description || '',
      outcome: a.outcome || '',
      evaluationNotes: a.evaluationNotes || '',
      status: a.status,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await saveDocument(
        'uks_activities',
        {
          title: form.title.trim(),
          category: form.category,
          activityDate: form.activityDate,
          location: form.location.trim(),
          personInCharge: form.personInCharge.trim(),
          participantCount: Math.max(0, Number(form.participantCount) || 0),
          description: form.description.trim(),
          outcome: form.outcome.trim(),
          evaluationNotes: form.evaluationNotes.trim(),
          status: form.status,
        },
        user,
        editing?.id,
        `${editing ? 'Memperbarui' : 'Menambah'} agenda kegiatan UKS ${form.title}`
      );
      showToast('Kegiatan Tersimpan', form.title);
      setFormOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa hak akses Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Program & Kegiatan UKS"
        description="Agenda edukasi kesehatan, gerakan cuci tangan, kebersihan lingkungan, pemeriksaan berkala, dan kerja sama Puskesmas."
        actions={
          canWrite && (
            <button type="button" onClick={openNew} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Tambah Kegiatan
            </button>
          )
        }
      />

      {/* Visual Banner */}
      <div className="relative rounded-2xl overflow-hidden bg-[#243B64] min-h-[170px] flex items-end border border-[#E2E4E8]">
        {!bannerErr && (
          <img
            src={BANNER_IMG}
            alt="Ruang edukasi kesehatan sekolah SD Islam Al Ikhlas"
            referrerPolicy="no-referrer"
            onError={() => setBannerErr(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#1B2D4E]/90 via-[#243B64]/70 to-transparent" />
        <div className="relative z-10 p-6 sm:p-8 max-w-xl">
          <p className="text-xs font-medium text-[#C6A66B] mb-1.5">Pembinaan Sekolah Sehat</p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
            Membangun Kebiasaan Hidup Bersih & Sehat sejak Dini
          </h2>
          <p className="text-xs sm:text-sm text-[#DCE3EF] mt-1.5 leading-relaxed">
            Seluruh program dan evaluasi kegiatan UKS terdokumentasi terstruktur untuk pelaporan sekolah.
          </p>
        </div>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          title="Belum Ada Agenda Program UKS"
          description="Tambahkan rencana kegiatan kesehatan sekolah agar guru dan kepala sekolah dapat memantau pelaksanaannya."
          action={canWrite ? <button type="button" onClick={openNew} className={btnPrimaryClass}>Tambah Kegiatan Pertama</button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...activities]
            .sort((a, b) => b.activityDate.localeCompare(a.activityDate))
            .map((act) => (
              <div key={act.id} className="bg-white border border-[#E2E4E8] rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#9E7E42]">{act.category}</span>
                    <StatusBadge status={act.status} />
                  </div>
                  <h3 className="text-base font-semibold text-[#243B64] leading-snug">{act.title}</h3>
                  {act.description && <p className="text-xs text-[#646A74] leading-relaxed">{act.description}</p>}
                  <div className="space-y-1 text-xs text-[#646A74] pt-1">
                    <p className="flex items-center gap-2 tabular-nums">
                      <CalendarDays className="w-3.5 h-3.5 text-[#243B64]" />
                      {formatIndonesianDate(act.activityDate)}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#243B64]" />
                      {act.location}
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#243B64]" />
                      {act.participantCount ?? 0} peserta · PJ: {act.personInCharge}
                    </p>
                  </div>
                  {(act.outcome || act.evaluationNotes) && (
                    <div className="bg-[#FAF8F4] border border-[#E2E4E8] rounded-lg p-3 text-[11px] text-[#30343B] space-y-1">
                      {act.outcome && <p><strong>Hasil:</strong> {act.outcome}</p>}
                      {act.evaluationNotes && <p><strong>Evaluasi:</strong> {act.evaluationNotes}</p>}
                    </div>
                  )}
                </div>
                {canWrite && (
                  <div className="pt-3 border-t border-[#E2E4E8] flex justify-end">
                    <button type="button" onClick={() => openEdit(act)} className={btnSecondaryClass}>
                      <Edit3 className="w-3.5 h-3.5" />
                      Kelola
                    </button>
                  </div>
                )}
              </div>
            ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Kegiatan UKS' : 'Tambah Agenda Program UKS'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Nama Kegiatan" required>
            <input className={inputClassName} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kategori" required>
              <select className={inputClassName} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Tanggal Pelaksanaan" required>
              <input type="date" className={inputClassName} value={form.activityDate} onChange={(e) => setForm({ ...form, activityDate: e.target.value })} required />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Lokasi" required>
              <input className={inputClassName} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
            </Field>
            <Field label="Penanggung Jawab" required>
              <input className={inputClassName} value={form.personInCharge} onChange={(e) => setForm({ ...form, personInCharge: e.target.value })} required />
            </Field>
            <Field label="Jumlah Peserta">
              <input type="number" min="0" className={inputClassName} value={form.participantCount} onChange={(e) => setForm({ ...form, participantCount: e.target.value })} />
            </Field>
          </div>
          <Field label="Status Kegiatan">
            <select className={inputClassName} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as UksActivity['status'] })}>
              <option value="Direncanakan">Direncanakan</option>
              <option value="Berlangsung">Berlangsung</option>
              <option value="Selesai">Selesai</option>
            </select>
          </Field>
          <Field label="Deskripsi Kegiatan">
            <textarea rows={2} className={inputClassName} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Hasil Kegiatan">
              <textarea rows={2} className={inputClassName} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} />
            </Field>
            <Field label="Catatan Evaluasi">
              <textarea rows={2} className={inputClassName} value={form.evaluationNotes} onChange={(e) => setForm({ ...form, evaluationNotes: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Kegiatan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
