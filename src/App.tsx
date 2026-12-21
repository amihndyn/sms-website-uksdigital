import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import { auth, db, testConnection } from './lib/firebase';
import {
  AppUser,
  AuditLog,
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_SETTINGS,
  FirstAidRecord,
  HealthMeasurement,
  HealthScreening,
  InventoryTransaction,
  MedicationAdministration,
  MedicationInventory,
  ParentalConsent,
  Referral,
  RoleInvite,
  SchoolClass,
  Student,
  SystemSettings,
  TeacherReport,
  UksActivity,
  UksNotification,
  UksVisit,
  UserRole,
  getJakartaIsoTimestamp,
} from './types/uks';
import {
  fetchCollection,
  getSystemSettings,
  seedDemoData,
  updateDocumentFields,
} from './lib/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/ToastContext';
import { AuthGate } from './components/AuthGate';
import { AppShell, NAV_ITEMS, NavKey } from './components/AppShell';
import { SkeletonRows } from './components/ui/Primitives';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { VisitsPage } from './pages/VisitsPage';
import { TeacherReportsPage } from './pages/TeacherReportsPage';
import { HealthMonitoringPage } from './pages/HealthMonitoringPage';
import { FirstAidPage } from './pages/FirstAidPage';
import { InventoryPage } from './pages/InventoryPage';
import { ReferralsPage } from './pages/ReferralsPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { ReportsPage } from './pages/ReportsPage';
import { ParentPortalPage } from './pages/ParentPortalPage';
import { SettingsPage } from './pages/SettingsPage';

