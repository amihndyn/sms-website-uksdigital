import { useMemo, useState } from 'react';
import { Plus, Ruler, Stethoscope } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  AppUser,
  HealthMeasurement,
  HealthScreening,
  Student,
  SystemSettings,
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
  btnPrimaryClass,
  btnSecondaryClass,
  inputClassName,
} from '../components/ui/Primitives';
import { useToast } from '../components/ToastContext';

export function HealthMonitoringPage({
  user,
  activeRole,
  students,
  measurements,
  screenings,
  settings,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  students: Student[];
  measurements: HealthMeasurement[];
  screenings: HealthScreening[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'antropometri' | 'berkala'>('antropometri');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [mModalOpen, setMModalOpen] = useState(false);
  const [sModalOpen, setSModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canWrite = activeRole === 'admin' || activeRole === 'petugas_uks';
  const canSeeIdentity = activeRole === 'admin' || activeRole === 'petugas_uks';

  const [mForm, setMForm] = useState({
    studentId: students[0]?.id || '',
    measuredDate: getJakartaDateString(),
    ageMonths: '96',
    weightKg: '',
    heightCm: '',
    examinerName: user.displayName,
    notes: '',
  });

  const [sForm, setSForm] = useState({
    activityName: '',
    category: (settings.screeningCategories || [])[0] || 'Pemeriksaan gigi dan mulut',
    screeningDate: getJakartaDateString(),
    studentId: students[0]?.id || '',
    examinerName: user.displayName,
    observationResult: '',
    followUpRecommendation: '',
    notes: '',
  });

  const activeStudentChartData = useMemo(() => {
    const targetId = selectedStudentId || students[0]?.id;
    return measurements
      .filter((m) => m.studentId === targetId)
      .sort((a, b) => a.measuredDate.localeCompare(b.measuredDate))
      .map((m) => ({
        tanggal: formatIndonesianDate(m.measuredDate),
        beratKg: m.weightKg,
        tinggiCm: m.heightCm,
      }));
  }, [measurements, selectedStudentId, students]);

  const handleSaveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === mForm.studentId);
    const weight = Number(mForm.weightKg);
    const height = Number(mForm.heightCm);
    const age = Number(mForm.ageMonths);
    if (!st || !weight || !height) {
      showToast('Data Belum Lengkap', 'Isi berat badan dan tinggi badan dengan benar.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        'health_measurements',
        {
          studentId: st.id,
          studentName: st.fullName,
          className: st.className,
          gender: st.gender,
          measuredDate: mForm.measuredDate,
          ageMonths: Number.isFinite(age) && age > 0 ? age : undefined,
          weightKg: weight,
          heightCm: height,
          examinerName: mForm.examinerName.trim() || user.displayName,
          notes: mForm.notes.trim(),
          createdByUid: user.uid,
          parentUid: st.parentUid || undefined,
        },
        user,
        undefined,
        `Mencatat antropometri ${st.fullName} (${weight} kg / ${height} cm)`
      );
      showToast('Pengukuran Tersimpan', `Perkembangan ${st.fullName} telah tercatat.`);
      setMModalOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa nilai angka yang dimasukkan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScreening = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === sForm.studentId);
    if (!st || !sForm.activityName.trim() || !sForm.observationResult.trim()) {
      showToast('Data Belum Lengkap', 'Isi nama kegiatan, siswa, dan hasil pengamatan.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        'health_screenings',
        {
          activityName: sForm.activityName.trim(),
          category: sForm.category,
          screeningDate: sForm.screeningDate,
          studentId: st.id,
          studentName: st.fullName,
          className: st.className,
          examinerName: sForm.examinerName.trim() || user.displayName,
          observationResult: sForm.observationResult.trim(),
          followUpRecommendation: sForm.followUpRecommendation.trim(),
          notes: sForm.notes.trim(),
          createdByUid: user.uid,
          parentUid: st.parentUid || undefined,
        },
        user,
        undefined,
        `Mencatat skrining berkala ${sForm.category} untuk ${st.fullName}`
      );
      showToast('Pemeriksaan Tersimpan', `Hasil skrining ${st.fullName} berhasil dicatat.`);
      setSModalOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa hak akses atau kelengkapan formulir.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pemeriksaan & Pemantauan Kesehatan"
        description="Dokumentasikan pertumbuhan tinggi & berat badan siswa serta hasil pemeriksaan kesehatan berkala."
        actions={
          canWrite && (
            <>
              {tab === 'antropometri' ? (
                <button type="button" onClick={() => setMModalOpen(true)} className={btnPrimaryClass}>
                  <Plus className="w-4 h-4" />
                  Catat Antropometri
                </button>
              ) : (
                <button type="button" onClick={() => setSModalOpen(true)} className={btnPrimaryClass}>
                  <Plus className="w-4 h-4" />
                  Catat Pemeriksaan Berkala
                </button>
              )}
            </>
          )
        }
      />

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E4E8] rounded-xl">
        <button
          type="button"
          onClick={() => setTab('antropometri')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'antropometri' ? 'bg-[#243B64] text-white' : 'text-[#646A74] hover:text-[#243B64]'
          }`}
        >
          <Ruler className="w-4 h-4" />
          Antropometri & Grafik Pertumbuhan
        </button>
        <button
          type="button"
          onClick={() => setTab('berkala')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'berkala' ? 'bg-[#243B64] text-white' : 'text-[#646A74] hover:text-[#243B64]'
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          Pemeriksaan Berkala
        </button>
      </div>

      {/* Growth & non-diagnostic notice */}
      <div className="bg-[#FAF5EB] border border-[#E5D3AD] rounded-xl px-4 py-3 text-xs text-[#30343B] leading-relaxed">
        <strong className="text-[#243B64]">Catatan Pemantauan Anak:</strong> Sistem menampilkan
        tren berat badan dan tinggi badan dari waktu ke waktu tanpa mengkategorikan status gizi
        menggunakan BMI dewasa ataupun diagnosis medis otomatis. Interpretasi indikator pertumbuhan
        anak harus mengacu pada standar WHO/Kemenkes sesuai usia dan jenis kelamin oleh tenaga kesehatan.
      </div>

      {tab === 'antropometri' ? (
        <div className="space-y-5">
          {canSeeIdentity && students.length > 0 && (
            <div className="bg-white border border-[#E2E4E8] rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#243B64]">Grafik Perkembangan Siswa</h2>
                  <p className="text-xs text-[#646A74]">Pilih siswa untuk melihat tren berat badan (kg) dan tinggi badan (cm).</p>
                </div>
                <select
                  value={selectedStudentId || students[0]?.id || ''}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className={`${inputClassName} sm:w-64`}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>
                  ))}
                </select>
              </div>
              {activeStudentChartData.length === 0 ? (
                <p className="text-xs text-[#646A74] py-8 text-center">Belum ada riwayat pengukuran untuk siswa ini.</p>
              ) : (
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activeStudentChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF1" />
                      <XAxis dataKey="tanggal" tick={{ fontSize: 11, fill: '#646A74' }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#243B64' }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#9E7E42' }} />
                      <Tooltip />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="beratKg" name="Berat Badan (kg)" stroke="#243B64" strokeWidth={2.5} dot={{ r: 4 }} />
                      <Line yAxisId="right" type="monotone" dataKey="tinggiCm" name="Tinggi Badan (cm)" stroke="#C6A66B" strokeWidth={2.5} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {measurements.length === 0 ? (
            <EmptyState
              title="Belum Ada Catatan Antropometri"
              description="Catat berat badan dan tinggi badan siswa secara berkala untuk memantau pertumbuhannya."
            />
          ) : (
            <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                    <tr>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Siswa</th>
                      <th className="px-4 py-3">Kelas</th>
                      <th className="px-4 py-3 text-right">Usia (bln)</th>
                      <th className="px-4 py-3 text-right">Berat (kg)</th>
                      <th className="px-4 py-3 text-right">Tinggi (cm)</th>
                      <th className="px-4 py-3">Pemeriksa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E4E8]">
                    {[...measurements]
                      .sort((a, b) => b.measuredDate.localeCompare(a.measuredDate))
                      .map((m, idx) => (
                        <tr key={m.id} className="hover:bg-[#FAF9F6]">
                          <td className="px-5 py-3.5 text-[#646A74] tabular-nums whitespace-nowrap">{formatIndonesianDate(m.measuredDate)}</td>
                          <td className="px-4 py-3.5 font-medium text-[#243B64] whitespace-nowrap">
                            {canSeeIdentity ? m.studentName : `Siswa #${idx + 1} (Anonim)`}
                          </td>
                          <td className="px-4 py-3.5">{m.className}</td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#646A74]">{m.ageMonths ?? '-'}</td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-medium text-[#243B64]">{m.weightKg.toFixed(1)}</td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-medium text-[#9E7E42]">{m.heightCm.toFixed(1)}</td>
                          <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">{m.examinerName}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {screenings.length === 0 ? (
            <EmptyState
              title="Belum Ada Pemeriksaan Berkala"
              description="Dokumentasikan hasil pemeriksaan mata, telinga, gigi & mulut, kebersihan diri, dan kondisi umum."
            />
          ) : (
            <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                    <tr>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Kegiatan</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Siswa</th>
                      <th className="px-4 py-3">Hasil Pengamatan</th>
                      <th className="px-4 py-3">Rekomendasi Tindak Lanjut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E4E8]">
                    {[...screenings]
                      .sort((a, b) => b.screeningDate.localeCompare(a.screeningDate))
                      .map((sc, idx) => (
                        <tr key={sc.id} className="hover:bg-[#FAF9F6]">
                          <td className="px-5 py-3.5 text-[#646A74] tabular-nums whitespace-nowrap">{formatIndonesianDate(sc.screeningDate)}</td>
                          <td className="px-4 py-3.5 font-medium text-[#243B64]">{sc.activityName}</td>
                          <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">{sc.category}</td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {canSeeIdentity ? `${sc.studentName} (${sc.className || '-'})` : `Siswa #${idx + 1} (${sc.className || '-'})`}
                          </td>
                          <td className="px-4 py-3.5 text-[#30343B]">{sc.observationResult}</td>
                          <td className="px-4 py-3.5 text-[#646A74]">{sc.followUpRecommendation || '-'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Anthropometry Modal */}
      <Modal open={mModalOpen} onClose={() => setMModalOpen(false)} title="Catat Pemeriksaan Antropometri" maxWidth="max-w-lg">
        <form onSubmit={handleSaveMeasurement} className="space-y-4">
          <Field label="Siswa" required>
            <select className={inputClassName} value={mForm.studentId} onChange={(e) => setMForm({ ...mForm, studentId: e.target.value })} required>
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tanggal Pemeriksaan" required>
              <input type="date" className={inputClassName} value={mForm.measuredDate} onChange={(e) => setMForm({ ...mForm, measuredDate: e.target.value })} required />
            </Field>
            <Field label="Usia Saat Diperiksa (Bulan)">
              <input type="number" className={inputClassName} value={mForm.ageMonths} onChange={(e) => setMForm({ ...mForm, ageMonths: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Berat Badan (kg)" required>
              <input type="number" step="0.1" className={inputClassName} value={mForm.weightKg} onChange={(e) => setMForm({ ...mForm, weightKg: e.target.value })} required placeholder="24.5" />
            </Field>
            <Field label="Tinggi Badan (cm)" required>
              <input type="number" step="0.1" className={inputClassName} value={mForm.heightCm} onChange={(e) => setMForm({ ...mForm, heightCm: e.target.value })} required placeholder="125.0" />
            </Field>
          </div>
          <Field label="Petugas Pemeriksa" required>
            <input className={inputClassName} value={mForm.examinerName} onChange={(e) => setMForm({ ...mForm, examinerName: e.target.value })} required />
          </Field>
          <Field label="Catatan Tambahan">
            <textarea rows={2} className={inputClassName} value={mForm.notes} onChange={(e) => setMForm({ ...mForm, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMModalOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Pengukuran</button>
          </div>
        </form>
      </Modal>

      {/* Periodic Screening Modal */}
      <Modal open={sModalOpen} onClose={() => setSModalOpen(false)} title="Catat Pemeriksaan Kesehatan Berkala" maxWidth="max-w-lg">
        <form onSubmit={handleSaveScreening} className="space-y-4">
          <Field label="Nama Kegiatan" required>
            <input className={inputClassName} value={sForm.activityName} onChange={(e) => setSForm({ ...sForm, activityName: e.target.value })} required placeholder="Contoh: Pemeriksaan Gigi Semester Genap" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kategori" required>
              <select className={inputClassName} value={sForm.category} onChange={(e) => setSForm({ ...sForm, category: e.target.value })}>
                {(settings.screeningCategories || []).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Tanggal" required>
              <input type="date" className={inputClassName} value={sForm.screeningDate} onChange={(e) => setSForm({ ...sForm, screeningDate: e.target.value })} required />
            </Field>
          </div>
          <Field label="Siswa" required>
            <select className={inputClassName} value={sForm.studentId} onChange={(e) => setSForm({ ...sForm, studentId: e.target.value })} required>
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
            </select>
          </Field>
          <Field label="Petugas / Tenaga Pemeriksa" required>
            <input className={inputClassName} value={sForm.examinerName} onChange={(e) => setSForm({ ...sForm, examinerName: e.target.value })} required />
          </Field>
          <Field label="Hasil Pengamatan" required>
            <textarea rows={2} className={inputClassName} value={sForm.observationResult} onChange={(e) => setSForm({ ...sForm, observationResult: e.target.value })} required />
          </Field>
          <Field label="Rekomendasi Tindak Lanjut">
            <textarea rows={2} className={inputClassName} value={sForm.followUpRecommendation} onChange={(e) => setSForm({ ...sForm, followUpRecommendation: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSModalOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Hasil</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
