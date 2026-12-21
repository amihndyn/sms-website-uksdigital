import { ReactNode, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardPlus,
  Activity,
  Bandage,
  Package,
  Share2,
  CalendarDays,
  FileBarChart2,
  Settings,
  MessageSquarePlus,
  HeartHandshake,
  Bell,
  PhoneCall,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Menu,
  X,
  Eye,
} from 'lucide-react';
import {
  AppUser,
  ROLE_LABELS,
  SystemSettings,
  UksNotification,
  UserRole,
  formatIndonesianDate,
} from '../types/uks';
import { Modal, StatusBadge } from './ui/Primitives';

const EMBLEM_IMG = '/src/assets/images/al_ikhlas_emblem_1797845305850.jpg';

export type NavKey =
  | 'dashboard'
  | 'visits'
  | 'teacher_reports'
  | 'students'
  | 'health'
  | 'first_aid'
  | 'inventory'
  | 'referrals'
  | 'activities'
  | 'reports'
  | 'parent_portal'
  | 'settings';

interface NavItem {
  key: NavKey;
  label: string;
  icon: ReactNode;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'guru', 'kepala_sekolah', 'orang_tua'] },
  { key: 'visits', label: 'Kunjungan UKS', icon: <ClipboardPlus className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'kepala_sekolah'] },
  { key: 'teacher_reports', label: 'Laporan Guru', icon: <MessageSquarePlus className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'guru'] },
  { key: 'students', label: 'Data Siswa', icon: <Users className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'guru', 'kepala_sekolah'] },
  { key: 'health', label: 'Pemeriksaan', icon: <Activity className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'kepala_sekolah'] },
  { key: 'first_aid', label: 'Pertolongan Pertama', icon: <Bandage className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks'] },
  { key: 'inventory', label: 'Obat & P3K', icon: <Package className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'kepala_sekolah'] },
  { key: 'referrals', label: 'Rujukan', icon: <Share2 className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'kepala_sekolah'] },
  { key: 'activities', label: 'Program UKS', icon: <CalendarDays className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'guru', 'kepala_sekolah'] },
  { key: 'reports', label: 'Laporan & Ekspor', icon: <FileBarChart2 className="w-[18px] h-[18px]" />, roles: ['admin', 'petugas_uks', 'kepala_sekolah'] },
  { key: 'parent_portal', label: 'Portal Orang Tua', icon: <HeartHandshake className="w-[18px] h-[18px]" />, roles: ['admin', 'orang_tua'] },
  { key: 'settings', label: 'Pengaturan', icon: <Settings className="w-[18px] h-[18px]" />, roles: ['admin'] },
];