function UksAppContent() {
  const { showToast } = useToast();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [activePage, setActivePage] = useState<NavKey>('dashboard');
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [settings, setSettings] = useState<SystemSettings>({ id: 'school_config', ...DEFAULT_SETTINGS });
  const [usersList, setUsersList] = useState<AppUser[]>([]);
  const [roleInvites, setRoleInvites] = useState<RoleInvite[]>([]);
  const [emailVerifiedState, setEmailVerifiedState] = useState(true);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [visits, setVisits] = useState<UksVisit[]>([]);
  const [teacherReports, setTeacherReports] = useState<TeacherReport[]>([]);
  const [measurements, setMeasurements] = useState<HealthMeasurement[]>([]);
  const [screenings, setScreenings] = useState<HealthScreening[]>([]);
  const [firstAidRecords, setFirstAidRecords] = useState<FirstAidRecord[]>([]);
  const [inventory, setInventory] = useState<MedicationInventory[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [administrations, setAdministrations] = useState<MedicationAdministration[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [activities, setActivities] = useState<UksActivity[]>([]);
  const [consents, setConsents] = useState<ParentalConsent[]>([]);
  const [notifications, setNotifications] = useState<UksNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setPreviewRole(null);
        setEmailVerifiedState(true);
        setAuthReady(true);
        return;
      }
      setEmailVerifiedState(fbUser.emailVerified);
      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        const isBootAdmin = fbUser.email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified;
        if (!snap.exists()) {
          let assignedRole: UserRole = isBootAdmin ? 'admin' : 'orang_tua';
          let inviteId: string | undefined;
          let inviteDisplayName: string | undefined;
          if (!isBootAdmin && fbUser.emailVerified && fbUser.email) {
            try {
              const invQ = query(
                collection(db, 'role_invites'),
                where('email', '==', fbUser.email.toLowerCase()),
                limit(1)
              );
              const invSnap = await getDocs(invQ);
              if (!invSnap.empty) {
                const invDoc = invSnap.docs[0];
                const invData = invDoc.data() as Omit<RoleInvite, 'id'>;
                if (invData.status === 'aktif') {
                  assignedRole = invData.role;
                  inviteId = invDoc.id;
                  inviteDisplayName = invData.displayName;
                }
              }
            } catch {
              // fallback to orang_tua if invite lookup fails
            }
          }
          const newProfile: Omit<AppUser, 'id'> = {
            uid: fbUser.uid,
            email: fbUser.email || 'user@sekolah.id',
            displayName: fbUser.displayName || inviteDisplayName || fbUser.email?.split('@')[0] || 'Pengguna UKS',
            role: assignedRole,
            status: 'aktif',
            ...(inviteId ? { inviteId } : {}),
            createdAt: getJakartaIsoTimestamp(),
            updatedAt: getJakartaIsoTimestamp(),
          };
          if (fbUser.emailVerified) {
            await setDoc(userRef, newProfile);
          }
          setUser({ id: fbUser.uid, ...newProfile });
        } else {
          const existingData = snap.data() as Omit<AppUser, 'id'>;
          const resolvedRole: UserRole = isBootAdmin ? 'admin' : existingData.role;
          setUser({ id: snap.id, ...existingData, role: resolvedRole });
        }
      } catch (err) {
        console.error('Auth profile error:', err);
        showToast('Kendala Profil Akun', 'Tidak dapat memuat profil hak akses Anda.', 'error');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [showToast]);

  const effectiveRole: UserRole = user?.role === 'admin' && previewRole ? previewRole : user?.role || 'orang_tua';

  const loadAllData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const cfg = await getSystemSettings();
      setSettings(cfg);

      if (user.role === 'admin' || user.role === 'petugas_uks' || user.role === 'kepala_sekolah') {
        const [
          cls,
          sts,
          vst,
          trp,
          ms,
          sc,
          fa,
          inv,
          tx,
          adm,
          ref,
          act,
          cns,
          ntf,
        ] = await Promise.all([
          fetchCollection<SchoolClass>('classes', 50),
          fetchCollection<Student>('students', 150),
          fetchCollection<UksVisit>('uks_visits', 150),
          fetchCollection<TeacherReport>('teacher_reports', 80),
          fetchCollection<HealthMeasurement>('health_measurements', 150),
          fetchCollection<HealthScreening>('health_screenings', 150),
          fetchCollection<FirstAidRecord>('first_aid_records', 100),
          fetchCollection<MedicationInventory>('medication_inventory', 120),
          fetchCollection<InventoryTransaction>('inventory_transactions', 120),
          fetchCollection<MedicationAdministration>('medication_administrations', 100),
          fetchCollection<Referral>('referrals', 100),
          fetchCollection<UksActivity>('uks_activities', 80),
          user.role === 'kepala_sekolah'
            ? Promise.resolve<ParentalConsent[]>([])
            : fetchCollection<ParentalConsent>('parental_consents', 80),
          fetchCollection<UksNotification>('notifications', 40),
        ]);
        setClasses(cls);
        setStudents(sts);
        setVisits(vst);
        setTeacherReports(trp);
        setMeasurements(ms);
        setScreenings(sc);
        setFirstAidRecords(fa);
        setInventory(inv);
        setTransactions(tx);
        setAdministrations(adm);
        setReferrals(ref);
        setActivities(act);
        setConsents(cns);
        setNotifications(ntf);

        if (user.role === 'admin' || user.role === 'kepala_sekolah') {
          setUsersList(await fetchCollection<AppUser>('users', 100));
        }
        if (user.role === 'admin') {
          const [logs, invites] = await Promise.all([
            fetchCollection<AuditLog>('audit_logs', 80),
            fetchCollection<RoleInvite>('role_invites', 60),
          ]);
          setAuditLogs(logs);
          setRoleInvites(invites);
        }
      } else if (user.role === 'guru') {
        const [cls, sts, trp, act, ntf] = await Promise.all([
          fetchCollection<SchoolClass>('classes', 50),
          fetchCollection<Student>('students', 150),
          fetchCollection<TeacherReport>('teacher_reports', 80, [where('teacherUid', '==', user.uid)]),
          fetchCollection<UksActivity>('uks_activities', 60),
          fetchCollection<UksNotification>('notifications', 30, [where('recipientRole', '==', 'guru')]),
        ]);
        setClasses(cls);
        setStudents(sts);
        setTeacherReports(trp);
        setActivities(act);
        setNotifications(ntf);
      } else {
        // Orang Tua: strictly linked children only
        const [sts, vst, cns, ntf] = await Promise.all([
          fetchCollection<Student>('students', 20, [where('parentUid', '==', user.uid)]),
          fetchCollection<UksVisit>('uks_visits', 40, [where('parentUid', '==', user.uid)]),
          fetchCollection<ParentalConsent>('parental_consents', 20, [where('parentUid', '==', user.uid)]),
          fetchCollection<UksNotification>('notifications', 30, [where('recipientUid', '==', user.uid)]),
        ]);
        setStudents(sts);
        setVisits(vst);
        setConsents(cns);
        setNotifications(ntf);
      }
    } catch (err) {
      console.error('Data load error:', err);
      showToast('Sebagian Data Tidak Dapat Dimuat', 'Pastikan peran akun Anda sudah sesuai.', 'warning');
    } finally {
      setLoadingData(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    if (user && user.status === 'aktif' && emailVerifiedState) {
      loadAllData();
    }
  }, [user, emailVerifiedState, loadAllData]);

  // Ensure active page is allowed for preview role
  useEffect(() => {
    const allowed = NAV_ITEMS.filter((i) => i.roles.includes(effectiveRole));
    if (!allowed.some((i) => i.key === activePage)) {
      setActivePage('dashboard');
    }
  }, [effectiveRole, activePage]);

  const handleSeedDemo = async () => {
    if (!user || user.role !== 'admin') return;
    setSeeding(true);
    try {
      await seedDemoData(user);
      showToast('Data Contoh Berhasil Dimuat', 'Seluruh data demo diberi label simulasi dan bukan rekam kesehatan sebenarnya.');
      await loadAllData();
    } catch {
      showToast('Gagal Memuat Data Contoh', 'Periksa koneksi Firestore dan hak akses Admin.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await updateDocumentFields('notifications', id, { read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      showToast('Gagal Memperbarui Notifikasi', 'Coba lagi beberapa saat.', 'warning');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#243B64]/20 border-t-[#243B64] rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#243B64]">Memuat UKS Digital SD Islam Al Ikhlas...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (!emailVerifiedState) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-[#E2E4E8] rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#243B64]">Verifikasi Email Diperlukan</h1>
          <p className="text-sm text-[#646A74] leading-relaxed">
            Demi keamanan data kesehatan siswa, silakan buka tautan verifikasi yang telah dikirim ke{' '}
            <strong className="text-[#243B64]">{user.email}</strong>.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
            <button
              type="button"
              onClick={async () => {
                if (auth.currentUser) {
                  await auth.currentUser.reload();
                  if (auth.currentUser.emailVerified) {
                    await auth.currentUser.getIdToken(true);
                    window.location.reload();
                  } else {
                    showToast('Belum Terverifikasi', 'Periksa kotak masuk atau folder spam email Anda.', 'warning');
                  }
                }
              }}
              className="px-4 py-2 bg-[#243B64] text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Saya Sudah Verifikasi
            </button>
            <button
              type="button"
              onClick={async () => {
                if (auth.currentUser) {
                  await sendEmailVerification(auth.currentUser);
                  showToast('Email Terkirim', 'Tautan verifikasi dikirim ulang.');
                }
              }}
              className="px-4 py-2 border border-[#D4D8DF] text-[#243B64] text-sm font-medium rounded-lg cursor-pointer"
            >
              Kirim Ulang
            </button>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="text-xs text-[#646A74] hover:underline cursor-pointer"
          >
            Keluar / Ganti Akun
          </button>
        </div>
      </div>
    );
  }

  if (user.status === 'nonaktif') {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-[#E2E4E8] rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#243B64]">Akun Dinonaktifkan</h1>
          <p className="text-sm text-[#646A74]">
            Akun Anda saat ini berstatus nonaktif. Silakan hubungi Admin SD Islam Al Ikhlas.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-4 py-2 bg-[#243B64] text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    if (loadingData && students.length === 0 && visits.length === 0) {
      return <SkeletonRows rows={6} cols={5} />;
    }

    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            user={user}
            activeRole={effectiveRole}
            visits={visits}
            inventory={inventory}
            screenings={screenings}
            activities={activities}
            teacherReports={teacherReports}
            loading={loadingData}
            onNavigate={setActivePage}
            onSeedDemo={handleSeedDemo}
            seeding={seeding}
          />
        );
      case 'visits':
        return (
          <VisitsPage
            user={user}
            activeRole={effectiveRole}
            students={students}
            visits={visits}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'teacher_reports':
        return (
          <TeacherReportsPage
            user={user}
            activeRole={effectiveRole}
            students={students}
            reports={teacherReports}
            onReload={loadAllData}
          />
        );
      case 'students':
        return (
          <StudentsPage
            user={user}
            activeRole={effectiveRole}
            students={students}
            classes={classes}
            visits={visits}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'health':
        return (
          <HealthMonitoringPage
            user={user}
            activeRole={effectiveRole}
            students={students}
            measurements={measurements}
            screenings={screenings}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'first_aid':
        return (
          <FirstAidPage
            user={user}
            students={students}
            records={firstAidRecords}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'inventory':
        return (
          <InventoryPage
            user={user}
            activeRole={effectiveRole}
            items={inventory}
            transactions={transactions}
            administrations={administrations}
            students={students}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'referrals':
        return (
          <ReferralsPage
            user={user}
            activeRole={effectiveRole}
            students={students}
            referrals={referrals}
            onReload={loadAllData}
          />
        );
      case 'activities':
        return (
          <ActivitiesPage
            user={user}
            activeRole={effectiveRole}
            activities={activities}
            settings={settings}
            onReload={loadAllData}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            activeRole={effectiveRole}
            visits={visits}
            measurements={measurements}
            screenings={screenings}
            inventory={inventory}
            transactions={transactions}
            activities={activities}
            settings={settings}
          />
        );
      case 'parent_portal':
        return (
          <ParentPortalPage
            user={user}
            students={students}
            visits={visits}
            consents={consents}
            onReload={loadAllData}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            user={user}
            settings={settings}
            users={usersList}
            roleInvites={roleInvites}
            classes={classes}
            auditLogs={auditLogs}
            onReload={loadAllData}
            onSeedDemo={handleSeedDemo}
            seeding={seeding}
          />
        );
      default:
        return null;
    }
  };

  return (
    <AppShell
      user={user}
      activeRole={effectiveRole}
      onPreviewRoleChange={(r) => setPreviewRole(r)}
      settings={settings}
      activePage={activePage}
      onNavigate={setActivePage}
      notifications={notifications}
      onMarkNotifRead={handleMarkNotifRead}
      onSignOut={() => signOut(auth)}
    >
      {renderPage()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <UksAppContent />
      </ToastProvider>
    </ErrorBoundary>
  );
}
