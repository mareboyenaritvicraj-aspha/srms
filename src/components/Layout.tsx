import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { MapPin, LayoutDashboard, Settings, LogOut, User as UserIcon, Shield, BookOpen, Headphones } from 'lucide-react';
import { cn } from '../lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import { LiveChat } from './LiveChat';
import { LanguageSelector } from './LanguageSelector';
import { NotificationCenter } from './NotificationCenter';
import { useSessionManager } from '../hooks/useSessionManager';
import { useLanguage } from '../lib/LanguageContext';

export function Layout() {
    const { user, logout, settings } = useAppStore();
    const navigate = useNavigate();
    const location = useLocation();
    const isDark = settings.darkMode;
    const { t } = useLanguage();

    // Session management: auto-logout on inactivity, refresh confirmation
    useSessionManager();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const navItems = [
        { role: 'citizen', labelKey: 'nav.report', path: '/citizen', icon: MapPin },
        { role: 'worker', labelKey: 'nav.jobs', path: '/worker', icon: LayoutDashboard },
        { role: 'admin', labelKey: 'nav.fundsUsers', path: '/admin', icon: Settings },
    ];

    const publicLinks = [
        { labelKey: 'nav.safety', path: '/safety', icon: Shield },
        { labelKey: 'nav.guidelines', path: '/guidelines', icon: BookOpen },
        { labelKey: 'nav.support', path: '/support', icon: Headphones },
    ];

    return (
        <div className={cn(
            "min-h-screen flex flex-col transition-colors duration-300",
            isDark ? "bg-slate-900" : "bg-slate-50"
        )}>
            {/* National Identity Accent */}
            <div className="india-flag-border fixed top-0 left-0 right-0 z-[60]"></div>

            <header className={cn(
                "backdrop-blur-xl border-b sticky top-0 z-50 transition-all duration-300",
                isDark
                    ? "bg-slate-900/80 border-slate-800 shadow-2xl shadow-black/20"
                    : "bg-white/70 border-white/40 shadow-lg shadow-slate-200/50"
            )}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
                    <Link to={user ? `/${user.role}` : '/'} className="flex items-center gap-2 sm:gap-4 group">
                        <div className="bg-[#003366] text-white p-2 sm:p-2.5 rounded-xl sm:rounded-2xl shadow-navy group-hover:scale-105 transition-all duration-500 border-2 border-white/20">
                            <MapPin size={20} className="sm:w-6 sm:h-6" />
                        </div>
                        <div className="flex flex-col">
                            <span className={cn("font-black text-xl sm:text-2xl tracking-tighter leading-none", isDark ? "text-white" : "text-[#001a33]")}>SRMS</span>
                            <span className="text-[7px] sm:text-[8px] font-black text-accent-600 uppercase tracking-[0.2em] leading-none mt-1">{t('nav.registryPortal')}</span>
                        </div>
                    </Link>

                    {/* Official Navigation Terminals */}
                    <div className="hidden lg:flex items-center gap-2">
                        {publicLinks
                            .filter((item) => {
                                if (item.path === '/support' && user?.role === 'admin') return false;
                                return true;
                            })
                            .map((item) => {
                                const Icon = item.icon;
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        className={cn(
                                            "flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2.5 rounded-xl border-2",
                                            isActive
                                                ? isDark
                                                    ? "text-brand-300 bg-slate-800 border-brand-500/30 shadow-lg shadow-brand-500/10"
                                                    : "text-[#003366] bg-slate-50 border-[#003366]/20 shadow-sm"
                                                : isDark
                                                    ? "text-slate-400 border-transparent hover:text-brand-300 hover:bg-slate-800/50 hover:border-slate-700"
                                                    : "text-slate-500 border-transparent hover:text-[#003366] hover:bg-slate-100 hover:border-slate-200"
                                        )}
                                    >
                                        <Icon size={14} />
                                        {t(item.labelKey)}
                                    </Link>
                                );
                            })}
                    </div>

                    {user ? (
                        <div className="flex items-center gap-6">
                            <nav className="hidden md:flex items-center gap-2 bg-slate-100/50 p-1 rounded-2xl border border-slate-200/60">
                                {navItems.filter(item => item.role === user.role).map((item) => {
                                    const Icon = item.icon;
                                    const isActive = location.pathname === item.path;
                                    return (
                                        <Link
                                            key={item.path}
                                            to={item.path}
                                            className={cn(
                                                "flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-xl",
                                                isActive
                                                    ? "bg-[#003366] text-white shadow-navy"
                                                    : "text-slate-500 hover:text-slate-900"
                                            )}
                                        >
                                            <Icon size={16} />
                                            {t(item.labelKey)}
                                        </Link>
                                    );
                                })}
                            </nav>

                            <div className="flex items-center gap-2 sm:gap-4 border-l border-slate-200 pl-4 sm:pl-6">
                                <LanguageSelector compact />
                                <NotificationCenter />
                                <Link to="/profile" className={cn(
                                    "flex items-center gap-3 p-1.5 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl transition-all border-2 group",
                                    isDark
                                        ? "bg-slate-800 hover:bg-slate-700 border-slate-700 hover:border-brand-500/30 shadow-lg"
                                        : "bg-white hover:bg-slate-50 border-slate-100 hover:border-[#003366]/20 shadow-sm"
                                )}>
                                    <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-[#003366] to-[#004d99] text-white rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform border border-white/10">
                                        <UserIcon size={16} className="sm:w-[18px] sm:h-[18px]" />
                                    </div>
                                    <div className="text-left hidden md:block">
                                        <span className={cn("font-black text-xs block leading-tight", isDark ? "text-white" : "text-[#001a33]")}>{user.name}</span>
                                        <div className="flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                            <span className={cn("text-[8px] font-black uppercase tracking-widest leading-none", isDark ? "text-slate-400" : "text-slate-500")}>{user.role} {t('nav.terminal')}</span>
                                        </div>
                                    </div>
                                </Link>
                                <div className="flex items-center gap-0.5 sm:gap-1">
                                    <Link
                                        to="/settings"
                                        className={cn(
                                            "p-2.5 transition-all rounded-xl border-2 border-transparent hover:border-slate-200 hover:bg-white",
                                            isDark ? "text-slate-400 hover:text-brand-300" : "text-slate-500 hover:text-[#003366]"
                                        )}
                                        title={t('nav.settings')}
                                    >
                                        <Settings size={20} />
                                    </Link>
                                    <button
                                        onClick={handleLogout}
                                        className={cn(
                                            "p-2.5 transition-all rounded-xl border-2 border-transparent hover:border-red-100 hover:bg-red-50 hover:text-red-600",
                                            isDark ? "text-slate-400" : "text-slate-500"
                                        )}
                                        title={t('nav.secureLogout')}
                                    >
                                        <LogOut size={20} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 sm:gap-4 uppercase tracking-widest font-black text-[9px] sm:text-[10px]">
                            <Link to="/login" className={cn(
                                "px-3 sm:px-6 py-2 sm:py-2.5 rounded-xl border-2 border-transparent transition-all",
                                isDark ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-[#003366] hover:bg-slate-50 hover:border-slate-200"
                            )}>
                                <span className="hidden xs:inline">{t('nav.authentication')}</span>
                                <span className="xs:hidden">{t('nav.login')}</span>
                            </Link>
                            <Link to="/signup" className="bg-[#003366] text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl shadow-navy hover:bg-[#001a33] transition-all border-2 border-white/20">
                                <span className="hidden xs:inline">{t('nav.createAccount')}</span>
                                <span className="xs:hidden">{t('nav.signup')}</span>
                            </Link>
                        </div>
                    )}
                </div>
            </header>

            <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                    >
                        <Outlet />
                    </motion.div>
                </AnimatePresence>
            </main>

            <footer className="py-6 sm:py-8 text-center px-4">
                <div className="flex items-center justify-center gap-2 mb-2">
                    <div className="w-4 sm:w-8 h-px bg-slate-200"></div>
                    <span className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] sm:tracking-[0.3em]">Official Infrastructure Registry</span>
                    <div className="w-4 sm:w-8 h-px bg-slate-200"></div>
                </div>
                <p className="text-[7px] sm:text-[9px] font-black text-slate-300 uppercase tracking-widest leading-relaxed">
                    Government of India <br className="sm:hidden" /> • Ministry of Urban Development & Infrastructure
                </p>
            </footer>

            {/* AI Chat - Only for Citizens and Workers, not Admin */}
            {(!user || user.role === 'citizen' || user.role === 'worker') && <LiveChat />}
        </div>
    );
}
