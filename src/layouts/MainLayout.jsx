import { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { canOpenProjectBoard, canPromptForIdea } from '../utils/projectBoardAccess';
import { useAuth } from '../context/AuthContext';
import {
    LayoutDashboard,
    Users,
    FileText,
    LogOut,
    Menu,
    X,
    ChevronRight,
    Search,
    Network,
    Clock,
    Calendar,
    CalendarRange,
    Flag,
    Shield,
    Database,
    Monitor,
    Utensils,
    UserCog,
    Package,
    Layers3,
    Contact,
    MessageSquare,
    Coffee,
    AlertTriangle,
    BookOpen,
    HeartPulse,
    HeartHandshake,
    ShoppingCart,
    BarChart3,
    Calculator,
    Megaphone,
    Send
} from 'lucide-react';
import clsx from 'clsx';
import { message } from 'antd';

import api from '../services/api';
import useSmartPolling from '../hooks/useSmartPolling';

import NotificationBell from '../components/NotificationBell';
import ModalOverlay from '../components/ui/ModalOverlay';
import SystemMessagePopup from '../components/SystemMessagePopup';
import NotificationPopup from '../components/NotificationPopup';
import TelegramConnectPrompt from '../components/TelegramConnectPrompt';
import useTelegramStatus from '../hooks/useTelegramStatus';

const IdeaReminder = lazy(() => import('../pages/admin/program-projects/IdeaReminder'));

// Module-level cache for today_summary to avoid duplicate calls (MainLayout + Dashboard)
let _breakSummaryCache = { data: null, fetchedAt: 0 };
const BREAK_SUMMARY_MIN_INTERVAL = 20000; // 20 seconds

const MainLayout = () => {
    const { user, logout, hasPermission } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const { status: telegramStatus } = useTelegramStatus();

    // Sidebar State - Default closed on mobile (< 768px)
    const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);

    // Shift State
    const [isShiftActive, setIsShiftActive] = useState(false);
    const [shiftLoading, setShiftLoading] = useState(false);

    // Break summary from today_summary (same source as Dashboard KALAN MOLA)
    const [breakSummary, setBreakSummary] = useState(null);

    // Profile Reminder Popup (DB-backed via ui_preferences)
    const [showProfileReminder, setShowProfileReminder] = useState(false);

    useEffect(() => {
        if (user) {
            setShowProfileReminder(!user?.ui_preferences?.profile_reminder_dismissed);
        }
    }, [user]);

    // Handle Resize
    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            setIsSidebarOpen(prev => {
                if (!mobile && !prev) return true;
                if (mobile && prev) return false;
                return prev;
            });
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Check status on mount (CARDLESS_CLOCK yetkisi olanlar)
    useEffect(() => {
        if (hasPermission('CARDLESS_CLOCK')) {
            checkShiftStatus();
        }
    }, [hasPermission]);

    // Close sidebar on route change if mobile
    useEffect(() => {
        if (isMobile) {
            setIsSidebarOpen(false);
        }
    }, [location.pathname, isMobile]);

    // Poll today_summary for break indicator (same API as Dashboard KALAN MOLA)
    // Uses module-level cache to skip call if fetched <20s ago (avoids overlap with Dashboard polling)
    const fetchBreakSummary = useCallback(async () => {
        try {
            const now = Date.now();
            if (_breakSummaryCache.data && (now - _breakSummaryCache.fetchedAt) < BREAK_SUMMARY_MIN_INTERVAL) {
                setBreakSummary(_breakSummaryCache.data);
                return;
            }
            const res = await api.get('/attendance/today_summary/');
            _breakSummaryCache = { data: res.data, fetchedAt: Date.now() };
            setBreakSummary(res.data);
        } catch {
            // Silently ignore - non-critical UI feature
        }
    }, []);

    useEffect(() => { fetchBreakSummary(); }, [fetchBreakSummary]);
    useSmartPolling(fetchBreakSummary, 30000, true);

    const checkShiftStatus = async () => {
        try {
            const response = await api.get('/attendance/current_status/');
            setIsShiftActive(response.data.is_inside);
        } catch (error) {
            console.error('Shift status check failed:', error);
        }
    };

    const handleShiftToggle = async () => {
        setShiftLoading(true);
        try {
            const response = await api.post('/attendance/cardless-clock/');
            if (response.data.success) {
                const isNowActive = response.data.direction === 'IN';
                setIsShiftActive(isNowActive);
                message.success(response.data.message);
                checkShiftStatus();
            }
        } catch (error) {
            message.error(error.response?.data?.error || 'İşlem başarısız.');
        } finally {
            setShiftLoading(false);
        }
    };

    const navItems = [
        // Günlük işlemler
        { path: '/', label: 'Ana Sayfa', icon: LayoutDashboard, permission: null },
        { path: '/admin/program-projects', label: 'Mega Atölye', icon: Layers3, projectBoard: true },
        { path: '/attendance', label: 'Mesai Takibi', icon: Clock, permission: null },
        { path: '/requests', label: 'Talepler', icon: FileText, permission: null },
        { path: '/calendar', label: 'Takvim', icon: Calendar, permission: null },

        // Ekip ve raporlar
        {
            path: '/analytics',
            label: 'Ekip Analizi',
            icon: BarChart3,
            permission: null,
            visibleWhen: (u) => u?.is_manager || u?.has_team || hasPermission('SYSTEM_FULL_ACCESS'),
        },
        { path: '/employees', label: 'Çalışanlar', icon: Users, visibleWhen: u => hasPermission('PAGE_EMPLOYEES') || u?.is_manager || u?.has_team },
        { path: '/reports', label: 'Raporlar', icon: Flag, permission: 'PAGE_REPORTS' },
        { path: '/accounting', label: 'Muhasebe Paneli', icon: Calculator, permission: 'PAGE_ACCOUNTING' },

        // Operasyon ve planlama
        { path: '/meal-orders', label: 'Yemek Sipariş', icon: Utensils, permission: 'PAGE_MEAL_ORDERS' },
        { path: '/procurement', label: 'Tedarik Talepleri', icon: ShoppingCart, permission: 'PAGE_PROCUREMENT' },
        { path: '/health-reports', label: 'Sağlık Raporları', icon: HeartPulse, permission: 'PAGE_HEALTH_REPORTS' },
        { path: '/special-leaves', label: 'Özel İzinler', icon: HeartHandshake, permission: 'PAGE_SPECIAL_LEAVES' },
        { path: '/substitute-management', label: 'Vekalet Yönetimi', icon: UserCog, permission: null, visibleWhen: (u) => u?.has_substitute_context || u?.is_manager || u?.user?.is_superuser },
        { path: '/work-schedules', label: 'Çalışma Takvimleri', icon: CalendarRange, permission: 'PAGE_WORK_SCHEDULES' },

        // Şirket, hesap ve destek
        { path: '/company-directory', label: 'Şirket Rehberi', icon: Contact, permission: null },
        { path: '/organization-chart', label: 'Organizasyon Şeması', icon: Network, permission: 'PAGE_ORG_CHART' },
        { path: '/profile', label: 'Profilim', icon: UserCog, permission: null },
        { path: '/feedback', label: 'Dilek ve Şikayetler', icon: MessageSquare, permission: null },
        { path: '/help', label: 'Yardım', icon: BookOpen, permission: null },

        // Yönetim ve bakım
        { path: '/program-management', label: 'Program Yönetimi', icon: Package, permission: 'PAGE_PROGRAM_MANAGEMENT' },
        { path: '/admin/system-messages', label: 'Sistem Mesajları', icon: Megaphone, permission: 'PAGE_SYSTEM_MESSAGES' },
        { path: '/admin/service-control', label: 'Servis Yönetimi', icon: Monitor, permission: 'PAGE_SYSTEM_HEALTH' },
        { path: '/admin/system-health', label: 'Sistem Sağlığı', icon: Shield, permission: 'PAGE_SYSTEM_HEALTH' },
        { path: '/system-data-management', label: 'Veri Yönetimi', icon: Database, permission: 'PAGE_DATA_MANAGEMENT' },
        { path: '/debug/attendance', label: 'Debug', icon: Database, permission: 'PAGE_DEBUG' },
    ];

    // Admin bypass — Django superuser VEYA backend is_admin flag (SYSTEM_ADMIN role / SYSTEM_FULL_ACCESS)
    const isFullAccessUser = !!(
        user?.user?.is_superuser
        || user?.is_admin
        || (Array.isArray(user?.roles) && user.roles.some((r) => r?.key === 'SYSTEM_ADMIN'))
    );

    const filteredNavItems = navItems.filter(item => {
        if (!user) return false;
        if (item.projectBoard) return canOpenProjectBoard(user);
        if (isFullAccessUser) return true;

        // Hide Admin only items from non-superusers
        if (item.adminOnly) return false;

        // Custom visibility check (e.g., Vekalet Yönetimi only for managers/substitutes)
        if (item.visibleWhen && !item.visibleWhen(user)) return false;

        if (!item.permission) return true;
        const permissions = Array.isArray(item.permission) ? item.permission : [item.permission];
        return permissions.some(p => hasPermission(p));
    });

    const currentPage = filteredNavItems.find(item => item.path === location.pathname);
    const workshop = currentPage?.projectBoard;

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans overflow-hidden" style={workshop ? {height:'100dvh'} : undefined}>
            {/* Sistem Mesajları Pop-up */}
            <SystemMessagePopup />

            {/* Açılışta gösterilen bildirimler */}
            <NotificationPopup />

            {/* Telegram bağlanma daveti */}
            {telegramStatus?.prompt?.show && <TelegramConnectPrompt status={telegramStatus} />}

            {location.pathname === '/' && !showProfileReminder && canPromptForIdea(user, isFullAccessUser) &&
                <Suspense fallback={null}><IdeaReminder key={user.id} employeeId={user.id}/></Suspense>}

            {/* Profile Reminder Popup */}
            <ModalOverlay open={showProfileReminder} onClose={() => setShowProfileReminder(false)} closeOnOverlayClick={false}>
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                                <UserCog size={24} className="text-white" />
                            </div>
                            <div>
                                <h3 className="text-white font-bold text-lg">Profil Bilgilerinizi Güncelleyin</h3>
                                <p className="text-blue-100 text-sm">Hoş geldiniz!</p>
                            </div>
                        </div>
                    </div>
                    {/* Body */}
                    <div className="px-6 py-5">
                        <p className="text-slate-700 text-sm leading-relaxed">
                            E-posta adresinizi, şifrenizi ve iletişim bilgilerinizi lütfen <strong>Profil</strong> sayfasından güncelleyiniz.
                        </p>
                    </div>
                    {/* Footer */}
                    <div className="px-6 pb-5 flex items-center justify-between gap-3">
                        <button
                            onClick={async () => {
                                setShowProfileReminder(false);
                                try {
                                    await api.patch('/employees/me/', {
                                        ui_preferences: { ...user?.ui_preferences, profile_reminder_dismissed: true }
                                    });
                                } catch (e) {
                                    console.error('Failed to save preference:', e);
                                }
                            }}
                            className="px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
                        >
                            Bir Daha Gösterme
                        </button>
                        <button
                            onClick={() => {
                                setShowProfileReminder(false);
                                navigate('/profile');
                            }}
                            className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-blue-500/30 transition-all"
                        >
                            Profil'e Git
                        </button>
                    </div>
                </div>
            </ModalOverlay>

            {/* Mobile Overlay */}
            {isMobile && isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-30 transition-opacity duration-300"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Premium Sidebar */}
            <aside
                className={clsx(
                    "fixed md:relative z-40 h-full transition-all duration-400 cubic-bezier(0.16, 1, 0.3, 1) flex flex-col shadow-2xl overflow-hidden",
                    "bg-[#0F172A] border-r border-white/5",
                    isSidebarOpen ? "w-[280px] translate-x-0" : (isMobile ? "-translate-x-full w-[280px]" : "w-[88px] translate-x-0")
                )}
            >
                {/* Dynamic Background */}
                <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                    <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2"></div>
                </div>

                {/* Logo Section */}
                <div className="p-6 h-24 flex items-center justify-between border-b border-white/5 relative z-10">
                    <div className={clsx("flex items-center gap-4 transition-all duration-300", !isSidebarOpen && !isMobile && "justify-center w-full")}>
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 ring-1 ring-white/10 shrink-0">
                            {isSidebarOpen || isMobile ? (
                                <img src="/mega_logo.png" alt="Mega Portal" className="w-10 h-10 object-contain" />
                            ) : (
                                <span className="text-white font-bold text-lg">M</span>
                            )}
                        </div>

                        {(isSidebarOpen || isMobile) && (
                            <div className="flex flex-col animate-fade-in">
                                <span className="font-bold text-lg tracking-tight text-white leading-tight">
                                    MEGA PORTAL
                                </span>
                                <span className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">
                                    Yönetim Paneli
                                </span>
                            </div>
                        )}
                    </div>

                    {isMobile && (
                        <button onClick={() => setIsSidebarOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    )}
                </div>

                {/* Navigation Links */}
                <nav aria-label="Ana menü" className="flex-1 overflow-y-auto py-4 px-4 space-y-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent relative z-10">
                    {filteredNavItems.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                aria-current={isActive ? 'page' : undefined}
                                aria-label={item.label}
                                title={!isSidebarOpen && !isMobile ? item.label : undefined}
                                className={clsx(
                                    "group flex items-center px-3.5 py-3 rounded-xl transition-all duration-300 relative overflow-hidden",
                                    isActive
                                        ? "bg-gradient-to-r from-blue-600/90 to-indigo-600/90 text-white shadow-lg shadow-blue-900/20 ring-1 ring-white/10"
                                        : "text-slate-400 hover:bg-white/5 hover:text-white"
                                )}
                            >
                                <item.icon
                                    size={22}
                                    className={clsx(
                                        "transition-transform duration-300 shrink-0",
                                        isActive ? "text-white scale-110" : "text-slate-500 group-hover:text-blue-400 group-hover:scale-105"
                                    )}
                                />

                                {(isSidebarOpen || isMobile) && (
                                    <span className={clsx(
                                        "ml-3.5 font-medium text-[15px] tracking-wide transition-colors truncate",
                                        isActive ? "text-white" : "text-slate-400 group-hover:text-white"
                                    )}>
                                        {item.label}
                                    </span>
                                )}

                                {isActive && (isSidebarOpen || isMobile) && (
                                    <div className="absolute right-3 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.5)] animate-pulse" />
                                )}
                            </Link>
                        );
                    })}
                    {telegramStatus?.enabled && !telegramStatus?.connected && (
                        <Link
                            to="/profile?tab=notifications"
                            title="Telegram bildirimlerini bağla"
                            className="group flex items-center px-3.5 py-3 rounded-xl transition-all duration-300 text-slate-400 hover:bg-white/5 hover:text-white"
                        >
                            <Send
                                size={22}
                                className="transition-transform duration-300 shrink-0 text-slate-500 group-hover:text-blue-400 group-hover:scale-105"
                            />
                            {(isSidebarOpen || isMobile) && (
                                <span className="ml-3.5 font-medium text-[15px] tracking-wide transition-colors truncate text-slate-400 group-hover:text-white">
                                    Telegram bildirimlerini bağla
                                </span>
                            )}
                        </Link>
                    )}
                </nav>

                {/* User & Toggle Section */}
                <div className="p-4 border-t border-white/5 bg-slate-900/50 backdrop-blur-md relative z-10">
                    <button
                        onClick={logout}
                        className={clsx(
                            "flex items-center w-full p-3.5 rounded-xl transition-all duration-300 group border border-transparent",
                            "text-slate-400 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20"
                        )}
                    >
                        <LogOut size={20} className="group-hover:-translate-x-1 transition-transform shrink-0" />
                        {(isSidebarOpen || isMobile) && (
                            <span className="ml-3 font-medium text-sm">Oturumu Kapat</span>
                        )}
                    </button>

                    {!isMobile && (
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="mt-2 w-full flex items-center justify-center p-2 text-slate-500 hover:text-slate-300 transition-colors"
                        >
                            {isSidebarOpen ? (
                                <div className="flex items-center text-[10px] uppercase tracking-widest gap-2 opacity-50 hover:opacity-100">
                                    <ChevronRight className="rotate-180" size={12} />
                                    <span>Menüyü Daralt</span>
                                </div>
                            ) : <Menu size={20} />}
                        </button>
                    )}
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden relative w-full bg-[#F8FAFC]">
                {/* Modern Header */}
                <header className="h-16 md:h-20 px-3 md:px-8 flex items-center justify-between sticky top-0 z-30 transition-all duration-300 backdrop-blur-xl bg-white/80 border-b border-slate-200/50 supports-[backdrop-filter]:bg-white/60">
                    <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
                        {isMobile && (
                            <button
                                onClick={() => setIsSidebarOpen(true)}
                                className="p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors active:scale-95 shrink-0"
                            >
                                <Menu size={22} />
                            </button>
                        )}
                        {workshop && <Layers3 size={26} className="hidden xl:block shrink-0 text-blue-600" aria-hidden="true" />}
                        <h1 className={clsx("font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-600 tracking-tight",
                            workshop ? "text-base max-[365px]:text-sm sm:text-xl xl:text-2xl leading-tight mr-1" : "text-lg md:text-2xl truncate")}>
                            {currentPage?.label || 'Mega Portal'}
                        </h1>
                    </div>

                    <div className={clsx("flex items-center gap-2 shrink-0", workshop ? "max-[410px]:gap-1 xl:gap-6" : "md:gap-6")}>
                        {/* Search (Desktop) */}
                        {!workshop && <div className="hidden md:flex items-center bg-slate-100/50 hover:bg-white border border-slate-200/60 focus-within:border-blue-400/50 rounded-full px-4 py-2.5 w-64 transition-all duration-300 focus-within:ring-4 focus-within:ring-blue-500/10 focus-within:shadow-md">
                            <Search size={18} className="text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                            <input
                                type="text"
                                placeholder="Arama yap..."
                                className="bg-transparent border-none focus:ring-0 text-sm ml-2 w-full text-slate-700 placeholder-slate-400 outline-none"
                            />
                        </div>}

                        {/* Shift Button — CARDLESS_CLOCK yetkisi */}
                        {hasPermission('CARDLESS_CLOCK') && (
                            <button
                                aria-label={isShiftActive ? 'Mesaiyi Bitir' : 'Mesai Başlat'}
                                onClick={handleShiftToggle}
                                disabled={shiftLoading}
                                className={clsx(
                                    "flex items-center gap-1.5 md:gap-2 px-3 md:px-5 py-2 md:py-2.5 rounded-full font-semibold text-xs md:text-sm transition-all duration-300 shadow-sm border transform hover:scale-105 active:scale-95",
                                    isShiftActive
                                        ? "bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-100 hover:border-rose-200 hover:shadow-rose-100"
                                        : "bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100 hover:border-emerald-200 hover:shadow-emerald-100",
                                    shiftLoading && "opacity-70 cursor-wait"
                                )}
                            >
                                <Clock size={16} className={clsx("shrink-0", shiftLoading && "animate-spin")} />
                                <span className={clsx("hidden whitespace-nowrap", workshop ? "lg:inline" : "sm:inline")}>{shiftLoading ? 'İşleniyor...' : (isShiftActive ? 'Mesaiyi Bitir' : 'Mesai Başlat')}</span>
                            </button>
                        )}

                        {/* Mola Göstergesi — Dashboard KALAN MOLA ile aynı kaynak (today_summary) */}
                        {breakSummary && !breakSummary.is_off_day && (breakSummary.break_allowance > 0) && (() => {
                            const used = Math.round((breakSummary.break_used || 0) / 60);
                            const allowed = Math.round((breakSummary.break_allowance || 1800) / 60);
                            const isOver = used > allowed;
                            const isFull = used === allowed;
                            return (
                                <div className={clsx(
                                    "flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border transition-all duration-300",
                                    isOver
                                        ? "bg-red-50 text-red-600 border-red-200"
                                        : isFull
                                            ? "bg-amber-50 text-amber-600 border-amber-200"
                                            : "bg-blue-50 text-blue-600 border-blue-200"
                                )}>
                                    <Coffee size={14} className={clsx("shrink-0", workshop && "max-[365px]:hidden")} />
                                    <span><span className={workshop ? 'sr-only sm:not-sr-only' : ''}>Mola: </span>{used}/{allowed} dk</span>
                                    {isOver && <AlertTriangle size={14} className="shrink-0" />}
                                </div>
                            );
                        })()}

                        <NotificationBell key={user?.id} telegramStatus={telegramStatus} />

                        <div className="h-8 w-px bg-slate-200 hidden md:block" />

                        {/* Profile Dropdown Trigger */}
                        <Link to="/profile" className="flex items-center gap-3 pl-1 md:pl-2 group shrink-0">
                            <div className={clsx("text-right hidden", workshop ? "xl:block" : "md:block")}>
                                <div className="text-sm font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                                    {user?.first_name ? `${user.first_name} ${user.last_name}` : (user?.username || 'Kullanıcı')}
                                </div>
                            </div>
                            <div className="relative">
                                <div className="w-9 h-9 md:w-11 md:h-11 rounded-full p-[2px] bg-gradient-to-tr from-blue-500 via-indigo-500 to-purple-500 shadow-lg shadow-indigo-500/20 group-hover:shadow-indigo-500/40 transition-all duration-300">
                                    <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
                                        <span className="text-transparent bg-clip-text bg-gradient-to-br from-blue-600 to-indigo-600 font-black text-base md:text-lg">
                                            {user?.first_name?.[0] || user?.username?.[0]?.toUpperCase() || 'U'}
                                        </span>
                                    </div>
                                </div>
                                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 md:w-3 md:h-3 bg-emerald-500 border-2 border-white rounded-full shadow-sm" />
                            </div>
                        </Link>
                    </div>
                </header>

                {/* Content */}
                <main className={clsx("flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-8 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent",
                    workshop ? "min-h-0" : "scroll-smooth")} tabIndex={workshop ? 0 : undefined}>
                    <div className="max-w-[1600px] mx-auto animate-fade-in w-full pb-10">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default MainLayout;
