import { useMemo, useState } from 'react';
import { Plus, ArrowUpDown, Archive, AlertTriangle, Pill } from 'lucide-react';
import {
  AppUser,
  InventoryTransaction,
  MedicationAdministration,
  MedicationInventory,
  Student,
  SystemSettings,
  UserRole,
  formatIndonesianDate,
  getJakartaDateString,
  getJakartaTimeString,
  isExpired,
  isNearExpiry,
} from '../types/uks';
import { recordStockMovement, saveDocument, updateDocumentFields } from '../lib/firestoreService';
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

export function InventoryPage({
  user,
  activeRole,
  items,
  transactions,
  administrations,
  students,
  settings,
  onReload,
}: {
  user: AppUser;
  activeRole: UserRole;
  items: MedicationInventory[];
  transactions: InventoryTransaction[];
  administrations: MedicationAdministration[];
  students: Student[];
  settings: SystemSettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'stok' | 'riwayat' | 'pemberian'>('stok');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MedicationInventory | null>(null);
  const [stockItem, setStockItem] = useState<MedicationInventory | null>(null);
  const [medAdminOpen, setMedAdminOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canWrite = activeRole === 'admin' || activeRole === 'petugas_uks';

  const [form, setForm] = useState({
    name: '',
    category: 'Pembalut Luka',
    itemType: 'Perlengkapan P3K' as 'Obat' | 'Perlengkapan P3K',
    dosageForm: '',
    stock: '0',
    minStock: String(settings.defaultMinStock ?? 10),
    unit: 'pak',
    expiryDate: '',
    receivedDate: getJakartaDateString(),
    source: '',
    storageLocation: 'Lemari P3K',
    notes: '',
  });

  const [stockForm, setStockForm] = useState({
    type: 'masuk' as 'masuk' | 'keluar' | 'penyesuaian',
    quantity: '1',
    reason: '',
  });

  const [adminForm, setAdminForm] = useState({
    studentId: students[0]?.id || '',
    itemId: '',
    givenAt: `${getJakartaDateString()} ${getJakartaTimeString()}`,
    approvedRule: '',
    basis: 'Kebijakan sekolah & persetujuan orang tua/wali',
    parentConsentStatus: 'Disetujui' as MedicationAdministration['parentConsentStatus'],
    followUpNotes: '',
  });

  const activeItems = useMemo(
    () => items.filter((i) => !i.archived && (typeFilter === 'ALL' || i.itemType === typeFilter)),
    [items, typeFilter]
  );

  const openAddItem = () => {
    setEditingItem(null);
    setForm({
      name: '',
      category: 'Pembalut Luka',
      itemType: 'Perlengkapan P3K',
      dosageForm: '',
      stock: '0',
      minStock: String(settings.defaultMinStock ?? 10),
      unit: 'pak',
      expiryDate: '',
      receivedDate: getJakartaDateString(),
      source: '',
      storageLocation: 'Lemari P3K',
      notes: '',
    });
    setItemModalOpen(true);
  };

  const openEditItem = (item: MedicationInventory) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      itemType: item.itemType,
      dosageForm: item.dosageForm || '',
      stock: String(item.stock),
      minStock: String(item.minStock),
      unit: item.unit,
      expiryDate: item.expiryDate || '',
      receivedDate: item.receivedDate || '',
      source: item.source || '',
      storageLocation: item.storageLocation || '',
      notes: item.notes || '',
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await saveDocument(
        'medication_inventory',
        {
          name: form.name.trim(),
          category: form.category.trim(),
          itemType: form.itemType,
          dosageForm: form.dosageForm.trim(),
          stock: Math.max(0, Number(form.stock) || 0),
          minStock: Math.max(0, Number(form.minStock) || 0),
          unit: form.unit.trim() || 'unit',
          expiryDate: form.expiryDate || undefined,
          receivedDate: form.receivedDate || undefined,
          source: form.source.trim(),
          storageLocation: form.storageLocation.trim(),
          notes: form.notes.trim(),
          archived: false,
        },
        user,
        editingItem?.id,
        `${editingItem ? 'Memperbarui' : 'Menambah'} barang inventaris ${form.name}`
      );
      showToast('Inventaris Disimpan', form.name);
      setItemModalOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Menyimpan', 'Periksa data barang dan hak akses Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockItem || !stockForm.reason.trim()) return;
    const qty = Math.max(0, Number(stockForm.quantity) || 0);
    setSaving(true);
    try {
      const next = await recordStockMovement(stockItem, stockForm.type, qty, stockForm.reason.trim(), user);
      showToast('Mutasi Stok Tercatat', `Stok ${stockItem.name} sekarang ${next} ${stockItem.unit}.`);
      setStockItem(null);
      await onReload();
    } catch {
      showToast('Gagal Mencatat Mutasi', 'Terjadi kesalahan saat menyimpan transaksi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (item: MedicationInventory) => {
    try {
      await updateDocumentFields('medication_inventory', item.id, { archived: true }, user, `Mengarsipkan barang ${item.name}`);
      showToast('Barang Diarsipkan', item.name, 'info');
      await onReload();
    } catch {
      showToast('Gagal Mengarsipkan', 'Periksa hak akses Anda.', 'error');
    }
  };

  const handleSaveMedAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === adminForm.studentId);
    const inv = items.find((i) => i.id === adminForm.itemId);
    if (!st || !inv || !adminForm.approvedRule.trim()) {
      showToast('Lengkapi Data', 'Pilih siswa, obat, dan aturan pemberian yang disetujui.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await saveDocument(
        'medication_administrations',
        {
          studentId: st.id,
          studentName: st.fullName,
          className: st.className,
          itemId: inv.id,
          itemName: inv.name,
          givenAt: adminForm.givenAt,
          approvedRule: adminForm.approvedRule.trim(),
          basis: adminForm.basis.trim(),
          staffUid: user.uid,
          staffName: user.displayName,
          parentConsentStatus: adminForm.parentConsentStatus,
          followUpNotes: adminForm.followUpNotes.trim(),
          parentUid: st.parentUid || undefined,
        },
        user,
        undefined,
        `Mencatat pemberian obat ${inv.name} untuk ${st.fullName}`
      );
      await recordStockMovement(inv, 'keluar', 1, `Pencatatan penggunaan sesuai kebijakan untuk ${st.fullName}`, user);
      showToast('Penggunaan Tercatat', `Catatan pemberian untuk ${st.fullName} tersimpan.`);
      setMedAdminOpen(false);
      await onReload();
    } catch {
      showToast('Gagal Mencatat', 'Periksa kelengkapan data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Obat & Perlengkapan P3K"
        description="Kelola persediaan, pantau stok minimum & tanggal kedaluwarsa, serta catat riwayat keluar masuk dan penggunaan sesuai kebijakan sekolah."
        actions={
          canWrite && (
            <>
              <button
                type="button"
                onClick={() => {
                  const firstMed = items.find((i) => !i.archived && i.itemType === 'Obat') || items[0];
                  setAdminForm({
                    studentId: students[0]?.id || '',
                    itemId: firstMed?.id || '',
                    givenAt: `${getJakartaDateString()} ${getJakartaTimeString()}`,
                    approvedRule: '',
                    basis: 'Kebijakan sekolah & persetujuan orang tua/wali',
                    parentConsentStatus: 'Disetujui',
                    followUpNotes: '',
                  });
                  setMedAdminOpen(true);
                }}
                className={btnSecondaryClass}
              >
                <Pill className="w-4 h-4" />
                Catat Penggunaan
              </button>
              <button type="button" onClick={openAddItem} className={btnPrimaryClass}>
                <Plus className="w-4 h-4" />
                Tambah Barang
              </button>
            </>
          )
        }
      />

      {/* Policy Disclaimer */}
      <div className="bg-[#FAF5EB] border border-[#E5D3AD] rounded-xl px-4 py-3 text-xs text-[#30343B] leading-relaxed">
        <strong className="text-[#243B64]">Penting:</strong> Aplikasi tidak merekomendasikan obat,
        tidak menentukan dosis secara otomatis, dan tidak memberikan resep. Pencatatan pemberian obat
        wajib mengikuti kebijakan sekolah, ketentuan tenaga kesehatan, dan persetujuan orang tua/wali.
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E4E8] rounded-xl">
          {([
            ['stok', 'Daftar Persediaan'],
            ['riwayat', 'Riwayat Mutasi Stok'],
            ['pemberian', 'Log Penggunaan Obat'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === key ? 'bg-[#243B64] text-white' : 'text-[#646A74] hover:text-[#243B64]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'stok' && (
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={`${inputClassName} sm:w-52`}
          >
            <option value="ALL">Semua Kategori</option>
            <option value="Obat">Obat</option>
            <option value="Perlengkapan P3K">Perlengkapan P3K</option>
          </select>
        )}
      </div>

      {tab === 'stok' && (
        activeItems.length === 0 ? (
          <EmptyState title="Persediaan Masih Kosong" description="Tambahkan daftar obat dan perlengkapan P3K UKS sekolah." />
        ) : (
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Nama Barang</th>
                    <th className="px-4 py-3">Jenis / Kategori</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3">Kedaluwarsa</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  {activeItems.map((item) => {
                    const low = item.stock <= item.minStock;
                    const exp = isExpired(item.expiryDate);
                    const nearExp = !exp && isNearExpiry(item.expiryDate);
                    return (
                      <tr key={item.id} className="hover:bg-[#FAF9F6]">
                        <td className="px-5 py-3.5 font-medium text-[#243B64] whitespace-nowrap">
                          {item.name}
                          {item.dosageForm && <span className="block text-xs font-normal text-[#646A74]">{item.dosageForm}</span>}
                        </td>
                        <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">
                          {item.itemType} · {item.category}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                          <span className={`font-semibold ${low ? 'text-[#9E2118]' : 'text-[#243B64]'}`}>{item.stock}</span>{' '}
                          <span className="text-xs text-[#646A74]">{item.unit}</span>
                          <span className="block text-[11px] text-[#8E95A0]">Min: {item.minStock}</span>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums whitespace-nowrap text-xs text-[#646A74]">
                          {item.expiryDate ? formatIndonesianDate(item.expiryDate) : '-'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#646A74] whitespace-nowrap">{item.storageLocation || '-'}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {exp ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E2118] bg-[#FDF0EE] border border-[#EFC7C3] px-2 py-0.5 rounded-md">
                              <AlertTriangle className="w-3 h-3" /> Kedaluwarsa
                            </span>
                          ) : nearExp ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#925808] bg-[#FEF6E6] border border-[#F0D7A7] px-2 py-0.5 rounded-md">
                              Mendekati ED
                            </span>
                          ) : low ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E2118] bg-[#FDF0EE] border border-[#EFC7C3] px-2 py-0.5 rounded-md">
                              Stok Menipis
                            </span>
                          ) : (
                            <StatusBadge status="aktif" />
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {canWrite && (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setStockItem(item);
                                  setStockForm({ type: 'masuk', quantity: '1', reason: '' });
                                }}
                                className="p-2 rounded-lg text-[#243B64] hover:bg-[#EDF1F7] cursor-pointer"
                                title="Stok masuk / keluar"
                              >
                                <ArrowUpDown className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditItem(item)}
                                className="text-xs font-medium text-[#3D5A80] hover:underline px-2 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleArchive(item)}
                                className="p-2 rounded-lg text-[#646A74] hover:bg-[#F2F3F5] cursor-pointer"
                                title="Arsipkan barang"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'riwayat' && (
        transactions.length === 0 ? (
          <EmptyState title="Belum Ada Riwayat Transaksi" description="Setiap penambahan atau pengurangan stok akan tercatat secara otomatis di sini." />
        ) : (
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Barang</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3 text-right">Perubahan</th>
                    <th className="px-4 py-3">Alasan / Keterangan</th>
                    <th className="px-4 py-3">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-5 py-3 font-medium text-[#243B64]">{tx.itemName}</td>
                      <td className="px-4 py-3 capitalize text-[#30343B]">{tx.type}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#646A74]">
                        {tx.previousStock} → <strong className="text-[#243B64]">{tx.newStock}</strong>
                      </td>
                      <td className="px-4 py-3 text-[#30343B]">{tx.reason}</td>
                      <td className="px-4 py-3 text-[#646A74] whitespace-nowrap">{tx.performedByName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'pemberian' && (
        administrations.length === 0 ? (
          <EmptyState title="Belum Ada Log Penggunaan Obat" description="Catat pemberian obat hanya apabila sesuai kebijakan sekolah dan persetujuan yang berlaku." />
        ) : (
          <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                  <tr>
                    <th className="px-5 py-3">Waktu</th>
                    <th className="px-4 py-3">Siswa</th>
                    <th className="px-4 py-3">Nama Obat</th>
                    <th className="px-4 py-3">Aturan yang Disetujui</th>
                    <th className="px-4 py-3">Izin Wali</th>
                    <th className="px-4 py-3">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E8]">
                  {administrations.map((adm) => (
                    <tr key={adm.id}>
                      <td className="px-5 py-3 text-xs tabular-nums text-[#646A74] whitespace-nowrap">{adm.givenAt}</td>
                      <td className="px-4 py-3 font-medium text-[#243B64] whitespace-nowrap">{adm.studentName}</td>
                      <td className="px-4 py-3 text-[#30343B]">{adm.itemName}</td>
                      <td className="px-4 py-3 text-xs text-[#646A74]">{adm.approvedRule}</td>
                      <td className="px-4 py-3 whitespace-nowrap"><StatusBadge status={adm.parentConsentStatus} /></td>
                      <td className="px-4 py-3 text-[#646A74] whitespace-nowrap">{adm.staffName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Add/Edit Item Modal */}
      <Modal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title={editingItem ? 'Edit Barang Inventaris' : 'Tambah Obat / Perlengkapan P3K'} maxWidth="max-w-xl">
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Barang / Obat" required>
              <input className={inputClassName} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Jenis" required>
              <select className={inputClassName} value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value as 'Obat' | 'Perlengkapan P3K' })}>
                <option value="Perlengkapan P3K">Perlengkapan P3K</option>
                <option value="Obat">Obat</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kategori" required>
              <input className={inputClassName} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
            </Field>
            <Field label="Bentuk / Sediaan">
              <input className={inputClassName} value={form.dosageForm} onChange={(e) => setForm({ ...form, dosageForm: e.target.value })} placeholder="Contoh: Box / Botol 60 ml" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Jumlah Stok" required>
              <input type="number" className={inputClassName} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
            </Field>
            <Field label="Stok Minimum" required>
              <input type="number" className={inputClassName} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} required />
            </Field>
            <Field label="Satuan" required>
              <input className={inputClassName} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} required placeholder="pak / botol" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tanggal Kedaluwarsa">
              <input type="date" className={inputClassName} value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
            </Field>
            <Field label="Tanggal Penerimaan">
              <input type="date" className={inputClassName} value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Sumber Pengadaan">
              <input className={inputClassName} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
            </Field>
            <Field label="Lokasi Penyimpanan">
              <input className={inputClassName} value={form.storageLocation} onChange={(e) => setForm({ ...form, storageLocation: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setItemModalOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Barang</button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal open={Boolean(stockItem)} onClose={() => setStockItem(null)} title={`Mutasi Stok: ${stockItem?.name}`} maxWidth="max-w-md">
        <form onSubmit={handleStockSubmit} className="space-y-4">
          <p className="text-xs text-[#646A74]">
            Stok saat ini: <strong className="text-[#243B64] tabular-nums">{stockItem?.stock} {stockItem?.unit}</strong>
          </p>
          <Field label="Jenis Mutasi" required>
            <select className={inputClassName} value={stockForm.type} onChange={(e) => setStockForm({ ...stockForm, type: e.target.value as 'masuk' | 'keluar' | 'penyesuaian' })}>
              <option value="masuk">Stok Masuk (+)</option>
              <option value="keluar">Stok Keluar (-)</option>
              <option value="penyesuaian">Penyesuaian Langsung (=)</option>
            </select>
          </Field>
          <Field label={stockForm.type === 'penyesuaian' ? 'Nilai Stok Akhir' : 'Jumlah'} required>
            <input type="number" min="0" className={inputClassName} value={stockForm.quantity} onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })} required />
          </Field>
          <Field label="Alasan / Keterangan" required>
            <input className={inputClassName} value={stockForm.reason} onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })} required placeholder="Contoh: Pengadaan BOS / Pemakaian P3K" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStockItem(null)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Mutasi</button>
          </div>
        </form>
      </Modal>

      {/* Medication Administration Modal */}
      <Modal open={medAdminOpen} onClose={() => setMedAdminOpen(false)} title="Pencatatan Penggunaan Obat" subtitle="Hanya untuk mencatat pemberian yang sudah disetujui sesuai kebijakan sekolah." maxWidth="max-w-lg">
        <form onSubmit={handleSaveMedAdmin} className="space-y-4">
          <Field label="Siswa" required>
            <select className={inputClassName} value={adminForm.studentId} onChange={(e) => setAdminForm({ ...adminForm, studentId: e.target.value })} required>
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
            </select>
          </Field>
          <Field label="Barang / Obat" required>
            <select className={inputClassName} value={adminForm.itemId} onChange={(e) => setAdminForm({ ...adminForm, itemId: e.target.value })} required>
              <option value="">-- Pilih dari Inventaris --</option>
              {items.filter((i) => !i.archived).map((i) => <option key={i.id} value={i.id}>{i.name} (Stok: {i.stock} {i.unit})</option>)}
            </select>
          </Field>
          <Field label="Jumlah / Aturan yang Telah Disetujui" required>
            <input className={inputClassName} value={adminForm.approvedRule} onChange={(e) => setAdminForm({ ...adminForm, approvedRule: e.target.value })} required placeholder="Sesuai label produk / arahan orang tua / nakes" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Dasar Pemberian" required>
              <input className={inputClassName} value={adminForm.basis} onChange={(e) => setAdminForm({ ...adminForm, basis: e.target.value })} required />
            </Field>
            <Field label="Status Izin Orang Tua" required>
              <select className={inputClassName} value={adminForm.parentConsentStatus} onChange={(e) => setAdminForm({ ...adminForm, parentConsentStatus: e.target.value as MedicationAdministration['parentConsentStatus'] })}>
                <option value="Disetujui">Disetujui</option>
                <option value="Tidak Diperlukan">Tidak Diperlukan</option>
                <option value="Menunggu">Menunggu</option>
              </select>
            </Field>
          </div>
          <Field label="Catatan Tindak Lanjut">
            <textarea rows={2} className={inputClassName} value={adminForm.followUpNotes} onChange={(e) => setAdminForm({ ...adminForm, followUpNotes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMedAdminOpen(false)} className={btnSecondaryClass}>Batal</button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>Simpan Catatan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
