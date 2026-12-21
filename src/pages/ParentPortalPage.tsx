import { useState } from 'react';
import { ShieldCheck, PhoneCall, HeartHandshake } from 'lucide-react';
import {
  AppUser,
  ParentalConsent,
  Student,
  UksVisit,
  formatIndonesianDate,
} from '../types/uks';
import { saveDocument, updateDocumentFields } from '../lib/firestoreService';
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

export function ParentPortalPage({
  user,
  students,
  visits,
  consents,
  onReload,
}: {
  user: AppUser;
  students: Student[];
  visits: UksVisit[];
  consents: ParentalConsent[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [contactStudent, setContactStudent] = useState<Student | null>(null);
  const [parentPhone, setParentPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [saving, setSaving] = useState(false);

  const myChildren =
    user.role === 'admin'
      ? students
      : students.filter((s) => s.parentUid === user.uid);

  const myChildIds = new Set(myChildren.map((c) => c.id));
  const myVisits = visits.filter((v) => myChildIds.has(v.studentId));

  const handleUpdateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactStudent) return;
    setSaving(true);
    try {
      await updateDocumentFields(
        'students',
        contactStudent.id,
        { parentPhone: parentPhone.trim(), emergencyContact: emergencyContact.trim() },
        user,
        `Memperbarui kontak darurat siswa ${contactStudent.fullName}`
      );
      showToast('Kontak Darurat Diperbarui', contactStudent.fullName);
      setContactStudent(null);
      await onReload();
    } catch {
      showToast('Gagal Memperbarui Kontak', 'Pastikan akun Anda tertaut dengan data siswa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleConsent = async (st: Student, consentType: string, nextValue: boolean) => {
    const existing = consents.find((c) => c.studentId === st.id && c.consentType === consentType);
    try {
      await saveDocument(
        'parental_consents',
        {
          studentId: st.id,
          studentName: st.fullName,
          parentUid: st.parentUid || user.uid,
          parentName: user.displayName,
          consentType,
          approved: nextValue,
          emergencyContact: st.emergencyContact || '',
        },
        user,
        existing?.id,
        `Memperbarui persetujuan ${consentType} untuk ${st.fullName}`
      );
      showToast('Persetujuan Disimpan', `${consentType}: ${nextValue ? 'Disetujui' : 'Dicabut'}`);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan Persetujuan', 'Silakan coba lagi.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portal Orang Tua / Wali"
        description="Akses pribadi untuk memantau kunjungan UKS ananda, memperbarui kontak darurat, dan mengelola persetujuan layanan kesehatan sekolah."
      />

      {myChildren.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Anak Tertaut"
          description={`Untuk menghubungkan akun Anda dengan data siswa, sampaikan UID akun (${user.uid}) atau email (${user.email}) kepada Admin SD Islam Al Ikhlas.`}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myChildren.map((child) => {
              const p3kConsent = consents.find(
                (c) => c.studentId === child.id && c.consentType === 'Pertolongan Pertama & Pemeriksaan Dasar'
              );
              const medConsent = consents.find(
                (c) => c.studentId === child.id && c.consentType === 'Pemberian Obat Sesuai Kebijakan Sekolah'
              );
              return (
                <div key={child.id} className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#243B64]">{child.fullName}</h3>
                      <p className="text-xs text-[#646A74]">NIS {child.nis} · Kelas {child.className}</p>
                    </div>
                    <HeartHandshake className="w-5 h-5 text-[#C6A66B] shrink-0" />
                  </div>
                  <div className="text-xs text-[#30343B] space-y-1 bg-[#FAF8F4] rounded-lg p-3 border border-[#E2E4E8]">
                    <p className="flex items-center gap-2"><PhoneCall className="w-3.5 h-3.5 text-[#243B64]" /> WhatsApp Wali: <span className="tabular-nums">{child.parentPhone}</span></p>
                    <p>Kontak Darurat: {child.emergencyContact || '-'}</p>
                  </div>

                  {/* Consent Toggles */}
                  <div className="space-y-2 pt-2 border-t border-[#E2E4E8]">
                    <p className="text-xs font-semibold text-[#243B64] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#C6A66B]" /> Persetujuan Layanan UKS
                    </p>
                    <label className="flex items-center justify-between gap-3 text-xs text-[#30343B] cursor-pointer py-1">
                      <span>Pertolongan pertama & pemeriksaan dasar</span>
                      <input
                        type="checkbox"
                        checked={Boolean(p3kConsent?.approved)}
                        onChange={(e) => handleToggleConsent(child, 'Pertolongan Pertama & Pemeriksaan Dasar', e.target.checked)}
                        className="w-4 h-4 accent-[#243B64]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 text-xs text-[#30343B] cursor-pointer py-1">
                      <span>Pemberian obat sesuai kebijakan & konfirmasi</span>
                      <input
                        type="checkbox"
                        checked={Boolean(medConsent?.approved)}
                        onChange={(e) => handleToggleConsent(child, 'Pemberian Obat Sesuai Kebijakan Sekolah', e.target.checked)}
                        className="w-4 h-4 accent-[#243B64]"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setContactStudent(child);
                      setParentPhone(child.parentPhone);
                      setEmergencyContact(child.emergencyContact || '');
                    }}
                    className={btnSecondaryClass}
                  >
                    Perbarui Kontak Darurat
                  </button>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E4E8]">
              <h2 className="text-base font-semibold text-[#243B64]">Riwayat Kunjungan UKS Ananda</h2>
            </div>
            {myVisits.length === 0 ? (
              <p className="text-xs text-[#646A74] py-8 text-center">Belum ada kunjungan UKS tercatat untuk ananda.</p>
            ) : (
              <div className="divide-y divide-[#E2E4E8]">
                {myVisits.map((v) => (
                  <div key={v.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#243B64]">{v.studentName} · {v.complaintCategory}</p>
                      <p className="text-xs text-[#646A74] tabular-nums">{formatIndonesianDate(v.visitDate)} pukul {v.checkInTime} WIB</p>
                      {v.actionNotes && <p className="text-xs text-[#30343B]">Tindak lanjut: {v.actionNotes}</p>}
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={Boolean(contactStudent)} onClose={() => setContactStudent(null)} title="Perbarui Kontak Darurat" maxWidth="max-w-md">
        <form onSubmit={handleUpdateContact} className="space-y-4">
          <Field label="Nomor WhatsApp Orang Tua" required>
            <input className={inputClassName} value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} required />
          </Field>
          <Field label="Kontak Darurat Cadangan">
            <input className={inputClassName} value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setContactStudent(null)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Kontak</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
