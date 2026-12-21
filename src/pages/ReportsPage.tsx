import { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import {
  HealthMeasurement,
  HealthScreening,
  InventoryTransaction,
  MedicationInventory,
  SystemSettings,
  UksActivity,
  UksVisit,
  UserRole,
  formatIndonesianDate,
  isExpired,
  isNearExpiry,
} from '../types/uks';
import { exportToCsv, exportToExcel, exportToPdf } from '../lib/exportUtils';
import { PageHeader, btnPrimaryClass, btnSecondaryClass, inputClassName } from '../components/ui/Primitives';
import { useToast } from '../components/ToastContext';

type ReportType = 'kunjungan' | 'pemeriksaan' | 'inventaris' | 'program';

export function ReportsPage({
  activeRole,
  visits,
  measurements,
  screenings,
  inventory,
  transactions,
  activities,
  settings,
}: {
  activeRole: UserRole;
  visits: UksVisit[];
  measurements: HealthMeasurement[];
  screenings: HealthScreening[];
  inventory: MedicationInventory[];
  transactions: InventoryTransaction[];
  activities: UksActivity[];
  settings: SystemSettings;
}) {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState<ReportType>('kunjungan');
  const [monthFilter, setMonthFilter] = useState('');
  const canExportIndividual = activeRole === 'admin' || activeRole === 'petugas_uks';
  const [aggregateOnly, setAggregateOnly] = useState(!canExportIndividual);

  const reportPayload = useMemo(() => {
    const periodLabel = monthFilter ? `Bulan ${monthFilter}` : `Semua Periode (TA ${settings.academicYear})`;

    if (reportType === 'kunjungan') {
      const data = monthFilter ? visits.filter((v) => v.visitDate.startsWith(monthFilter)) : visits;
      if (aggregateOnly || !canExportIndividual) {
        const grouped = new Map<string, { total: number; selesai: number; rujuk: number }>();
        data.forEach((v) => {
          const cur = grouped.get(v.complaintCategory) || { total: 0, selesai: 0, rujuk: 0 };
          cur.total += 1;
          if (v.status === 'Selesai') cur.selesai += 1;
          if (v.status === 'Dirujuk') cur.rujuk += 1;
          grouped.set(v.complaintCategory, cur);
        });
        return {
          title: 'Laporan Rekapitulasi Kunjungan UKS (Agregat)',
          filename: `laporan-kunjungan-agregat-${settings.academicYear.replace('/', '-')}`,
          period: periodLabel,
          privacyNote: 'Laporan umum sekolah tanpa menyertakan identitas atau detail medis pribadi siswa.',
          columns: ['Kategori Keluhan', 'Jumlah Kunjungan', 'Selesai', 'Dirujuk'],
          rows: Array.from(grouped.entries()).map(([cat, g]) => [cat, g.total, g.selesai, g.rujuk]),
        };
      }
      return {
        title: 'Laporan Pelayanan Kunjungan UKS (Internal)',
        filename: `laporan-kunjungan-uks-${monthFilter || 'semua'}`,
        period: periodLabel,
        privacyNote: 'Dokumen internal terbatas untuk Admin dan Petugas UKS.',
        columns: ['Tanggal', 'Jam', 'Siswa', 'Kelas', 'Keluhan', 'Tindakan', 'Status', 'Petugas'],
        rows: data.map((v) => [
          formatIndonesianDate(v.visitDate),
          v.checkInTime,
          v.studentName,
          v.className,
          v.complaintCategory,
          (v.actions || []).join('; ') || '-',
          v.status,
          v.staffName,
        ]),
      };
    }

    if (reportType === 'pemeriksaan') {
      const sc = monthFilter ? screenings.filter((s) => s.screeningDate.startsWith(monthFilter)) : screenings;
      const ms = monthFilter ? measurements.filter((m) => m.measuredDate.startsWith(monthFilter)) : measurements;
      if (aggregateOnly || !canExportIndividual) {
        const map = new Map<string, number>();
        sc.forEach((s) => map.set(s.category, (map.get(s.category) || 0) + 1));
        return {
          title: 'Laporan Pemeriksaan Kesehatan Berkala (Agregat)',
          filename: 'laporan-pemeriksaan-agregat',
          period: periodLabel,
          privacyNote: `Total pengukuran antropometri tercatat: ${ms.length} data. Tanpa identitas pribadi siswa.`,
          columns: ['Kategori Pemeriksaan', 'Jumlah Pemeriksaan'],
          rows: Array.from(map.entries()).map(([k, v]) => [k, v]),
        };
      }
      return {
        title: 'Laporan Pemeriksaan Kesehatan Berkala',
        filename: 'laporan-pemeriksaan-uks',
        period: periodLabel,
        privacyNote: 'Bukan diagnosis medis. Data internal UKS.',
        columns: ['Tanggal', 'Kegiatan', 'Kategori', 'Siswa', 'Kelas', 'Hasil Pengamatan', 'Tindak Lanjut'],
        rows: sc.map((s) => [
          formatIndonesianDate(s.screeningDate),
          s.activityName,
          s.category,
          s.studentName,
          s.className || '-',
          s.observationResult,
          s.followUpRecommendation || '-',
        ]),
      };
    }

    if (reportType === 'inventaris') {
      return {
        title: 'Laporan Persediaan Obat & Perlengkapan P3K',
        filename: 'laporan-inventaris-uks',
        period: periodLabel,
        privacyNote: `Total mutasi tercatat dalam riwayat transaksi: ${transactions.length} transaksi.`,
        columns: ['Nama Barang', 'Jenis', 'Kategori', 'Stok', 'Min', 'Satuan', 'Kedaluwarsa', 'Status'],
        rows: inventory
          .filter((i) => !i.archived)
          .map((i) => [
            i.name,
            i.itemType,
            i.category,
            i.stock,
            i.minStock,
            i.unit,
            i.expiryDate ? formatIndonesianDate(i.expiryDate) : '-',
            isExpired(i.expiryDate)
              ? 'Kedaluwarsa'
              : isNearExpiry(i.expiryDate)
              ? 'Mendekati ED'
              : i.stock <= i.minStock
              ? 'Stok Menipis'
              : 'Aman',
          ]),
      };
    }

    const acts = monthFilter ? activities.filter((a) => a.activityDate.startsWith(monthFilter)) : activities;
    return {
      title: 'Laporan Program & Kegiatan UKS',
      filename: 'laporan-program-uks',
      period: periodLabel,
      privacyNote: 'Rekapitulasi pelaksanaan dan evaluasi kegiatan UKS sekolah.',
      columns: ['Tanggal', 'Nama Kegiatan', 'Kategori', 'Lokasi', 'Peserta', 'Penanggung Jawab', 'Status'],
      rows: acts.map((a) => [
        formatIndonesianDate(a.activityDate),
        a.title,
        a.category,
        a.location,
        a.participantCount ?? 0,
        a.personInCharge,
        a.status,
      ]),
    };
  }, [reportType, monthFilter, aggregateOnly, canExportIndividual, visits, screenings, measurements, inventory, transactions, activities, settings]);

  const handleExport = (kind: 'pdf' | 'xlsx' | 'csv') => {
    try {
      if (kind === 'pdf') {
        exportToPdf({ ...reportPayload, settings, includeSignatures: true });
      } else if (kind === 'xlsx') {
        exportToExcel({ ...reportPayload, settings });
      } else {
        exportToCsv(reportPayload);
      }
      showToast('Laporan Diunduh', `File ${kind.toUpperCase()} berhasil dibuat.`);
    } catch {
      showToast('Gagal Ekspor', 'Terjadi kendala saat menyiapkan file laporan.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan & Rekapitulasi UKS"
        description="Susun dan ekspor laporan resmi dengan kop SD Islam Al Ikhlas, periode, tanggal pembuatan, serta kolom tanda tangan."
        actions={
          <>
            <button type="button" onClick={() => handleExport('csv')} className={btnSecondaryClass}>
              <FileDown className="w-4 h-4" />
              CSV
            </button>
            <button type="button" onClick={() => handleExport('xlsx')} className={btnSecondaryClass}>
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
            <button type="button" onClick={() => handleExport('pdf')} className={btnPrimaryClass}>
              <FileText className="w-4 h-4" />
              Ekspor PDF
            </button>
          </>
        }
      />

      {/* Controls */}
      <div className="bg-white border border-[#E2E4E8] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2F3F5] rounded-lg">
          {([
            ['kunjungan', 'Kunjungan UKS'],
            ['pemeriksaan', 'Pemeriksaan'],
            ['inventaris', 'Inventaris P3K'],
            ['program', 'Program UKS'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReportType(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                reportType === key ? 'bg-[#243B64] text-white' : 'text-[#646A74] hover:text-[#243B64]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className={`${inputClassName} w-auto`}
            aria-label="Filter bulan"
          />
          {canExportIndividual && (reportType === 'kunjungan' || reportType === 'pemeriksaan') && (
            <label className="flex items-center gap-2 text-xs text-[#30343B] cursor-pointer">
              <input
                type="checkbox"
                checked={aggregateOnly}
                onChange={(e) => setAggregateOnly(e.target.checked)}
                className="w-4 h-4 accent-[#243B64]"
              />
              Mode agregat (tanpa identitas siswa)
            </label>
          )}
        </div>
      </div>

      {/* Live Report Preview */}
      <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
        <div className="px-6 py-5 bg-[#243B64] text-white border-b-4 border-[#C6A66B]">
          <p className="text-[11px] text-[#E5D5B5] tracking-wider font-medium">UNIT KESEHATAN SEKOLAH</p>
          <h2 className="font-display text-lg font-semibold text-white mt-0.5">{settings.schoolName}</h2>
          <p className="text-xs text-[#DCE3EF] mt-1">{reportPayload.title} · {reportPayload.period}</p>
        </div>

        {reportPayload.privacyNote && (
          <div className="px-6 py-2.5 bg-[#FAF5EB] border-b border-[#E5D3AD] text-xs text-[#925808]">
            {reportPayload.privacyNote}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
              <tr>
                {reportPayload.columns.map((col) => (
                  <th key={col} className="px-5 py-3 whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E4E8]">
              {reportPayload.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportPayload.columns.length} className="px-5 py-10 text-center text-xs text-[#646A74]">
                    Tidak ada data pada filter periode yang dipilih.
                  </td>
                </tr>
              ) : (
                reportPayload.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#FAF9F6]">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-5 py-3 text-xs text-[#30343B] tabular-nums">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Signature Preview */}
        <div className="px-6 py-6 border-t border-[#E2E4E8] grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-[#30343B]">
          <div>
            <p className="text-[#646A74]">Mengetahui, Kepala Sekolah</p>
            <p className="font-semibold text-[#243B64] mt-10">{settings.principalName || 'Kepala Sekolah'}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-[#646A74]">Koordinator / Petugas UKS</p>
            <p className="font-semibold text-[#243B64] mt-10">{settings.uksCoordinatorName || 'Petugas UKS'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