export function AppShell({
  user,
  activeRole,
  onPreviewRoleChange,
  settings,
  activePage,
  onNavigate,
  notifications,
  onMarkNotifRead,
  onSignOut,
  children,
}: {
  user: AppUser;
  activeRole: UserRole;
  onPreviewRoleChange: (role: UserRole) => void;
  settings: SystemSettings;
  activePage: NavKey;
  onNavigate: (key: NavKey) => void;
  notifications: UksNotification[];
  onMarkNotifRead: (id: string) => void;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [emblemErr, setEmblemErr] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(activeRole));
  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeNavObj = NAV_ITEMS.find((n) => n.key === activePage);

  const handleSelectNav = (key: NavKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  const renderSidebarBody = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#243B64] text-white select-none">
      {/* Brand Header */}
      <div className={`flex items-center h-16 px-4 border-b border-white/10 shrink-0 ${collapsed && !isMobile ? 'justify-center' : 'justify-between gap-2'}`}>
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
        >
          {!emblemErr ? (
            <img
              src={EMBLEM_IMG}
              alt="SD Islam Al Ikhlas"
              referrerPolicy="no-referrer"
              onError={() => setEmblemErr(true)}
              className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#C6A66B] text-[#1B2D4E] flex items-center justify-center font-display font-bold text-sm shrink-0">
              AI
            </div>
          )}
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="font-display font-semibold text-sm text-white truncate">UKS Digital</p>
              <p className="text-[11px] text-[#E5D5B5] truncate">{settings.schoolName}</p>
            </div>
          )}
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll py-4 px-2.5 space-y-1">
        {visibleNav.map((item) => {
          const isActive = activePage === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectNav(item.key)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`w-full flex items-center gap-3 min-h-[42px] px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#C6A66B] text-[#1B2D4E]'
                  : 'text-[#DCE3EF] hover:bg-white/10 hover:text-white'
              } ${collapsed && !isMobile ? 'justify-center px-0' : ''}`}
            >
              <span className="shrink-0">{item.icon}</span>
              {(!collapsed || isMobile) && <span className="truncate whitespace-nowrap">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom Collapse & Sign Out */}
      <div className="p-2.5 border-t border-white/10 space-y-1 shrink-0">
        {isMobile && user.role === 'admin' && (
          <div className="flex items-center gap-2 px-3 py-2 mb-1 rounded-lg bg-white/10">
            <Eye className="w-4 h-4 text-[#C6A66B] shrink-0" />
            <select
              aria-label="Pratinjau peran"
              value={activeRole}
              onChange={(e) => {
                onPreviewRoleChange(e.target.value as UserRole);
                setMobileOpen(false);
              }}
              className="w-full text-xs font-medium text-white bg-transparent focus:outline-none cursor-pointer"
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                <option key={r} value={r} className="text-[#243B64]">
                  Lihat: {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`w-full flex items-center gap-3 min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#CBD5E6] hover:bg-white/10 hover:text-white transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            {!collapsed && <span>Perkecil Menu</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className={`w-full flex items-center gap-3 min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#F5D6D2] hover:bg-[#9E2118]/35 transition-colors cursor-pointer ${
            collapsed && !isMobile ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F0E6] text-[#30343B] flex">
      {/* Desktop Sidebar (fixed to viewport so it never gets cut off while scrolling) */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 h-dvh transition-[width] duration-200 z-30 no-print print:hidden ${
          collapsed ? 'w-[74px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-[#1B2D4E]/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[268px] max-w-[85vw] h-dvh shadow-xl z-10">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-[padding-left] duration-200 print:pl-0 ${
          collapsed ? 'lg:pl-[74px]' : 'lg:pl-[258px]'
        }`}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E4E8] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-[#243B64] hover:bg-[#F2F3F5] cursor-pointer shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-display font-semibold text-[#243B64] truncate">
                {activeNavObj?.label || 'Dashboard'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#646A74] truncate">
                {settings.schoolName} · Tahun Ajaran {settings.academicYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Admin-only Role View Preview */}
            {user.role === 'admin' && (
              <div className="hidden md:flex items-center gap-1.5 bg-[#FAF5EB] border border-[#E7D8B6] rounded-lg px-2.5 h-9">
                <Eye className="w-3.5 h-3.5 text-[#9E7E42] shrink-0" />
                <select
                  aria-label="Pratinjau peran"
                  value={activeRole}
                  onChange={(e) => onPreviewRoleChange(e.target.value as UserRole)}
                  className="text-xs font-medium text-[#243B64] bg-transparent focus:outline-none cursor-pointer"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      Lihat: {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Quick Emergency Contact Button */}
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#FDF0EE] border border-[#EFC7C3] text-[#9E2118] text-xs font-medium hover:bg-[#F9DFDC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kontak Darurat</span>
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#243B64] hover:bg-[#F2F3F5] border border-[#E2E4E8] transition-colors cursor-pointer shrink-0"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9E2118] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* User Profile */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-[#E2E4E8]">
              <div className="w-9 h-9 rounded-lg bg-[#243B64] text-[#C6A66B] font-display font-semibold text-xs flex items-center justify-center shrink-0">
                {(user.displayName || user.email).slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden xl:block text-left leading-tight">
                <p className="text-xs font-semibold text-[#243B64] max-w-[140px] truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] text-[#646A74]">{ROLE_LABELS[activeRole]}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Active Preview Banner if Admin switches role */}
        {user.role === 'admin' && activeRole !== 'admin' && (
          <div className="bg-[#FAF5EB] border-b border-[#E7D8B6] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs text-[#243B64] no-print">
            <span>
              Sedang menampilkan mode pratinjau untuk peran <strong>{ROLE_LABELS[activeRole]}</strong>.
            </span>
            <button
              type="button"
              onClick={() => onPreviewRoleChange('admin')}
              className="font-medium underline cursor-pointer shrink-0"
            >
              Kembali ke Admin
            </button>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* Quiet Footer Disclaimer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-[#E6DFD2] text-[11px] text-[#646A74] flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
          <span>
            UKS Digital · {settings.schoolName} · {settings.operatingHours}
          </span>
          <span>
            Sistem administrasi & dokumentasi — bukan alat diagnosis medis atau resep obat.
          </span>
        </footer>
      </div>

      {/* Emergency Contacts Modal */}
      <Modal
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        title="Kontak Darurat Sekolah"
        subtitle="Gunakan segera apabila terjadi situasi darurat. Jangan menunda pertolongan demi mengisi formulir."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FDF0EE] border border-[#EFC7C3] text-xs text-[#9E2118] leading-relaxed">
            <strong>Prosedur Segera:</strong> Jika siswa mengalami kesulitan bernapas, penurunan
            kesadaran, kejang, perdarahan berat, reaksi alergi berat, atau cedera serius — segera
            aktifkan prosedur darurat sekolah, hubungi kontak di bawah, dan cari bantuan medis.
          </div>
          <div className="divide-y divide-[#E2E4E8] border border-[#E2E4E8] rounded-xl overflow-hidden">
            {(settings.emergencyContacts || []).map((contact, idx) => (
              <div key={idx} className="px-4 py-3.5 bg-white flex items-center gap-3 text-sm text-[#30343B]">
                <PhoneCall className="w-4 h-4 text-[#9E2118] shrink-0" />
                <span className="tabular-nums">{contact}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Pemberitahuan Layanan UKS"
        subtitle="Pesan ringkas tanpa menampilkan rekam kesehatan sensitif."
        maxWidth="max-w-lg"
      >
        {notifications.length === 0 ? (
          <p className="text-sm text-[#646A74] py-8 text-center">Belum ada notifikasi baru.</p>
        ) : (
          <div className="divide-y divide-[#E2E4E8]">
            {notifications.map((n) => (
              <div key={n.id} className={`py-3.5 flex items-start justify-between gap-3 ${n.read ? 'opacity-70' : ''}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-[#243B64]">{n.title}</p>
                    {!n.read && <StatusBadge status="Perlu Segera" />}
                  </div>
                  <p className="text-xs text-[#646A74] mt-1 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] text-[#8E95A0] mt-1">
                    {formatIndonesianDate(n.createdAt)}
                  </p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => onMarkNotifRead(n.id)}
                    className="text-xs font-medium text-[#243B64] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
