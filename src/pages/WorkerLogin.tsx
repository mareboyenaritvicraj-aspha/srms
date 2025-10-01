import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { Wrench, ArrowRight, Loader2, Mail, Lock, AlertCircle, Eye, EyeOff, HardHat, ShieldCheck, Smartphone, MapPin } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { isAdminEmail } from '../lib/adminConfig';
import { createSession, firestoreGetUser } from '../lib/firestoreService';

export function WorkerLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [deviceWarning, setDeviceWarning] = useState('');
    const [showOverride, setShowOverride] = useState(false);
    const [pendingSessionData, setPendingSessionData] = useState<{ id: string, email: string, role: string } | null>(null);
    const navigate = useNavigate();
    const { login } = useAppStore();
    const { t } = useLanguage();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setDeviceWarning('');

        if (isAdminEmail(email)) {
            setError('Admin login is not allowed here. Please go to Admin Login page from the homepage.');
            setIsLoading(false);
            return;
        }

        const success = await login(email);

        if (success) {
            const currentUser = useAppStore.getState().user;

            if (currentUser?.role !== 'worker') {
                setError('This account is not registered as a worker. Please visit your nearest Municipal Office.');
                useAppStore.setState({ user: null });
                setIsLoading(false);
                return;
            }

            if (!currentUser.phone || currentUser.phone.length < 4) {
                setError('Worker account not properly configured. Please contact administration.');
                useAppStore.setState({ user: null });
                setIsLoading(false);
                return;
            }

            const correctPassword = `${currentUser.phone.slice(-4)}@123`;

            if (password !== correctPassword) {
                setError('Invalid password. Please check your credentials with administration.');
                useAppStore.setState({ user: null });
                setIsLoading(false);
                return;
            }

            try {
                const freshUser = await firestoreGetUser(currentUser.id);
                if (!freshUser) throw new Error('Could not fetch fresh user data');

                const hasActiveSession = freshUser.currentSessionId && freshUser.sessionLastActive;

                if (hasActiveSession) {
                    const lastActive = new Date(freshUser.sessionLastActive!).getTime();
                    const now = Date.now();
                    const isStale = (now - lastActive) > (10 * 60 * 1000);

                    if (!isStale) {
                        setDeviceWarning(`You are already logged in on ${freshUser.sessionDeviceInfo || 'another device'}. One device limit enforced.`);
                        setShowOverride(true);
                        setPendingSessionData({ id: freshUser.id, email: freshUser.email, role: freshUser.role });
                        setIsLoading(false);
                        return;
                    }
                }
                await executeLogin(freshUser.id, freshUser.email, freshUser.role);
            } catch (error) {
                console.error('Session check failed:', error);
                setError('Could not verify session status. Please try again.');
                setIsLoading(false);
            }
        } else {
            setError(t('login.error'));
            setIsLoading(false);
        }
    };

    const executeLogin = async (userId: string, email: string, role: string) => {
        try {
            const sessionId = await createSession({ id: userId, email, role });
            useAppStore.setState({ sessionId });
            navigate('/worker');
        } catch (err) {
            console.error('Login execution failed:', err);
            setError('System error during login. Please try again.');
            setIsLoading(false);
        }
    };

    const handleOverrideLogin = async () => {
        if (!pendingSessionData) return;
        setIsLoading(true);
        setDeviceWarning('');
        setShowOverride(false);
        try {
            await executeLogin(pendingSessionData.id, pendingSessionData.email, pendingSessionData.role);
        } catch (err) {
            console.error('Override login failed:', err);
            setError('Could not complete override login.');
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decoration & Imagery */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-orange-50/90 via-slate-100/95 to-slate-200/90 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1541888946425-d81bb19480c5?q=80&w=2070&auto=format&fit=crop"
                    alt="Maintenance Infrastructure"
                    className="absolute inset-0 w-full h-full object-cover opacity-20"
                />
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-orange-500/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
                <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#003366]/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2"></div>
            </div>



            <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
                <div className="text-center mb-8">
                    <Link to="/" className="inline-flex flex-col items-center gap-4 group">
                        <div className="bg-[#FF9933] text-white p-5 rounded-[2.5rem] shadow-saffron group-hover:scale-105 transition-transform duration-500 border-4 border-white/40">
                            <HardHat size={40} className="text-white" />
                        </div>
                        <div>
                            <span className="text-4xl font-black text-[#001a33] tracking-tighter block leading-none">WORKER PORTAL</span>
                            <span className="text-[10px] font-black text-orange-600 uppercase tracking-[0.3em] mt-2 block">Maintenance & Field Services</span>
                        </div>
                    </Link>
                </div>

                <div className="bg-white/80 backdrop-blur-2xl py-12 px-8 shadow-2xl sm:rounded-[3rem] sm:px-16 border border-white/60 shadow-orange-100/50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                        <Wrench size={120} className="text-orange-600" />
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 text-sm font-bold animate-shake">
                            <AlertCircle size={20} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    {deviceWarning && (
                        <div className="mb-8 p-6 bg-slate-900 text-white rounded-[2rem] shadow-navy border-t-4 border-orange-500 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                                <Smartphone size={40} />
                            </div>
                            <div className="flex items-center gap-3 mb-3">
                                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                                <p className="font-black text-xs uppercase tracking-widest text-orange-500">Device Alert</p>
                            </div>
                            <p className="text-sm font-medium text-slate-300 leading-relaxed mb-6">{deviceWarning}</p>

                            {showOverride ? (
                                <div className="space-y-3">
                                    <button
                                        onClick={handleOverrideLogin}
                                        disabled={isLoading}
                                        className="w-full bg-orange-600 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-orange-500 transition-all flex items-center justify-center gap-3 shadow-lg active:scale-95"
                                    >
                                        {isLoading ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
                                        Override Other Device
                                    </button>
                                    <button
                                        onClick={() => {
                                            setDeviceWarning('');
                                            setShowOverride(false);
                                            useAppStore.setState({ user: null });
                                        }}
                                        className="w-full py-2 text-[10px] font-black text-slate-500 hover:text-white uppercase tracking-widest transition-colors"
                                    >
                                        Abort Request
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Official Personnel Email</label>
                                <div className="relative group">
                                    <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-600 transition-colors" size={20} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="worker.id@srms.gov.in"
                                        className="w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-orange-500 outline-none transition-all font-bold text-slate-900"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Security Credentials</label>
                                <div className="relative group">
                                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-600 transition-colors" size={20} />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                        className="w-full pl-14 pr-14 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-orange-500 outline-none transition-all font-bold text-slate-900"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                                    >
                                        {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-[#003366] text-white py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] hover:bg-[#001a33] transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-navy hover:scale-[1.02] active:scale-[0.98] animate-reveal"
                        >
                            {isLoading ? <Loader2 className="animate-spin" size={24} /> : null}
                            Authorize Duty Mode
                            {!isLoading && <ArrowRight size={22} className="text-[#FF9933]" />}
                        </button>
                    </form>

                    <div className="mt-10 text-center border-t border-slate-50 pt-8">
                        <div className="p-4 bg-orange-50 rounded-2xl mb-6">
                            <p className="text-[10px] font-black text-orange-700 uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                                <ShieldCheck size={14} /> Registration Protocol
                            </p>
                            <p className="text-[11px] font-medium text-orange-600 leading-relaxed">
                                Personnel accounts are strictly provisioned by administrative HQ. Contact your regional coordinator for deployment credentials.
                            </p>
                        </div>
                        <Link to="/" className="inline-flex items-center gap-2 text-[10px] font-black text-slate-400 hover:text-[#003366] uppercase tracking-widest transition-colors">
                            ← Return to Command Center
                        </Link>
                    </div>
                </div>
            </div>

            <footer className="mt-12 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] relative z-10 px-4">
                SRMS Maintenance Network v2.0 <br />
                <span className="text-[#FF9933]">Field Operations & Public Safety Infrastructure</span>
            </footer>
        </div>
    );
}
