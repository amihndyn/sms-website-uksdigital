export type UserRole = 'admin' | 'petugas_uks' | 'guru' | 'kepala_sekolah' | 'orang_tua';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Sistem',
  petugas_uks: 'Petugas UKS',
  guru: 'Guru / Wali Kelas',
  kepala_sekolah: 'Kepala Sekolah',
  orang_tua: 'Orang Tua / Wali',
};

export const BOOTSTRAP_ADMIN_EMAIL = 'amihndyn@gmail.com';

export interface AppUser {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'aktif' | 'nonaktif';
  nipOrId?: string;
  phone?: string;
  assignedClasses?: string[];
  linkedStudentIds?: string[];
  inviteId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'aktif' | 'nonaktif';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: number;
  academicYear: string;
  homeroomTeacherName: string;
  homeroomTeacherEmail?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  nis: string;
  fullName: string;
  gender: 'L' | 'P';
  birthPlace?: string;
  birthDate?: string;
  classId: string;
  className: string;
  academicYear: string;
  homeroomTeacherName?: string;
  parentName: string;
  parentPhone: string;
  parentUid?: string;
  emergencyContact?: string;
  address?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentHealthProfile {
  id: string;
  studentId: string;
  allergies?: string;
  knownConditions?: string;
  currentMedications?: string;
  emergencyNotes?: string;
  assistanceNeeds?: string;
  parentalConsentSigned?: boolean;
  updatedByName?: string;
  updatedAt?: string;
  createdAt?: string;
}

export type VisitStatus =
  | 'Menunggu Penanganan'
  | 'Sedang Ditangani'
  | 'Dalam Pemantauan'
  | 'Menghubungi Orang Tua'
  | 'Dirujuk'
  | 'Selesai';

export const VISIT_STATUSES: VisitStatus[] = [
  'Menunggu Penanganan',
  'Sedang Ditangani',
  'Dalam Pemantauan',
  'Menghubungi Orang Tua',
  'Dirujuk',
  'Selesai',
];

export interface UksVisit {
  id: string;
  studentId: string;
  studentName: string;
  nis?: string;
  classId?: string;
  className: string;
  homeroomTeacherName?: string;
  visitDate: string;
  checkInTime: string;
  checkOutTime?: string;
  escortingTeacher?: string;
  complaintCategory: string;
  complaintDetail?: string;
  complaintStartedAt?: string;
  additionalNotes?: string;
  temperature?: string;
  pulseRate?: string;
  bloodPressure?: string;
  generalCondition?: string;
  consciousness?: string;
  observationNotes?: string;
  actions?: string[];
  actionNotes?: string;
  status: VisitStatus;
  isEmergency?: boolean;
  isFinalized?: boolean;
  staffUid: string;
  staffName: string;
  parentUid?: string;
  correctionNote?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeacherReport {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  teacherUid: string;
  teacherName: string;
  complaintSummary: string;
  urgency: 'Biasa' | 'Perlu Segera' | 'Darurat';
  notes?: string;
  status: 'Menunggu Verifikasi' | 'Sedang Ditangani' | 'Selesai';
  followUpSummary?: string;
  linkedVisitId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HealthMeasurement {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  gender?: 'L' | 'P';
  measuredDate: string;
  ageMonths?: number;
  weightKg: number;
  heightCm: number;
  examinerName: string;
  notes?: string;
  createdByUid: string;
  parentUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HealthScreening {
  id: string;
  activityName: string;
  category: string;
  screeningDate: string;
  studentId: string;
  studentName: string;
  className?: string;
  examinerName: string;
  observationResult: string;
  notes?: string;
  followUpRecommendation?: string;
  createdByUid: string;
  parentUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirstAidRecord {
  id: string;
  studentId: string;
  studentName: string;
  className?: string;
  incidentDate: string;
  incidentTime: string;
  incidentType: string;
  isEmergency?: boolean;
  emergencySigns?: string[];
  conditionFound: string;
  actionsTaken: string;
  staffUid: string;
  staffName: string;
  progressNotes?: string;
  outcome?: string;
  followUpNotes?: string;
  parentUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MedicationInventory {
  id: string;
  name: string;
  category: string;
  itemType: 'Obat' | 'Perlengkapan P3K';
  dosageForm?: string;
  stock: number;
  minStock: number;
  unit: string;
  expiryDate?: string;
  receivedDate?: string;
  source?: string;
  storageLocation?: string;
  notes?: string;
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryTransaction {
  id: string;
  itemId: string;
  itemName: string;
  type: 'masuk' | 'keluar' | 'penyesuaian';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  performedByUid: string;
  performedByName: string;
  createdAt?: string;
}

export interface MedicationAdministration {
  id: string;
  studentId: string;
  studentName: string;
  className?: string;
  itemId: string;
  itemName: string;
  givenAt: string;
  approvedRule: string;
  basis: string;
  staffUid: string;
  staffName: string;
  parentConsentStatus: 'Disetujui' | 'Tidak Diperlukan' | 'Menunggu';
  followUpNotes?: string;
  parentUid?: string;
  createdAt?: string;
}

export type ReferralStatus =
  | 'Belum Dihubungi'
  | 'Orang Tua Dihubungi'
  | 'Menunggu Penjemputan'
  | 'Dirujuk'
  | 'Sudah Ditindaklanjuti'
  | 'Selesai';

export const REFERRAL_STATUSES: ReferralStatus[] = [
  'Belum Dihubungi',
  'Orang Tua Dihubungi',
  'Menunggu Penjemputan',
  'Dirujuk',
  'Sudah Ditindaklanjuti',
  'Selesai',
];

export interface Referral {
  id: string;
  studentId: string;
  studentName: string;
  className?: string;
  referralDate: string;
  reason: string;
  observedCondition: string;
  parentContactedName?: string;
  destinationFacility: string;
  staffUid: string;
  staffName: string;
  status: ReferralStatus;
  notes?: string;
  historyNotes?: string;
  parentUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UksActivity {
  id: string;
  title: string;
  category: string;
  activityDate: string;
  location: string;
  personInCharge: string;
  participantCount?: number;
  description?: string;
  outcome?: string;
  evaluationNotes?: string;
  status: 'Direncanakan' | 'Berlangsung' | 'Selesai';
  createdAt?: string;
  updatedAt?: string;
}

export interface ParentalConsent {
  id: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentName?: string;
  consentType: string;
  approved: boolean;
  emergencyContact?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UksNotification {
  id: string;
  recipientRole: 'all_staff' | 'orang_tua' | 'guru' | 'kepala_sekolah' | 'admin';
  recipientUid?: string;
  studentId?: string;
  studentName?: string;
  title: string;
  message: string;
  type: 'kunjungan' | 'pemantauan' | 'penjemputan' | 'rujukan' | 'stok' | 'darurat' | 'info';
  read: boolean;
  createdByUid: string;
  createdAt?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt?: string;
}

export interface SystemSettings {
  id: string;
  schoolName: string;
  address?: string;
  phone?: string;
  principalName?: string;
  uksCoordinatorName?: string;
  academicYear: string;
  operatingHours: string;
  defaultMinStock?: number;
  emergencyContacts?: string[];
  complaintCategories?: string[];
  actionTypes?: string[];
  activityCategories?: string[];
  screeningCategories?: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SETTINGS: Omit<SystemSettings, 'id'> = {
  schoolName: 'SD Islam Al Ikhlas',
  address: 'Jl. Pendidikan Islam No. 12, Jakarta',
  phone: '(021) 750-1234',
  principalName: 'H. Ahmad Fauzi, S.Pd.I',
  uksCoordinatorName: 'Siti Rahmawati, S.Keb',
  academicYear: '2026/2027',
  operatingHours: 'Senin – Jumat, 07:00 – 15:00 WIB',
  defaultMinStock: 10,
  emergencyContacts: [
    'Koordinator UKS SD Islam Al Ikhlas: 0812-0000-1122',
    'Puskesmas Kecamatan Terdekat: (021) 750-5566',
    'Ambulans / Gawat Darurat Nasional: 119',
    'Kepala Sekolah: 0812-0000-3344',
  ],
  complaintCategories: [
    'Demam atau merasa panas',
    'Sakit kepala',
    'Sakit perut',
    'Mual atau muntah',
    'Batuk atau pilek',
    'Pusing',
    'Luka ringan',
    'Terjatuh atau terbentur',
    'Kelelahan',
    'Keluhan lainnya',
  ],
  actionTypes: [
    'Istirahat sementara di UKS',
    'Pertolongan pertama',
    'Pembersihan luka ringan',
    'Kompres',
    'Pemantauan kondisi',
    'Menghubungi orang tua',
    'Diserahkan kembali ke guru',
    'Dirujuk untuk pemeriksaan medis',
    'Tindakan lainnya',
  ],
  activityCategories: [
    'Pemeriksaan kesehatan berkala',
    'Edukasi kesehatan',
    'Penyuluhan kebersihan diri',
    'Edukasi pola hidup bersih dan sehat',
    'Pemeriksaan kebersihan lingkungan',
    'Kegiatan kesehatan gigi dan mulut',
    'Gerakan cuci tangan',
    'Kegiatan kebersihan sekolah',
    'Sosialisasi pertolongan pertama',
    'Kegiatan kerja sama dengan Puskesmas',
  ],
  screeningCategories: [
    'Pemeriksaan mata',
    'Pemeriksaan telinga',
    'Pemeriksaan kebersihan diri',
    'Pemeriksaan gigi dan mulut',
    'Pemeriksaan kondisi umum',
    'Pemeriksaan kesehatan lainnya',
  ],
};

export const FIRST_AID_INCIDENT_TYPES = [
  'Luka ringan',
  'Terjatuh',
  'Benturan',
  'Mimisan',
  'Pingsan',
  'Keluhan fisik mendadak',
  'Kecelakaan saat kegiatan',
  'Kejadian lainnya',
];

export const EMERGENCY_WARNING_SIGNS = [
  'Kesulitan bernapas',
  'Penurunan kesadaran',
  'Kejang',
  'Pendarahan berat',
  'Reaksi alergi berat',
  'Cedera serius',
];

// Asia/Jakarta date/time helpers
export function getJakartaDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getJakartaTimeString(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function getJakartaIsoTimestamp(): string {
  return new Date().toISOString();
}

export function formatIndonesianDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function isNearExpiry(expiryDate?: string, daysThreshold = 45): boolean {
  if (!expiryDate) return false;
  const target = new Date(`${expiryDate}T00:00:00+07:00`).getTime();
  const now = new Date(`${getJakartaDateString()}T00:00:00+07:00`).getTime();
  if (Number.isNaN(target)) return false;
  const diffDays = (target - now) / (1000 * 60 * 60 * 24);
  return diffDays <= daysThreshold;
}

export function isExpired(expiryDate?: string): boolean {
  if (!expiryDate) return false;
  return expiryDate < getJakartaDateString();
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

// Strict ZERO-GREEN semantic status style mapping
export function getStatusStyle(status: string): { text: string; bg: string; border: string } {
  switch (status) {
    case 'Selesai':
    case 'Disetujui':
    case 'aktif':
    case 'Sudah Ditindaklanjuti':
      return { text: 'text-[#243B64]', bg: 'bg-[#EDF1F7]', border: 'border-[#CDD6E5]' };
    case 'Sedang Ditangani':
    case 'Berlangsung':
    case 'Orang Tua Dihubungi':
      return { text: 'text-[#3D5A80]', bg: 'bg-[#EEF3F8]', border: 'border-[#C8D6E6]' };
    case 'Dalam Pemantauan':
    case 'Menunggu Penanganan':
    case 'Menunggu Verifikasi':
    case 'Menunggu Penjemputan':
    case 'Menunggu':
    case 'Perlu Segera':
    case 'Direncanakan':
    case 'Belum Dihubungi':
      return { text: 'text-[#925808]', bg: 'bg-[#FEF6E6]', border: 'border-[#F0D7A7]' };
    case 'Menghubungi Orang Tua':
    case 'Dirujuk':
    case 'Darurat':
    case 'nonaktif':
      return { text: 'text-[#9E2118]', bg: 'bg-[#FDF0EE]', border: 'border-[#EFC7C3]' };
    default:
      return { text: 'text-[#4B5563]', bg: 'bg-[#F2F3F5]', border: 'border-[#E2E4E8]' };
  }
}
