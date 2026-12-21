import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  limit,
  orderBy,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AppUser,
  SchoolClass,
  Student,
  StudentHealthProfile,
  UksVisit,
  TeacherReport,
  HealthMeasurement,
  HealthScreening,
  FirstAidRecord,
  MedicationInventory,
  InventoryTransaction,
  MedicationAdministration,
  Referral,
  UksActivity,
  ParentalConsent,
  UksNotification,
  AuditLog,
  SystemSettings,
  DEFAULT_SETTINGS,
  getJakartaDateString,
  getJakartaIsoTimestamp,
  sanitizeId,
} from '../types/uks';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export async function logAudit(
  actor: Pick<AppUser, 'uid' | 'email' | 'role'>,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string
): Promise<void> {
  try {
    await addDoc(
      collection(db, 'audit_logs'),
      stripUndefined({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: action.slice(0, 80),
        entityType: entityType.slice(0, 80),
        entityId: entityId ? sanitizeId(entityId) : undefined,
        summary: summary.slice(0, 400),
        createdAt: getJakartaIsoTimestamp(),
      })
    );
  } catch (err) {
    // Do not block primary workflow if audit logging fails; log context
    console.warn('Audit log skipped:', err);
  }
}

export async function createNotification(
  payload: Omit<UksNotification, 'id' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(
      collection(db, 'notifications'),
      stripUndefined({
        ...payload,
        title: payload.title.slice(0, 160),
        message: payload.message.slice(0, 500),
        createdAt: getJakartaIsoTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export async function fetchCollection<T extends { id: string }>(
  colName: string,
  maxDocs = 120,
  constraints: ReturnType<typeof where>[] = [],
  orderField?: string
): Promise<T[]> {
  try {
    const parts = [...constraints];
    if (orderField) parts.push(orderBy(orderField, 'desc') as unknown as ReturnType<typeof where>);
    const q = query(collection(db, colName), ...parts, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function getSystemSettings(): Promise<SystemSettings> {
  try {
    const ref = doc(db, 'system_settings', 'school_config');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<SystemSettings, 'id'>) };
    }
    return { id: 'school_config', ...DEFAULT_SETTINGS };
  } catch (error) {
    console.warn('Menggunakan pengaturan default sementara:', error);
    return { id: 'school_config', ...DEFAULT_SETTINGS };
  }
}

export async function saveSystemSettings(
  data: Omit<SystemSettings, 'id'>,
  actor: AppUser
): Promise<void> {
  try {
    const ref = doc(db, 'system_settings', 'school_config');
    await setDoc(
      ref,
      stripUndefined({
        ...data,
        updatedBy: actor.displayName,
        updatedAt: getJakartaIsoTimestamp(),
      })
    );
    await logAudit(actor, 'UPDATE_SETTINGS', 'system_settings', 'Memperbarui konfigurasi sekolah dan UKS', 'school_config');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_settings/school_config');
  }
}

export async function getStudentHealthProfile(studentId: string): Promise<StudentHealthProfile | null> {
  try {
    const ref = doc(db, 'student_health_profiles', studentId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<StudentHealthProfile, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `student_health_profiles/${studentId}`);
  }
}

export async function saveStudentHealthProfile(
  profile: Omit<StudentHealthProfile, 'id'>,
  actor: AppUser
): Promise<void> {
  const path = `student_health_profiles/${profile.studentId}`;
  try {
    await setDoc(
      doc(db, 'student_health_profiles', profile.studentId),
      stripUndefined({
        ...profile,
        updatedByName: actor.displayName,
        updatedAt: getJakartaIsoTimestamp(),
      })
    );
    await logAudit(actor, 'UPDATE_HEALTH_PROFILE', 'student_health_profiles', `Memperbarui profil kesehatan dasar siswa ID ${profile.studentId}`, profile.studentId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDocument<T extends Record<string, unknown>>(
  colName: string,
  data: T,
  actor: AppUser,
  docId?: string,
  auditLabel?: string
): Promise<string> {
  const now = getJakartaIsoTimestamp();
  try {
    if (docId) {
      await setDoc(
        doc(db, colName, docId),
        stripUndefined({ ...data, updatedAt: now }),
        { merge: true }
      );
      if (auditLabel) {
        await logAudit(actor, 'UPDATE', colName, auditLabel, docId);
      }
      return docId;
    } else {
      const ref = await addDoc(
        collection(db, colName),
        stripUndefined({ ...data, createdAt: now, updatedAt: now })
      );
      if (auditLabel) {
        await logAudit(actor, 'CREATE', colName, auditLabel, ref.id);
      }
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, docId ? OperationType.UPDATE : OperationType.CREATE, colName);
  }
}

export async function updateDocumentFields(
  colName: string,
  docId: string,
  fields: Record<string, unknown>,
  actor?: AppUser,
  auditLabel?: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, colName, docId),
      stripUndefined({ ...fields, updatedAt: getJakartaIsoTimestamp() })
    );
    if (actor && auditLabel) {
      await logAudit(actor, 'UPDATE', colName, auditLabel, docId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${colName}/${docId}`);
  }
}

export async function deleteDocumentById(
  colName: string,
  docId: string,
  actor: AppUser,
  auditLabel: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, docId));
    await logAudit(actor, 'DELETE', colName, auditLabel, docId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${colName}/${docId}`);
  }
}

export async function recordStockMovement(
  item: MedicationInventory,
  type: 'masuk' | 'keluar' | 'penyesuaian',
  quantity: number,
  reason: string,
  actor: AppUser
): Promise<number> {
  const previousStock = item.stock;
  const newStock =
    type === 'masuk'
      ? previousStock + quantity
      : type === 'keluar'
      ? Math.max(0, previousStock - quantity)
      : Math.max(0, quantity);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'medication_inventory', item.id), {
      stock: newStock,
      updatedAt: getJakartaIsoTimestamp(),
    });
    const txRef = doc(collection(db, 'inventory_transactions'));
    batch.set(
      txRef,
      stripUndefined({
        itemId: item.id,
        itemName: item.name,
        type,
        quantity,
        previousStock,
        newStock,
        reason: reason.slice(0, 300),
        performedByUid: actor.uid,
        performedByName: actor.displayName,
        createdAt: getJakartaIsoTimestamp(),
      })
    );
    await batch.commit();
    await logAudit(
      actor,
      `STOCK_${type.toUpperCase()}`,
      'medication_inventory',
      `${item.name}: ${previousStock} → ${newStock} (${reason})`,
      item.id
    );
    if (newStock <= item.minStock) {
      await createNotification({
        recipientRole: 'all_staff',
        title: `Stok Menipis: ${item.name}`,
        message: `Sisa stok ${newStock} ${item.unit} (batas minimum ${item.minStock} ${item.unit}). Mohon jadwalkan pengadaan.`,
        type: 'stok',
        read: false,
        createdByUid: actor.uid,
      });
    }
    return newStock;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `medication_inventory/${item.id}`);
  }
}

// Explicit Demo Seed Action (Admin only, clearly tagged as non-real simulation data)
export async function seedDemoData(actor: AppUser): Promise<void> {
  const today = getJakartaDateString();
  const d = (offsetDays: number) => {
    const dt = new Date(`${today}T12:00:00+07:00`);
    dt.setDate(dt.getDate() + offsetDays);
    return dt.toISOString().slice(0, 10);
  };
  const now = getJakartaIsoTimestamp();

  const classes: (Omit<SchoolClass, 'id'> & { id: string })[] = [
    { id: 'kelas_1a', name: '1A', grade: 1, academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Nurul Hidayah, S.Pd' },
    { id: 'kelas_2a', name: '2A', grade: 2, academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Dewi Lestari, S.Pd' },
    { id: 'kelas_3b', name: '3B', grade: 3, academicYear: '2026/2027', homeroomTeacherName: 'Ustadz Farhan Hakim, S.Pd.I' },
    { id: 'kelas_4a', name: '4A', grade: 4, academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Rina Maulida, S.Pd' },
    { id: 'kelas_5b', name: '5B', grade: 5, academicYear: '2026/2027', homeroomTeacherName: 'Ustadz Bambang Pratama, S.Pd' },
    { id: 'kelas_6a', name: '6A', grade: 6, academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Aisyah Putri, M.Pd' },
  ];

  const students: (Omit<Student, 'id'> & { id: string })[] = [
    { id: 'siswa_01', nis: '2026001', fullName: 'Rayyan Malik Ibrahim (Demo)', gender: 'L', birthPlace: 'Jakarta', birthDate: '2018-04-12', classId: 'kelas_2a', className: '2A', academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Dewi Lestari, S.Pd', parentName: 'Bpk. Hendra Ibrahim', parentPhone: '0812-1000-0001', emergencyContact: 'Ibu Sari (0812-1000-0002)', address: 'Jl. Melati No. 5, Jakarta' },
    { id: 'siswa_02', nis: '2026002', fullName: 'Alya Zahra Nabila (Demo)', gender: 'P', birthPlace: 'Bekasi', birthDate: '2017-08-21', classId: 'kelas_3b', className: '3B', academicYear: '2026/2027', homeroomTeacherName: 'Ustadz Farhan Hakim, S.Pd.I', parentName: 'Ibu Fitriani Nabila', parentPhone: '0812-1000-0003', emergencyContact: 'Bpk. Ridwan (0812-1000-0004)', address: 'Jl. Kenanga No. 18, Jakarta' },
    { id: 'siswa_03', nis: '2026003', fullName: 'Danish Alfarizi Putra (Demo)', gender: 'L', birthPlace: 'Depok', birthDate: '2016-02-09', classId: 'kelas_4a', className: '4A', academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Rina Maulida, S.Pd', parentName: 'Bpk. Adi Putra', parentPhone: '0812-1000-0005', emergencyContact: 'Ibu Ratna (0812-1000-0006)', address: 'Jl. Flamboyan No. 9, Jakarta' },
    { id: 'siswa_04', nis: '2026004', fullName: 'Nayla Khairunnisa (Demo)', gender: 'P', birthPlace: 'Jakarta', birthDate: '2015-11-03', classId: 'kelas_5b', className: '5B', academicYear: '2026/2027', homeroomTeacherName: 'Ustadz Bambang Pratama, S.Pd', parentName: 'Ibu Laila Hasan', parentPhone: '0812-1000-0007', emergencyContact: 'Bpk. Yusuf (0812-1000-0008)', address: 'Jl. Dahlia No. 22, Jakarta' },
    { id: 'siswa_05', nis: '2026005', fullName: 'Zidan Ramadhan (Demo)', gender: 'L', birthPlace: 'Tangerang', birthDate: '2019-06-15', classId: 'kelas_1a', className: '1A', academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Nurul Hidayah, S.Pd', parentName: 'Bpk. Arif Ramadhan', parentPhone: '0812-1000-0009', emergencyContact: 'Ibu Maya (0812-1000-0010)', address: 'Jl. Cempaka No. 3, Jakarta' },
    { id: 'siswa_06', nis: '2026006', fullName: 'Hana Safira Aulia (Demo)', gender: 'P', birthPlace: 'Jakarta', birthDate: '2014-09-27', classId: 'kelas_6a', className: '6A', academicYear: '2026/2027', homeroomTeacherName: 'Ustadzah Aisyah Putri, M.Pd', parentName: 'Ibu Nina Aulia', parentPhone: '0812-1000-0011', emergencyContact: 'Bpk. Dedi (0812-1000-0012)', address: 'Jl. Anggrek No. 14, Jakarta' },
  ];

  const batch = writeBatch(db);

  // Settings
  batch.set(doc(db, 'system_settings', 'school_config'), {
    ...DEFAULT_SETTINGS,
    updatedAt: now,
    updatedBy: actor.displayName,
  });

  // Classes
  classes.forEach((c) => {
    const { id, ...rest } = c;
    batch.set(doc(db, 'classes', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Students + isolated health profiles
  students.forEach((s, idx) => {
    const { id, ...rest } = s;
    batch.set(doc(db, 'students', id), { ...rest, createdAt: now, updatedAt: now });
    batch.set(doc(db, 'student_health_profiles', id), {
      studentId: id,
      allergies: idx === 1 ? 'Debu kapur & kacang tanah (data contoh)' : idx === 3 ? 'Tidak ada riwayat alergi tercatat (data contoh)' : 'Belum ada catatan khusus (data contoh)',
      knownConditions: idx === 2 ? 'Riwayat asma ringan — pantau saat olahraga (data contoh)' : 'Kondisi umum baik (data contoh)',
      currentMedications: idx === 2 ? 'Membawa inhaler pribadi di tas atas izin orang tua' : '-',
      emergencyNotes: 'Segera hubungi orang tua sesuai nomor darurat terdaftar.',
      assistanceNeeds: idx === 2 ? 'Istirahat cukup bila aktivitas luar ruang terik' : '-',
      parentalConsentSigned: true,
      updatedByName: actor.displayName,
      updatedAt: now,
    });
  });

  // Visits (6 realistic visits spanning recent days)
  const visits: (Omit<UksVisit, 'id'> & { id: string })[] = [
    {
      id: 'kunj_demo_01',
      studentId: 'siswa_01',
      studentName: 'Rayyan Malik Ibrahim (Demo)',
      nis: '2026001',
      classId: 'kelas_2a',
      className: '2A',
      homeroomTeacherName: 'Ustadzah Dewi Lestari, S.Pd',
      visitDate: today,
      checkInTime: '08:15',
      escortingTeacher: 'Ustadzah Dewi Lestari',
      complaintCategory: 'Demam atau merasa panas',
      complaintDetail: 'Merasa badan hangat dan sedikit lemas saat pelajaran kedua.',
      complaintStartedAt: 'Sekitar 07:45 WIB',
      temperature: '37.8',
      pulseRate: '92',
      generalCondition: 'Tampak lemas namun sadar penuh dan kooperatif',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Istirahat sementara di UKS', 'Kompres', 'Menghubungi orang tua'],
      actionNotes: 'Diberikan kompres hangat di dahi dan air minum. Orang tua sedang dihubungi.',
      status: 'Menghubungi Orang Tua',
      isEmergency: false,
      isFinalized: false,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
    {
      id: 'kunj_demo_02',
      studentId: 'siswa_02',
      studentName: 'Alya Zahra Nabila (Demo)',
      nis: '2026002',
      classId: 'kelas_3b',
      className: '3B',
      homeroomTeacherName: 'Ustadz Farhan Hakim, S.Pd.I',
      visitDate: today,
      checkInTime: '09:40',
      complaintCategory: 'Luka ringan',
      complaintDetail: 'Tergores kecil di lutut kiri saat istirahat di halaman.',
      temperature: '36.6',
      generalCondition: 'Tenang, luka lecet dangkal',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Pembersihan luka ringan', 'Pertolongan pertama'],
      actionNotes: 'Dibersihkan dengan cairan antiseptik dan ditutup plester steril.',
      status: 'Dalam Pemantauan',
      isEmergency: false,
      isFinalized: false,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
    {
      id: 'kunj_demo_03',
      studentId: 'siswa_03',
      studentName: 'Danish Alfarizi Putra (Demo)',
      nis: '2026003',
      classId: 'kelas_4a',
      className: '4A',
      homeroomTeacherName: 'Ustadzah Rina Maulida, S.Pd',
      visitDate: today,
      checkInTime: '10:25',
      checkOutTime: '10:55',
      complaintCategory: 'Kelelahan',
      complaintDetail: 'Kelelahan setelah kegiatan olahraga pagi.',
      temperature: '36.7',
      generalCondition: 'Mulai membaik setelah istirahat',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Istirahat sementara di UKS', 'Pemantauan kondisi', 'Diserahkan kembali ke guru'],
      actionNotes: 'Sudah minum air putih dan istirahat 30 menit, kembali ke kelas dengan pendampingan.',
      status: 'Selesai',
      isEmergency: false,
      isFinalized: true,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
    {
      id: 'kunj_demo_04',
      studentId: 'siswa_04',
      studentName: 'Nayla Khairunnisa (Demo)',
      nis: '2026004',
      classId: 'kelas_5b',
      className: '5B',
      homeroomTeacherName: 'Ustadz Bambang Pratama, S.Pd',
      visitDate: d(-1),
      checkInTime: '08:50',
      checkOutTime: '09:30',
      complaintCategory: 'Sakit perut',
      complaintDetail: 'Mengeluh perut terasa tidak nyaman karena belum sarapan.',
      temperature: '36.5',
      generalCondition: 'Baik',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Istirahat sementara di UKS', 'Diserahkan kembali ke guru'],
      actionNotes: 'Diberikan air hangat dan diarahkan sarapan ringan di kantin sehat.',
      status: 'Selesai',
      isEmergency: false,
      isFinalized: true,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
    {
      id: 'kunj_demo_05',
      studentId: 'siswa_05',
      studentName: 'Zidan Ramadhan (Demo)',
      nis: '2026005',
      classId: 'kelas_1a',
      className: '1A',
      homeroomTeacherName: 'Ustadzah Nurul Hidayah, S.Pd',
      visitDate: d(-2),
      checkInTime: '11:05',
      checkOutTime: '11:45',
      complaintCategory: 'Terjatuh atau terbentur',
      complaintDetail: 'Terbentur ringan pada dahi saat bermain bola.',
      temperature: '36.6',
      generalCondition: 'Tampak kaget, tidak ada muntah atau penurunan kesadaran',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Kompres', 'Menghubungi orang tua', 'Dirujuk untuk pemeriksaan medis'],
      actionNotes: 'Diberikan kompres dingin dan orang tua menjemput untuk pemeriksaan lanjut di klinik.',
      status: 'Dirujuk',
      isEmergency: false,
      isFinalized: false,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
    {
      id: 'kunj_demo_06',
      studentId: 'siswa_06',
      studentName: 'Hana Safira Aulia (Demo)',
      nis: '2026006',
      classId: 'kelas_6a',
      className: '6A',
      homeroomTeacherName: 'Ustadzah Aisyah Putri, M.Pd',
      visitDate: d(-4),
      checkInTime: '09:10',
      checkOutTime: '09:40',
      complaintCategory: 'Pusing',
      complaintDetail: 'Pusing ringan saat upacara bendera.',
      temperature: '36.6',
      generalCondition: 'Membaik',
      consciousness: 'Sadar penuh (Compos Mentis)',
      actions: ['Istirahat sementara di UKS', 'Pemantauan kondisi'],
      actionNotes: 'Istirahat di ruang UKS ber-AC dan kembali mengikuti kelas.',
      status: 'Selesai',
      isEmergency: false,
      isFinalized: true,
      staffUid: actor.uid,
      staffName: actor.displayName,
    },
  ];
  visits.forEach((v) => {
    const { id, ...rest } = v;
    batch.set(doc(db, 'uks_visits', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Inventory items (mix of low stock, near expiry, and normal)
  const inventoryItems: (Omit<MedicationInventory, 'id'> & { id: string })[] = [
    { id: 'inv_01', name: 'Kasa Steril 16x16 cm', category: 'Pembalut Luka', itemType: 'Perlengkapan P3K', dosageForm: 'Pak', stock: 6, minStock: 10, unit: 'pak', expiryDate: d(320), receivedDate: d(-30), source: 'BOS Sekolah', storageLocation: 'Lemari P3K Rak 1', archived: false },
    { id: 'inv_02', name: 'Plester Luka Anak', category: 'Pembalut Luka', itemType: 'Perlengkapan P3K', dosageForm: 'Lembar/Box', stock: 45, minStock: 20, unit: 'lembar', expiryDate: d(400), receivedDate: d(-25), source: 'BOS Sekolah', storageLocation: 'Lemari P3K Rak 1', archived: false },
    { id: 'inv_03', name: 'Cairan Antiseptik Pembersih Luka', category: 'Antiseptik', itemType: 'Perlengkapan P3K', dosageForm: 'Botol 60 ml', stock: 2, minStock: 5, unit: 'botol', expiryDate: d(20), receivedDate: d(-90), source: 'Pengadaan UKS', storageLocation: 'Lemari P3K Rak 2', archived: false },
    { id: 'inv_04', name: 'Sarung Tangan Medis Sekali Pakai', category: 'Pelindung Diri', itemType: 'Perlengkapan P3K', dosageForm: 'Box', stock: 3, minStock: 4, unit: 'box', expiryDate: d(500), receivedDate: d(-15), source: 'BOS Sekolah', storageLocation: 'Lemari P3K Rak 2', archived: false },
    { id: 'inv_05', name: 'Termometer Digital Non-Kontak', category: 'Alat Pemeriksaan', itemType: 'Perlengkapan P3K', dosageForm: 'Unit', stock: 3, minStock: 2, unit: 'unit', receivedDate: d(-60), source: 'Hibah Komite', storageLocation: 'Meja Petugas', archived: false },
    { id: 'inv_06', name: 'Oralit Sachet (Sesuai Kebijakan)', category: 'Cairan Elektrolit', itemType: 'Obat', dosageForm: 'Sachet', stock: 18, minStock: 10, unit: 'sachet', expiryDate: d(210), receivedDate: d(-20), source: 'Kerja sama Puskesmas', storageLocation: 'Lemari Terkunci A', notes: 'Penggunaan sesuai kebijakan sekolah & izin orang tua.', archived: false },
    { id: 'inv_07', name: 'Masker Medis Anak', category: 'Pelindung Diri', itemType: 'Perlengkapan P3K', dosageForm: 'Box (50 pcs)', stock: 4, minStock: 3, unit: 'box', expiryDate: d(450), receivedDate: d(-10), source: 'BOS Sekolah', storageLocation: 'Lemari P3K Rak 3', archived: false },
  ];
  inventoryItems.forEach((item) => {
    const { id, ...rest } = item;
    batch.set(doc(db, 'medication_inventory', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Measurements (growth chart series for student 1 & 2)
  const measurements: (Omit<HealthMeasurement, 'id'> & { id: string })[] = [
    { id: 'ukur_01', studentId: 'siswa_01', studentName: 'Rayyan Malik Ibrahim (Demo)', className: '2A', gender: 'L', measuredDate: d(-180), ageMonths: 94, weightKg: 23.2, heightCm: 123.5, examinerName: 'Siti Rahmawati, S.Keb', notes: 'Pemeriksaan semester sebelumnya (data contoh)', createdByUid: actor.uid },
    { id: 'ukur_02', studentId: 'siswa_01', studentName: 'Rayyan Malik Ibrahim (Demo)', className: '2A', gender: 'L', measuredDate: d(-90), ageMonths: 97, weightKg: 24.0, heightCm: 125.1, examinerName: 'Siti Rahmawati, S.Keb', notes: 'Pertambahan tinggi stabil (data contoh)', createdByUid: actor.uid },
    { id: 'ukur_03', studentId: 'siswa_01', studentName: 'Rayyan Malik Ibrahim (Demo)', className: '2A', gender: 'L', measuredDate: d(-10), ageMonths: 100, weightKg: 24.8, heightCm: 126.4, examinerName: 'Siti Rahmawati, S.Keb', notes: 'Pemeriksaan berkala semester ini (data contoh)', createdByUid: actor.uid },
    { id: 'ukur_04', studentId: 'siswa_02', studentName: 'Alya Zahra Nabila (Demo)', className: '3B', gender: 'P', measuredDate: d(-120), ageMonths: 106, weightKg: 26.5, heightCm: 129.0, examinerName: 'Siti Rahmawati, S.Keb', createdByUid: actor.uid },
    { id: 'ukur_05', studentId: 'siswa_02', studentName: 'Alya Zahra Nabila (Demo)', className: '3B', gender: 'P', measuredDate: d(-10), ageMonths: 110, weightKg: 27.6, heightCm: 131.2, examinerName: 'Siti Rahmawati, S.Keb', createdByUid: actor.uid },
  ];
  measurements.forEach((m) => {
    const { id, ...rest } = m;
    batch.set(doc(db, 'health_measurements', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Periodic health screenings
  const screenings: (Omit<HealthScreening, 'id'> & { id: string })[] = [
    { id: 'scr_01', activityName: 'Pemeriksaan Gigi Semester Ganjil', category: 'Pemeriksaan gigi dan mulut', screeningDate: d(-14), studentId: 'siswa_01', studentName: 'Rayyan Malik Ibrahim (Demo)', className: '2A', examinerName: 'Tim Puskesmas Kecamatan', observationResult: 'Gigi tampak bersih, perlu edukasi sikat gigi malam', followUpRecommendation: 'Lanjutkan pembiasaan sikat gigi sebelum tidur', createdByUid: actor.uid },
    { id: 'scr_02', activityName: 'Pemeriksaan Kebersihan Diri', category: 'Pemeriksaan kebersihan diri', screeningDate: d(-14), studentId: 'siswa_02', studentName: 'Alya Zahra Nabila (Demo)', className: '3B', examinerName: 'Siti Rahmawati, S.Keb', observationResult: 'Kuku pendek dan rapi, seragam bersih', followUpRecommendation: 'Pertahankan kebersihan diri', createdByUid: actor.uid },
    { id: 'scr_03', activityName: 'Skrining Mata Kelas 4', category: 'Pemeriksaan mata', screeningDate: d(-7), studentId: 'siswa_03', studentName: 'Danish Alfarizi Putra (Demo)', className: '4A', examinerName: 'Tim Puskesmas Kecamatan', observationResult: 'Siswa mengaku sedikit silau saat membaca jauh', followUpRecommendation: 'Sarankan orang tua memeriksakan ke fasilitas kesehatan mata', createdByUid: actor.uid },
  ];
  screenings.forEach((sc) => {
    const { id, ...rest } = sc;
    batch.set(doc(db, 'health_screenings', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // First Aid
  const firstAid: (Omit<FirstAidRecord, 'id'> & { id: string })[] = [
    { id: 'p3k_01', studentId: 'siswa_02', studentName: 'Alya Zahra Nabila (Demo)', className: '3B', incidentDate: today, incidentTime: '09:40', incidentType: 'Luka ringan', isEmergency: false, conditionFound: 'Lecet dangkal pada lutut kiri, perdarahan kapiler ringan.', actionsTaken: 'Pembersihan luka menggunakan air bersih & antiseptik, ditutup plester steril.', staffUid: actor.uid, staffName: actor.displayName, progressNotes: 'Siswa tenang dan tidak menangis.', outcome: 'Luka tertutup baik, dalam pemantauan', followUpNotes: 'Beritahu wali kelas untuk membatasi lari sementara.' },
  ];
  firstAid.forEach((fa) => {
    const { id, ...rest } = fa;
    batch.set(doc(db, 'first_aid_records', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Referral
  const referrals: (Omit<Referral, 'id'> & { id: string })[] = [
    { id: 'ruj_01', studentId: 'siswa_05', studentName: 'Zidan Ramadhan (Demo)', className: '1A', referralDate: `${d(-2)} 11:40`, reason: 'Benturan ringan di dahi — memerlukan pemeriksaan lebih lanjut oleh tenaga medis.', observedCondition: 'Sadar penuh, tampak memar kecil di dahi.', parentContactedName: 'Bpk. Arif Ramadhan', destinationFacility: 'Puskesmas Kecamatan Terdekat', staffUid: actor.uid, staffName: actor.displayName, status: 'Sudah Ditindaklanjuti', notes: 'Orang tua mengabarkan kondisi anak sudah membaik setelah diperiksa dokter.', historyNotes: `${d(-2)} 11:20 Orang tua dihubungi · 11:40 Dijemput · ${d(-1)} Konfirmasi kondisi baik` },
  ];
  referrals.forEach((r) => {
    const { id, ...rest } = r;
    batch.set(doc(db, 'referrals', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Activities
  const activities: (Omit<UksActivity, 'id'> & { id: string })[] = [
    { id: 'keg_01', title: 'Gerakan Cuci Tangan Pakai Sabun', category: 'Gerakan cuci tangan', activityDate: d(-10), location: 'Halaman Utama SD Islam Al Ikhlas', personInCharge: 'Siti Rahmawati, S.Keb', participantCount: 185, description: 'Praktik 6 langkah cuci tangan bersama seluruh siswa kelas 1–3.', outcome: 'Seluruh peserta mampu mempraktikkan langkah cuci tangan.', evaluationNotes: 'Kegiatan berjalan tertib dan antusias.', status: 'Selesai' },
    { id: 'keg_02', title: 'Penyuluhan Kesehatan Gigi & Mulut', category: 'Kegiatan kesehatan gigi dan mulut', activityDate: d(7), location: 'Aula SD Islam Al Ikhlas', personInCharge: 'Tim Puskesmas & UKS', participantCount: 120, description: 'Edukasi menyikat gigi yang tepat bersama dokter gigi tamu.', status: 'Direncanakan' },
    { id: 'keg_03', title: 'Pemeriksaan Kebersihan Lingkungan Kelas', category: 'Pemeriksaan kebersihan lingkungan', activityDate: d(2), location: 'Seluruh Ruang Kelas 1–6', personInCharge: 'Koordinator UKS & Dokter Kecil', participantCount: 12, description: 'Monitoring ventilasi, pencahayaan, dan tempat sampah terpilah.', status: 'Berlangsung' },
  ];
  activities.forEach((a) => {
    const { id, ...rest } = a;
    batch.set(doc(db, 'uks_activities', id), { ...rest, createdAt: now, updatedAt: now });
  });

  // Teacher report
  batch.set(doc(db, 'teacher_reports', 'lap_guru_01'), {
    studentId: 'siswa_04',
    studentName: 'Nayla Khairunnisa (Demo)',
    className: '5B',
    teacherUid: actor.uid,
    teacherName: 'Ustadz Bambang Pratama, S.Pd',
    complaintSummary: 'Siswa mengeluh kurang fokus dan sedikit pusing sebelum jam istirahat.',
    urgency: 'Biasa',
    notes: 'Mohon dibantu pemeriksaan awal apabila sempat.',
    status: 'Menunggu Verifikasi',
    createdAt: now,
    updatedAt: now,
  });

  // Notifications
  batch.set(doc(db, 'notifications', 'notif_demo_01'), {
    recipientRole: 'all_staff',
    studentId: 'siswa_01',
    studentName: 'Rayyan Malik Ibrahim (Demo)',
    title: 'Kunjungan Aktif — Menunggu Penjemputan Orang Tua',
    message: 'Ananda sedang beristirahat di UKS dan menunggu konfirmasi penjemputan dari orang tua.',
    type: 'penjemputan',
    read: false,
    createdByUid: actor.uid,
    createdAt: now,
  });
  batch.set(doc(db, 'notifications', 'notif_demo_02'), {
    recipientRole: 'all_staff',
    title: 'Stok Menipis: Kasa Steril & Antiseptik',
    message: 'Beberapa perlengkapan P3K berada di bawah batas stok minimum atau mendekati tanggal kedaluwarsa.',
    type: 'stok',
    read: false,
    createdByUid: actor.uid,
    createdAt: now,
  });

  await batch.commit();
  await logAudit(actor, 'SEED_DEMO', 'system', 'Memuat data contoh simulasi UKS Digital (bukan rekam kesehatan sebenarnya)');
}
