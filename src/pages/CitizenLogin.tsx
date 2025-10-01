import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { MapPin, ArrowRight, Loader2, Mail, Phone, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { sendPhoneOTP, verifyPhoneOTP, isFirebaseConfigured } from '../lib/firebase';
import { isAdminEmail } from '../lib/adminConfig';
import type { ConfirmationResult } from 'firebase/auth';

type AuthMode = 'email' | 'phone';

export function CitizenLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [authMode, setAuthMode] = useState<AuthMode>('phone');
    const [isOtpStep, setIsOtpStep] = useState(false);
    const [otp, setOtp] = useState('');
    const [error, setError] = useState('');
    const [deviceWarning, setDeviceWarning] = useState('');
    const [showOverride, setShowOverride] = useState(false);
    const [pendingLoginData, setPendingLoginData] = useState<{ id: string, email: string, role: string } | null>(null);
    const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
    const [resendTimer, setResendTimer] = useState(0);
    const recaptchaRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { login, registerUser } = useAppStore();
    const { t } = useLanguage();

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        if (resendTimer > 0) {
            interval = setInterval(() => {
                setResendTimer((prev) => prev - 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [resendTimer]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        // OTP verification step
        if (isOtpStep) {
            try {
                if (authMode === 'phone' && confirmationResult) {
                    const result = await verifyPhoneOTP(confirmationResult, otp);
                    if (result.success && result.user) {
                        const phoneEmail = `${result.user.phoneNumber}@phone.srms.in`;
                        await handlePostAuth(phoneEmail, result.user.phoneNumber || '');
                    } else {
                        setError(result.error || 'Invalid OTP');
                        setIsLoading(false);
                    }
                } else {
                    // Mock OTP for demo
                    if (otp === '123456') {
                        await handlePostAuth(email, '');
                    } else {
                        setError('Invalid OTP. Use 123456 for demo.');
                        setIsLoading(false);
                    }
                }
            } catch (err) {
                console.error('Auth verification failed:', err);
                setError('Authentication failed. Please try again.');
                setIsLoading(false);
            }
            return;
        }

        // Phone login
        if (authMode === 'phone') {
            if (!phoneNumber || phoneNumber.length < 10) {
                setError('Please enter a valid 10-digit phone number');
                setIsLoading(false);
                return;
            }
            if (isFirebaseConfigured()) {
                const result = await sendPhoneOTP(phoneNumber, 'recaptcha-container');
                if (result.success && result.confirmationResult) {
                    setConfirmationResult(result.confirmationResult);
                    setIsOtpStep(true);
                    setResendTimer(30);
                } else {
                    setError(result.error || 'Failed to send OTP');
                }
            } else {
                setIsOtpStep(true);
                setResendTimer(30);
            }
        } else {
            // Email login
            if (!email) {
                setError('Please enter your email');
                setIsLoading(false);
                return;
            }
            // Block admin login from citizen page
            if (isAdminEmail(email)) {
                setError('Admin login is not allowed here. Please go to Admin Login page from the homepage.');
                setIsLoading(false);
                return;
            }
            setIsOtpStep(true);
            setResendTimer(30);
        }
        setIsLoading(false);
    };

    const handlePostAuth = async (email: string, phone: string) => {
        const { firestoreGetUser } = await import('../lib/firestoreService');
        const success = await login(email);

        if (success) {
            const currentUser = useAppStore.getState().user;
            if (!currentUser) return;

            // Session Check
            try {
                const freshUser = await firestoreGetUser(currentUser.id);
                if (freshUser?.currentSessionId && freshUser.sessionLastActive) {
                    const lastActive = new Date(freshUser.sessionLastActive).getTime();
                    const now = Date.now();
                    const isStale = (now - lastActive) > (10 * 60 * 1000);

                    if (!isStale) {
                        setDeviceWarning(`You are logged in on ${freshUser.sessionDeviceInfo || 'another device'}. One device limit enforced.`);
                        setShowOverride(true);
                        setPendingLoginData({ id: freshUser.id, email: freshUser.email, role: freshUser.role });
                        setIsLoading(false);
                        return;
                    }
                }
                await finalizeLogin(freshUser?.id || currentUser.id, freshUser?.email || currentUser.email, freshUser?.role || currentUser.role);
            } catch (err) {
                console.error('Session check failed:', err);
                navigate('/citizen');
            }
        } else {
            // Strictly no auto-registration - if deleted, stay deleted
            setError('Account not found. If your account was deleted, please contact administration or sign up again.');
            setIsLoading(false);
        }
        setIsLoading(false);
    };

    const finalizeLogin = async (userId: string, email: string, role: string) => {
        const { createSession } = await import('../lib/firestoreService');
        const sessionId = await createSession({ id: userId, email, role });
        useAppStore.setState({ sessionId });

        const currentUser = useAppStore.getState().user;
        if (currentUser?.address && currentUser?.name) {
            navigate('/citizen');
        } else {
            navigate('/profile');
        }
    };

    const handleOverrideLogin = async () => {
        if (!pendingLoginData) return;
        setIsLoading(true);
        setShowOverride(false);
        setDeviceWarning('');
        setError('');

        try {
            const { firestoreGetUser, removeSession } = await import('../lib/firestoreService');
            const freshUser = await firestoreGetUser(pendingLoginData.id);

            if (freshUser?.currentSessionId) {
                console.log('🔄 Removing old session before switch:', freshUser.currentSessionId);
                await removeSession(freshUser.currentSessionId, pendingLoginData.id);
            }

            await finalizeLogin(pendingLoginData.id, pendingLoginData.email, pendingLoginData.role);
        } catch (err) {
            console.error('Override login failed:', err);
            setError('Failed to switch device. Please try again.');
            setIsLoading(false);
            setShowOverride(true);
            setDeviceWarning(`You are logged in on another device. One device limit enforced.`);
        }
    };



    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decoration & Imagery */}
            <div className="absolute inset-0 z-0 text-white">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-slate-50/90 to-blue-50/80 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1541888946425-d81bb19480c5?q=80&w=2070&auto=format&fit=crop"
                    alt="Citizen Infrastructure"
                    className="absolute inset-0 w-full h-full object-cover opacity-10"
                />
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-brand-500/5 rounded-full blur-[120px] -translate-x-1/2 -translate-y-1/2"></div>
                <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-accent-500/5 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2"></div>
            </div>



            {/* reCAPTCHA container */}
            <div id="recaptcha-container" ref={recaptchaRef} className="flex justify-center my-4 relative z-50"></div>

            <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 mt-8">
                <div className="text-center mb-8">
                    <Link to="/" className="inline-flex flex-col items-center gap-4 group">
                        <div className="bg-[#003366] text-white p-5 rounded-[2.5rem] shadow-navy group-hover:scale-105 transition-transform duration-500 border-4 border-white/20">
                            <MapPin size={40} />
                        </div>
                        <div>
                            <span className="text-4xl font-black text-[#001a33] tracking-tighter block leading-none">CITIZEN PORTAL</span>
                            <span className="text-[10px] font-black text-accent-600 uppercase tracking-[0.3em] mt-2 block">Official Infrastructure Registry</span>
                        </div>
                    </Link>
                </div>

                <div className="bg-white/70 backdrop-blur-2xl py-12 px-8 shadow-2xl sm:rounded-[3rem] sm:px-16 border border-white/40 shadow-slate-200/50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                        <MapPin size={120} className="text-[#003366]" />
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 text-sm font-bold animate-shake">
                            <AlertCircle size={20} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    {deviceWarning && (
                        <div className="mb-8 p-6 bg-slate-900 text-white rounded-[2rem] shadow-navy border-t-4 border-amber-500 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                                <AlertCircle size={40} />
                            </div>
                            <div className="flex items-center gap-3 mb-3">
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                                <p className="font-black text-xs uppercase tracking-widest text-amber-500">Security Alert</p>
                            </div>
                            <p className="text-sm font-medium text-slate-300 leading-relaxed mb-6">{deviceWarning}</p>

                            {showOverride ? (
                                <div className="space-y-3">
                                    <button
                                        onClick={handleOverrideLogin}
                                        disabled={isLoading}
                                        className="w-full bg-amber-600 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-amber-500 transition-all flex items-center justify-center gap-3 shadow-lg active:scale-95"
                                    >
                                        {isLoading ? <Loader2 size={18} className="animate-spin" /> : null}
                                        Switch Authorization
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
                        {!isOtpStep && (
                            <>
                                {/* Auth Mode Toggle - Premium Government Look */}
                                <div className="flex bg-slate-100/50 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
                                    <button
                                        type="button"
                                        onClick={() => setAuthMode('phone')}
                                        className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 ${authMode === 'phone' ? 'bg-[#003366] text-white shadow-navy' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        <Phone size={14} /> Mobile Auth
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAuthMode('email')}
                                        className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 ${authMode === 'email' ? 'bg-[#003366] text-white shadow-navy' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        <Mail size={14} /> Email Portal
                                    </button>
                                </div>

                                {authMode === 'phone' ? (
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Identity Mobile Number</label>
                                        <div className="relative group">
                                            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold border-r border-slate-200 pr-3">+91</span>
                                            <input
                                                type="tel"
                                                value={phoneNumber}
                                                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                                placeholder="XXXXXXXXXX"
                                                className="w-full pl-20 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-[#003366] outline-none transition-all font-black text-xl tracking-widest text-[#001a33]"
                                                maxLength={10}
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">E-Mail Address</label>
                                            <input
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="citizen@service.in"
                                                className="w-full px-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-[#003366] outline-none transition-all font-bold text-slate-900"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Access Token</label>
                                            <div className="relative group">
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder="••••••••••••"
                                                    className="w-full px-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-[#003366] outline-none transition-all font-bold text-slate-900 pr-14"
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
                                )}
                            </>
                        )}

                        {isOtpStep && (
                            <div className="space-y-6">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Transmission Verification Code</label>
                                <div className="relative group">
                                    <div className="absolute -inset-1 bg-gradient-to-r from-accent-400 to-[#FF9933] rounded-2xl blur opacity-20 group-focus-within:opacity-40 transition-opacity"></div>
                                    <input
                                        type="text"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        placeholder="XXXXXX"
                                        className="relative w-full px-6 py-6 border-2 border-slate-100 rounded-[2rem] bg-slate-50 focus:bg-white focus:border-[#003366] outline-none transition-all text-center text-4xl font-black tracking-[0.6em] text-[#003366]"
                                        maxLength={6}
                                    />
                                </div>
                                <div className="flex justify-center">
                                    <p className="px-4 py-2 bg-slate-100 rounded-full text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                        {resendTimer > 0 ? `Refetch in ${resendTimer}s` : 'Code transmitted successfully'}
                                    </p>
                                </div>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-[#003366] text-white py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] hover:bg-[#001a33] transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-navy hover:scale-[1.02] active:scale-[0.98] animate-reveal"
                        >
                            {isLoading ? <Loader2 className="animate-spin" size={24} /> : null}
                            {isOtpStep ? 'Verify Credentials' : 'Request Access'}
                            {!isLoading && <ArrowRight size={22} className="text-[#FF9933]" />}
                        </button>
                    </form>

                    <div className="mt-10 text-center border-t border-slate-50 pt-8">
                        <Link to="/forgot-password" className="text-[10px] font-black text-slate-400 hover:text-accent-600 uppercase tracking-widest transition-colors mb-4 block">
                            Institutional Identity Recovery
                        </Link>
                        <p className="text-sm font-bold text-slate-500">
                            {t('auth.noAccount')}{' '}
                            <Link to="/signup" className="text-accent-600 hover:text-accent-700 underline underline-offset-4">Registration Terminal</Link>
                        </p>
                    </div>
                </div>
            </div>

            <footer className="mt-12 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] relative z-10 px-4">
                SRMS Official Portal Security Framework v2.0 <br />
                <span className="text-[#FF9933]">Ministry of Urban Development & Infrastructure</span>
            </footer>
        </div>
    );
}
