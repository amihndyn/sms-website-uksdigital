import { useMemo, useState } from 'react';
import {
  ClipboardList,
  Clock,
  CalendarRange,
  CheckCircle2,
  AlertCircle,
  PackageX,
  Plus,
  Database,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  AppUser,
  HealthScreening,
  MedicationInventory,
  TeacherReport,
  UksActivity,
  UksVisit,
  UserRole,
  formatIndonesianDate,
  getJakartaDateString,
  isNearExpiry,
} from '../types/uks';
import {
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  btnGoldClass,
  btnPrimaryClass,
  btnSecondaryClass,
} from '../components/ui/Primitives';
import { NavKey } from '../components/AppShell';

const CHART_COLORS = ['#243B64', '#C6A66B', '#3D5A80', '#9E7E42', '#7B8CA8', '#9E2118', '#526584'];

export function DashboardPage({
  user,
  activeRole,
  visits,
  inventory,
  screenings,
  activities,
  teacherReports,
  loading,
  onNavigate,
  onSeedDemo,
  seeding,
}: {
  user: AppUser;
  activeRole: UserRole;
  visits: UksVisit[];
  inventory: MedicationInventory[];
  screenings: HealthScreening[];
  activities: UksActivity[];
  teacherReports: TeacherReport[];
  loading: boolean;
  onNavigate: (page: NavKey) => void;
  onSeedDemo: () => void;
  seeding: boolean;
}) {
  const [periodFilter, setPeriodFilter] = useState<'7d' | '30d' | 'all'>('30d');
  const today = getJakartaDateString();
  const currentMonthPrefix = today.slice(0, 7);

  const canSeePatientIdentity = activeRole === 'admin' || activeRole === 'petugas_uks';

  const stats = useMemo(() => {
    const todayVisits = visits.filter((v) => v.visitDate === today).length;
    const activeHandling = visits.filter((v) =>
      ['Menunggu Penanganan', 'Sedang Ditangani', 'Dalam Pemantauan'].includes(v.status)
    ).length;
    const monthVisits = visits.filter((v) => v.visitDate.startsWith(currentMonthPrefix)).length;
    const completedCases = visits.filter((v) => v.status === 'Selesai').length;
    const followUpCases = visits.filter((v) =>
      ['Menghubungi Orang Tua', 'Dirujuk', 'Dalam Pemantauan'].includes(v.status)
    ).length;
    const lowStockCount = inventory.filter(
      (item) => !item.archived && (item.stock <= item.minStock || isNearExpiry(item.expiryDate))
    ).length;
    return {
      todayVisits,
      activeHandling,
      monthVisits,
      completedCases,
      followUpCases,
      lowStockCount,
    };
  }, [visits, inventory, today, currentMonthPrefix]);

  const filteredVisits = useMemo(() => {
    if (periodFilter === 'all') return visits;
    const days = periodFilter === '7d' ? 7 : 30;
    const cutoff = new Date(`${today}T00:00:00+07:00`);
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return visits.filter((v) => v.visitDate >= cutoffStr);
  }, [visits, periodFilter, today]);

  // Daily visits chart (last 7 days)
  const dailyData = useMemo(() => {
    const days: { date: string; label: string; jumlah: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(`${today}T12:00:00+07:00`);
      dt.setDate(dt.getDate() - i);
      const iso = dt.toISOString().slice(0, 10);
      days.push({
        date: iso,
        label: dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        jumlah: visits.filter((v) => v.visitDate === iso).length,
      });
    }
    return days;
  }, [visits, today]);

  // Monthly visits chart
  const monthlyData = useMemo(() => {
    const map = new Map<string, number>();
    visits.forEach((v) => {
      const key = v.visitDate.slice(0, 7);
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, jumlah]) => ({
        bulan: month,
        jumlah,
      }));
  }, [visits]);

  // Complaints distribution
  const complaintData = useMemo(() => {
    const map = new Map<string, number>();
    filteredVisits.forEach((v) => {
      map.set(v.complaintCategory, (map.get(v.complaintCategory) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [filteredVisits]);

  // Visits by class
  const classData = useMemo(() => {
    const map = new Map<string, number>();
    filteredVisits.forEach((v) => {
      map.set(v.className, (map.get(v.className) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([kelas, jumlah]) => ({ kelas: `Kls ${kelas}`, jumlah }))
      .sort((a, b) => a.kelas.localeCompare(b.kelas));
  }, [filteredVisits]);

  // Screenings by category
  const screeningStats = useMemo(() => {
    const map = new Map<string, number>();
    screenings.forEach((s) => {
      map.set(s.category, (map.get(s.category) || 0) + 1);
    });
    return Array.from(map.entries()).map(([kategori, jumlah]) => ({ kategori, jumlah }));
  }, [screenings]);

  const recentVisits = useMemo(() => {
    return [...visits]
      .sort((a, b) => `${b.visitDate} ${b.checkInTime}`.localeCompare(`${a.visitDate} ${a.checkInTime}`))
      .slice(0, 8);
  }, [visits]);

  // Tailored view for Guru
  if (activeRole === 'guru') {
    const myReports = teacherReports;
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Assalamu'alaikum, ${user.displayName}`}
          description="Laporkan siswa yang memerlukan bantuan UKS dan pantau status penanganannya secara real-time."
          actions={
            <button type="button" onClick={() => onNavigate('teacher_reports')} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Buat Laporan Siswa
            </button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Total Laporan Dikirim" value={myReports.length} icon={<ClipboardList className="w-5 h-5" />} emphasis="navy" />
          <StatCard label="Menunggu / Ditangani" value={myReports.filter((r) => r.status !== 'Selesai').length} icon={<Clock className="w-5 h-5" />} emphasis="amber" />
          <StatCard label="Laporan Selesai" value={myReports.filter((r) => r.status === 'Selesai').length} icon={<CheckCircle2 className="w-5 h-5" />} emphasis="gold" />
        </div>
        <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#243B64]">Agenda Program UKS Terdekat</h2>
            <button type="button" onClick={() => onNavigate('activities')} className="text-xs font-medium text-[#243B64] hover:underline inline-flex items-center gap-1 cursor-pointer">
              Lihat semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {activities.length === 0 ? (
            <p className="text-sm text-[#646A74] py-4">Belum ada agenda kegiatan UKS terjadwal.</p>
          ) : (
            <div className="divide-y divide-[#E2E4E8]">
              {activities.slice(0, 4).map((act) => (
                <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#243B64]">{act.title}</p>
                    <p className="text-xs text-[#646A74]">
                      {formatIndonesianDate(act.activityDate)} · {act.location}
                    </p>
                  </div>
                  <StatusBadge status={act.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Tailored view for Orang Tua
  if (activeRole === 'orang_tua') {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Assalamu'alaikum, ${user.displayName}`}
          description="Pantau pemberitahuan kunjungan UKS, tindak lanjut, dan perbarui kontak darurat ananda melalui Portal Orang Tua."
          actions={
            <button type="button" onClick={() => onNavigate('parent_portal')} className={btnPrimaryClass}>
              Buka Portal Orang Tua
              <ArrowRight className="w-4 h-4" />
            </button>
          }
        />
        <div className="bg-white border border-[#E2E4E8] rounded-xl p-6 flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FAF5EB] text-[#9E7E42] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#243B64]">Perlindungan Privasi Ananda</h2>
            <p className="text-sm text-[#646A74] mt-1 leading-relaxed">
              Demi keamanan data kesehatan siswa, akun orang tua hanya dapat melihat informasi anak
              yang telah dihubungkan oleh Admin Sekolah. Silakan hubungi petugas UKS apabila ananda
              belum tertaut pada akun Anda.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Pelayanan UKS"
        description={
          canSeePatientIdentity
            ? 'Ringkasan aktivitas pelayanan kesehatan siswa, pemantauan kasus aktif, dan kondisi persediaan P3K.'
            : 'Ringkasan statistik agregat pelayanan UKS SD Islam Al Ikhlas. Identitas pribadi siswa disamarkan demi privasi.'
        }
        actions={
          <>
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E4E8] rounded-lg">
              {([
                ['7d', '7 Hari'],
                ['30d', '30 Hari'],
                ['all', 'Semua'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriodFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    periodFilter === key
                      ? 'bg-[#243B64] text-white'
                      : 'text-[#646A74] hover:text-[#243B64]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {canSeePatientIdentity && (
              <button type="button" onClick={() => onNavigate('visits')} className={btnPrimaryClass}>
                <Plus className="w-4 h-4" />
                Catat Kunjungan
              </button>
            )}
          </>
        }
      />

      {/* Explicit Demo Seeder Callout if empty for Admin */}
      {!loading && visits.length === 0 && user.role === 'admin' && (
        <div className="bg-[#FAF5EB] border border-[#E5D3AD] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#9E7E42] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#243B64]">Mulai dengan Data Contoh (Simulasi)</p>
              <p className="text-xs text-[#646A74] mt-0.5 leading-relaxed">
                Basis data masih kosong. Anda dapat memuat contoh kelas, siswa, kunjungan, inventaris P3K, dan kegiatan untuk pengujian sistem. Semua data contoh diberi label bukan rekam kesehatan sebenarnya.
              </p>
            </div>
          </div>
          <button type="button" onClick={onSeedDemo} disabled={seeding} className={btnGoldClass}>
            {seeding ? 'Memuat...' : 'Muat Data Contoh'}
          </button>
        </div>
      )}

      {/* 6 Primary Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Total Kunjungan Hari Ini"
          value={stats.todayVisits}
          subtext={formatIndonesianDate(today)}
          icon={<ClipboardList className="w-5 h-5" />}
          emphasis="navy"
          onClick={() => onNavigate('visits')}
        />
        <StatCard
          label="Siswa Sedang Ditangani"
          value={stats.activeHandling}
          subtext="Menunggu, ditangani, atau dipantau"
          icon={<Clock className="w-5 h-5" />}
          emphasis="amber"
          onClick={() => onNavigate('visits')}
        />
        <StatCard
          label="Total Kunjungan Bulan Ini"
          value={stats.monthVisits}
          subtext={`Periode ${currentMonthPrefix}`}
          icon={<CalendarRange className="w-5 h-5" />}
          emphasis="default"
        />
        <StatCard
          label="Kasus Telah Selesai"
          value={stats.completedCases}
          subtext="Kunjungan tercatat tuntas"
          icon={<CheckCircle2 className="w-5 h-5" />}
          emphasis="gold"
        />
        <StatCard
          label="Kasus Perlu Tindak Lanjut"
          value={stats.followUpCases}
          subtext="Pemantauan, hubungi wali, atau rujukan"
          icon={<AlertCircle className="w-5 h-5" />}
          emphasis="crimson"
          onClick={() => onNavigate('referrals')}
        />
        <StatCard
          label="Stok Menipis / Hampir ED"
          value={stats.lowStockCount}
          subtext="Obat & perlengkapan P3K perlu dicek"
          icon={<PackageX className="w-5 h-5" />}
          emphasis={stats.lowStockCount > 0 ? 'crimson' : 'default'}
          onClick={() => onNavigate('inventory')}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#243B64] mb-1">Kunjungan UKS Per Hari (7 Hari Terakhir)</h2>
          <p className="text-xs text-[#646A74] mb-4">Jumlah kunjungan harian siswa</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF1" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#646A74' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#646A74' }} />
                <Tooltip />
                <Line type="monotone" dataKey="jumlah" name="Kunjungan" stroke="#243B64" strokeWidth={2.5} dot={{ r: 4, fill: '#C6A66B', stroke: '#243B64' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#243B64] mb-1">Kunjungan Berdasarkan Kelas</h2>
          <p className="text-xs text-[#646A74] mb-4">Persebaran kunjungan sesuai filter periode</p>
          <div className="h-[240px]">
            {classData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#646A74]">Belum ada data kunjungan</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF1" />
                  <XAxis dataKey="kelas" tick={{ fontSize: 11, fill: '#646A74' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#646A74' }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" name="Kunjungan" fill="#243B64" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#243B64] mb-1">Distribusi Kategori Keluhan</h2>
          <p className="text-xs text-[#646A74] mb-4">Klasifikasi pelaporan administratif (bukan diagnosis)</p>
          <div className="h-[240px]">
            {complaintData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#646A74]">Belum ada data keluhan</div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center h-full gap-4">
                <div className="w-full sm:w-1/2 h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={complaintData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                        {complaintData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full sm:w-1/2 space-y-2">
                  {complaintData.map((entry, idx) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate text-[#30343B]">{entry.name}</span>
                      </div>
                      <span className="font-semibold text-[#243B64] tabular-nums">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E2E4E8] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#243B64] mb-1">Perbandingan Kunjungan Per Bulan & Skrining</h2>
          <p className="text-xs text-[#646A74] mb-4">Tren bulanan serta jumlah pemeriksaan berkala</p>
          <div className="h-[155px]">
            {monthlyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#646A74]">Belum ada tren bulanan</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF1" />
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#646A74' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#646A74' }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" name="Total Kunjungan" fill="#C6A66B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-[#E2E4E8] flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646A74]">
            <span>Total Pemeriksaan Berkala: <strong className="text-[#243B64] tabular-nums">{screenings.length}</strong></span>
            {screeningStats.slice(0, 2).map((s) => (
              <span key={s.kategori}>
                {s.kategori}: <strong className="text-[#243B64] tabular-nums">{s.jumlah}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activities Table */}
      <div className="bg-white border border-[#E2E4E8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E4E8] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#243B64]">Aktivitas Kunjungan Terbaru</h2>
            <p className="text-xs text-[#646A74]">
              {canSeePatientIdentity
                ? 'Menampilkan riwayat kunjungan terkini dari database.'
                : 'Nama siswa disamarkan untuk perlindungan privasi rekam kesehatan.'}
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('visits')} className={btnSecondaryClass}>
            Lihat Semua
          </button>
        </div>

        {recentVisits.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Belum Ada Kunjungan Tercatat"
              description="Catat kunjungan pertama siswa ke UKS untuk mulai memantau pelayanan kesehatan sekolah."
              action={
                canSeePatientIdentity ? (
                  <button type="button" onClick={() => onNavigate('visits')} className={btnPrimaryClass}>
                    Catat Kunjungan Pertama
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F4] text-xs font-medium text-[#646A74] border-b border-[#E2E4E8]">
                <tr>
                  <th className="px-5 py-3">Siswa</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Waktu Kunjungan</th>
                  <th className="px-4 py-3">Kategori Keluhan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E8]">
                {recentVisits.map((v, i) => (
                  <tr key={v.id} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="px-5 py-3.5 font-medium text-[#243B64] whitespace-nowrap">
                      {canSeePatientIdentity ? v.studentName : `Siswa #${String(i + 1).padStart(2, '0')} (Anonim)`}
                    </td>
                    <td className="px-4 py-3.5 text-[#30343B] whitespace-nowrap">{v.className}</td>
                    <td className="px-4 py-3.5 text-[#646A74] tabular-nums whitespace-nowrap">
                      {formatIndonesianDate(v.visitDate)} · {v.checkInTime}
                    </td>
                    <td className="px-4 py-3.5 text-[#30343B]">{v.complaintCategory}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="px-4 py-3.5 text-[#646A74] whitespace-nowrap">{v.staffName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
