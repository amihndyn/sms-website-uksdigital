import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { SystemSettings, formatIndonesianDate, getJakartaDateString } from '../types/uks';

export interface ExportOptions {
  title: string;
  subtitle?: string;
  period?: string;
  filename: string;
  columns: string[];
  rows: (string | number)[][];
  settings: SystemSettings;
  privacyNote?: string;
  includeSignatures?: boolean;
}

export function exportToCsv({ filename, columns, rows }: Pick<ExportOptions, 'filename' | 'columns' | 'rows'>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [columns.map(escapeCell).join(','), ...rows.map((row) => row.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToExcel({ title, period, filename, columns, rows, settings }: ExportOptions): void {
  const headerRows = [
    [`${settings.schoolName.toUpperCase()} — UNIT KESEHATAN SEKOLAH (UKS DIGITAL)`],
    [settings.address || ''],
    [title],
    [`Periode: ${period || '-'} | Tanggal Dibuat: ${formatIndonesianDate(getJakartaDateString())}`],
    [],
    columns,
    ...rows,
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(headerRows);
  worksheet['!cols'] = columns.map((col, idx) => {
    const maxLen = Math.max(
      col.length,
      ...rows.map((r) => String(r[idx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan UKS');
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToPdf({
  title,
  subtitle,
  period,
  filename,
  columns,
  rows,
  settings,
  privacyNote,
  includeSignatures = true,
}: ExportOptions): void {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Letterhead banner in Navy Blue #243B64 + Muted Gold #C6A66B line
  doc.setFillColor(36, 59, 100);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(198, 166, 107);
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`UNIT KESEHATAN SEKOLAH — ${settings.schoolName.toUpperCase()}`, 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${settings.address || 'SD Islam Al Ikhlas'}  |  Telp: ${settings.phone || '-'}`, 14, 18.5);
  doc.text(`Jam Layanan: ${settings.operatingHours}`, 14, 23.5);

  // Report title & metadata
  doc.setTextColor(48, 52, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 14, 39);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 106, 116);
  const metaLine = [
    subtitle || '',
    period ? `Periode: ${period}` : '',
    `Dicetak: ${formatIndonesianDate(getJakartaDateString())} (WIB)`,
  ]
    .filter(Boolean)
    .join('  •  ');
  doc.text(metaLine, 14, 45);

  if (privacyNote) {
    doc.setFontSize(8);
    doc.setTextColor(146, 88, 8);
    doc.text(privacyNote, 14, 50.5);
  }

  autoTable(doc, {
    startY: privacyNote ? 54 : 50,
    head: [columns],
    body: rows.length > 0 ? rows : [columns.map((_, idx) => (idx === 0 ? 'Tidak ada data pada periode ini.' : ''))],
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [48, 52, 59],
      lineColor: [226, 228, 232],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [36, 59, 100],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [245, 240, 230],
    },
    margin: { left: 14, right: 14 },
  });

  if (includeSignatures) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 120;
    const sigY = Math.min(finalY + 14, doc.internal.pageSize.getHeight() - 42);
    doc.setTextColor(48, 52, 59);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Mengetahui,', 20, sigY);
    doc.text('Kepala Sekolah', 20, sigY + 5);
    doc.text(`Jakarta, ${formatIndonesianDate(getJakartaDateString())}`, pageWidth - 78, sigY);
    doc.text('Koordinator / Petugas UKS', pageWidth - 78, sigY + 5);

    doc.setFont('helvetica', 'bold');
    doc.text(settings.principalName || 'Kepala Sekolah', 20, sigY + 26);
    doc.text(settings.uksCoordinatorName || 'Petugas UKS', pageWidth - 78, sigY + 26);
  }

  // Footer disclaimer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 126, 136);
    doc.text(
      `Dokumen administrasi UKS ${settings.schoolName} — Bukan rekam diagnosis medis. Halaman ${i} dari ${pageCount}`,
      14,
      doc.internal.pageSize.getHeight() - 8
    );
  }

  doc.save(`${filename}.pdf`);
}
