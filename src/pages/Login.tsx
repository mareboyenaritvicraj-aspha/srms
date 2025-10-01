import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { MapPin, ArrowRight, Loader2, Mail, KeyRound, Phone, AlertCircle, Eye, EyeOff, Users, ShieldCheck, CheckCircle } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import {
    signInWithGoogle,
    sendPhoneOTP,
    verifyPhoneOTP,
    isFirebaseConfigured
} from '../lib/firebase';
import { validateAdminLogin, isAdminEmail, ADMIN_CONFIG } from '../lib/adminConfig';
import type { ConfirmationResult } from 'firebase/auth';

type AuthMode = 'email' | 'google' | 'phone';

export function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [authMode, setAuthMode] = useState<AuthMode>('email');
    const [isOtpStep, setIsOtpStep] = useState(false);
    const [isRoleStep, setIsRoleStep] = useState(false);
    const [otp, setOtp] = useState('');
    const [authEmail, setAuthEmail] = useState('');
    const [authPhone, setAuthPhone] = useState('');
    const [selectedRole, setSelectedRole] = useState<'citizen' | 'worker'>('citizen');
    const [error, setError] = useState('');
    const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
    const [resendTimer, setResendTimer] = useState(0);
    const recaptchaRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { login, registerUser } = useAppStore();
    const { t } = useLanguage();

    // Countdown timer for resend OTP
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

        if (isRoleStep) {
            const userEmail = authEmail || `${authPhone}@phone.srms.in`;
            const existingLogin = await login(userEmail);
            if (existingLogin) {
                const currentUser = useAppStore.getState().user;
                navigate(currentUser?.role === 'citizen' ? '/citizen' : `/${currentUser?.role}`);
                setIsLoading(false);
                return;
            }

            const newUser = {
                id: crypto.randomUUID(),
                name: authEmail ? authEmail.split('@')[0] : `User-${authPhone.slice(-4)}`,
                email: userEmail,
                phone: authPhone,
                role: selectedRole,
            };
            const registered = await registerUser(newUser);
            if (registered) {
                navigate(selectedRole === 'citizen' ? '/citizen' : '/worker');
            } else {
                setError('Account already exists with this email/phone. Please try logging in again.');
                setIsRoleStep(false);
                setIsOtpStep(false);
            }
            setIsLoading(false);
            return;
        }

        if (isOtpStep) {
            if (authMode === 'phone' && confirmationResult) {
                const result = await verifyPhoneOTP(confirmationResult, otp);
                if (result.success && result.user) {
                    const phoneEmail = `${result.user.phoneNumber}@phone.srms.in`;
                    const success = await login(phoneEmail);
                    if (success) {
                        const currentUser = useAppStore.getState().user;
                        navigate(currentUser?.role === 'citizen' ? '/citizen' : `/${currentUser?.role}`);
                    } else {
                        setAuthPhone(result.user.phoneNumber || '');
                        setIsOtpStep(false);
                        setIsRoleStep(true);
                    }
                } else {
                    setError(result.error || 'Invalid OTP');
                }
            } else {
                if (otp === '123456') {
                    const success = await login(authEmail);
                    if (success) {
                        const currentUser = useAppStore.getState().user;
                        navigate(currentUser?.role === 'citizen' ? '/citizen' : `/${currentUser?.role}`);
                    } else {
                        setIsOtpStep(false);
                        setIsRoleStep(true);
                    }
                } else {
                    setError('Invalid OTP. Use 123456 for demo.');
                }
            }
            setIsLoading(false);
            return;
        }

        if (isAdminEmail(email)) {
            setError('Admin login is not allowed here. Please go to the Admin Login page from the homepage.');
            setIsLoading(false);
            return;
        }

        const success = await login(email, password);
        if (success) {
            const currentUser = useAppStore.getState().user;
            if (currentUser) {
                navigate(currentUser.role === 'citizen' ? '/citizen' : `/${currentUser.role}`);
            }
        } else {
            setError('Invalid credentials or user not found. Please Sign Up.');
        }
        setIsLoading(false);
    };

    const handleGoogleLogin = async () => {
        setIsLoading(true);
        setError('');
        setAuthMode('google');

        if (!isFirebaseConfigured()) {
            const mockEmail = `user${Math.floor(Math.random() * 1000)}@gmail.com`;
            setAuthEmail(mockEmail);
            setIsOtpStep(true);
            setIsLoading(false);
            return;
        }

        const result = await signInWithGoogle();
        if (result.success && result.user) {
            const success = await login(result.user.email || '');
            if (success) {
                const currentUser = useAppStore.getState().user;
                navigate(currentUser?.role === 'citizen' ? '/citizen' : `/${currentUser?.role}`);
            } else {
                setAuthEmail(result.user.email || '');
                setIsRoleStep(true);
            }
        } else {
            setError(result.error || 'Google sign-in failed');
        }
        setIsLoading(false);
    };

    const handlePhoneLogin = async () => {
        if (!phoneNumber || phoneNumber.length < 10) {
            setError('Please enter a valid 10-digit phone number');
            return;
        }

        setIsLoading(true);
        setError('');
        setAuthMode('phone');

        if (!isFirebaseConfigured()) {
            setAuthPhone(phoneNumber);
            setIsOtpStep(true);
            setIsLoading(false);
            return;
        }

        const result = await sendPhoneOTP(phoneNumber);
        if (result.success && result.confirmationResult) {
            setConfirmationResult(result.confirmationResult);
            setAuthPhone(phoneNumber);
            setIsOtpStep(true);
            setResendTimer(30);
        } else {
            setError(result.error || 'Failed to send OTP');
        }
        setIsLoading(false);
    };

    const handleResendOTP = async () => {
        if (resendTimer > 0) return;
        setIsLoading(true);
        setError('');

        if (!isFirebaseConfigured()) {
            setResendTimer(30);
            setIsLoading(false);
            return;
        }

        const result = await sendPhoneOTP(authPhone);
        if (result.success && result.confirmationResult) {
            setConfirmationResult(result.confirmationResult);
            setResendTimer(30);
        } else {
            setError(result.error || 'Failed to resend OTP');
        }
        setIsLoading(false);
    };

    const resetAuth = () => {
        setIsOtpStep(false);
        setIsRoleStep(false);
        setOtp('');
        setError('');
        setAuthEmail('');
        setAuthPhone('');
        setConfirmationResult(null);
        setResendTimer(0);
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decoration & Imagery */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-slate-50/90 to-blue-50/80 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1541746972996-4e0b0f43e02a?q=80&w=2070&auto=format&fit=crop"
                    alt="Official"
                    className="absolute inset-0 w-full h-full object-cover opacity-10"
                />
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-500/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
                <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-accent-500/5 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2"></div>
            </div>

            <div id="recaptcha-container" ref={recaptchaRef} className="flex justify-center my-4 relative z-50"></div>

            <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
                <Link to="/" className="flex flex-col items-center gap-4 group">
                    <div className="bg-[#003366] text-white p-5 rounded-[2rem] shadow-navy group-hover:scale-105 transition-transform duration-500">
                        <MapPin size={40} />
                    </div>
                    <div className="text-center">
                        <span className="text-4xl font-black text-[#001a33] tracking-tighter block leading-none">SRMS</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1 block">Government of India</span>
                    </div>
                </Link>
                <h2 className="mt-8 text-center text-3xl font-black text-slate-900 tracking-tight">
                    {isRoleStep ? 'Profile Completion' : isOtpStep ? 'Identity Verification' : 'Portal Access Control'}
                </h2>
                <p className="mt-3 text-center text-sm font-medium text-slate-500 italic">
                    Department of Electronic Infrastructure & Urban Planning
                </p>
            </div>

            <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-lg relative z-10">
                <div className="bg-white/70 backdrop-blur-2xl py-12 px-8 shadow-2xl sm:rounded-[3rem] sm:px-16 border border-white/40 shadow-slate-200/50">

                    {/* Error message */}
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 text-sm font-bold animate-shake">
                            <AlertCircle size={20} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    {!isFirebaseConfigured() && (
                        <div className="mb-6 p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-center gap-3 text-amber-700 text-[10px] font-black uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                            Development Mode Engaged (OTP: 123456)
                        </div>
                    )}

                    <form className="space-y-8" onSubmit={handleSubmit}>
                        {isRoleStep ? (
                            <div className="space-y-8">
                                <div className="bg-slate-900/90 text-white p-6 rounded-[2rem] shadow-navy text-center border-t-4 border-[#FF9933] relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-transform duration-700">
                                        <ShieldCheck size={40} />
                                    </div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-300 mb-2">Authenticated Session</p>
                                    <p className="text-lg font-black truncate px-4">
                                        {authEmail || authPhone}
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest text-center mb-6">
                                        Identify Your Authority Level
                                    </label>
                                    <div className="grid gap-5">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedRole('citizen')}
                                            className={`group relative w-full p-6 rounded-[2.5rem] border-2 transition-all flex items-center gap-6 text-left overflow-hidden ${selectedRole === 'citizen'
                                                ? 'border-[#003366] bg-[#003366]/5 shadow-lg scale-[1.02]'
                                                : 'border-slate-100 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                                                }`}
                                        >
                                            <div className="absolute top-0 right-0 p-4 opacity-[0.05] group-hover:scale-125 transition-transform duration-500">
                                                <Users size={100} />
                                            </div>
                                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-sm ${selectedRole === 'citizen' ? 'bg-[#003366] text-white scale-110' : 'bg-white text-slate-400'
                                                }`}>
                                                <Users size={28} />
                                            </div>
                                            <div>
                                                <p className={`font-black uppercase tracking-wide ${selectedRole === 'citizen' ? 'text-[#003366]' : 'text-slate-900'}`}>Citizen Personnel</p>
                                                <p className={`text-[11px] mt-1 leading-relaxed ${selectedRole === 'citizen' ? 'text-slate-600 font-medium' : 'text-slate-500'}`}>Standard access for issue reporting & tracking</p>
                                            </div>
                                            {selectedRole === 'citizen' && (
                                                <div className="absolute right-6 top-1/2 -translate-y-1/2">
                                                    <div className="w-6 h-6 bg-[#003366] rounded-full flex items-center justify-center text-white shadow-md">
                                                        <CheckCircle size={14} />
                                                    </div>
                                                </div>
                                            )}
                                        </button>

                                        <div className="p-8 bg-[#001a33] rounded-[2.5rem] text-sm border border-white/5 relative overflow-hidden group shadow-navy">
                                            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                                                <ShieldCheck size={50} className="text-white" />
                                            </div>
                                            <div className="flex items-center gap-3 mb-4">
                                                <span className="w-2 h-2 rounded-full bg-[#FF9933] animate-pulse"></span>
                                                <p className="font-black text-[10px] uppercase tracking-widest text-[#FF9933]">Field Operations Note</p>
                                            </div>
                                            <p className="text-[12px] text-blue-100 font-medium leading-relaxed opacity-80 decoration-white/20">
                                                Professional/Worker accounts are strictly restricted and externally provisioned. Unauthorized attempts are monitored.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={resetAuth}
                                    className="w-full py-2 text-[10px] font-black text-slate-400 hover:text-red-500 uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                                >
                                    ← Abort & Resend Authentication
                                </button>
                            </div>
                        ) : isOtpStep ? (
                            <div className="space-y-6">
                                <div className="text-center">
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Multi-Factor Authentication</p>
                                    <p className="text-sm font-bold text-slate-900">Code transmitted to {authPhone || authEmail}</p>
                                </div>

                                <div>
                                    <div className="relative group">
                                        <div className="absolute -inset-1 bg-gradient-to-r from-accent-400 to-[#FF9933] rounded-2xl blur opacity-20 group-focus-within:opacity-40 transition-opacity"></div>
                                        <KeyRound className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={24} />
                                        <input
                                            type="text"
                                            required
                                            value={otp}
                                            onChange={(e) => setOtp(e.target.value)}
                                            className="relative w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-accent-400 outline-none transition-all text-2xl font-black tracking-[0.5em] text-center"
                                            placeholder="XXXXXX"
                                            maxLength={6}
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between px-2">
                                    <button
                                        type="button"
                                        onClick={resetAuth}
                                        className="text-[10px] font-black text-slate-400 hover:text-slate-600 uppercase tracking-widest"
                                    >
                                        ← Change Method
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleResendOTP}
                                        disabled={resendTimer > 0 || isLoading}
                                        className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${resendTimer > 0 ? 'text-slate-300' : 'text-accent-600 hover:text-accent-700'}`}
                                    >
                                        {resendTimer > 0 ? (
                                            <>Pending Resend in {resendTimer}s</>
                                        ) : (
                                            <>📲 Request New Code</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Authentication Interface */}
                                <div className="space-y-5">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">
                                            Institutional Identity
                                        </label>
                                        <div className="relative group">
                                            <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-600 transition-colors" size={22} />
                                            <input
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-brand-500 outline-none transition-all font-bold text-slate-900 shadow-sm"
                                                placeholder="government@nic.in"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex justify-between items-center mb-3 px-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                Security Token
                                            </label>
                                            <Link to="/forgot-password" className="text-[10px] font-black text-brand-600 hover:text-brand-800 uppercase tracking-widest">
                                                Lost Access?
                                            </Link>
                                        </div>
                                        <div className="relative group">
                                            <input
                                                type={showPassword ? "text" : "password"}
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="w-full px-6 py-5 pr-14 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:bg-white focus:border-brand-500 outline-none transition-all font-bold text-slate-900 shadow-sm"
                                                placeholder="••••••••••••"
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

                                <div className="relative py-4">
                                    <div className="absolute inset-0 flex items-center">
                                        <div className="w-full border-t border-slate-100"></div>
                                    </div>
                                    <div className="relative flex justify-center text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">
                                        <span className="px-5 bg-white">National SSO Integration</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={handleGoogleLogin}
                                        disabled={isLoading}
                                        className="flex items-center justify-center gap-3 px-6 py-4 border-2 border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-700 bg-white hover:bg-slate-50 transition-all hover:shadow-lg disabled:opacity-50 active:scale-[0.98]"
                                    >
                                        <svg className="h-5 w-5" viewBox="0 0 24 24">
                                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                        </svg>
                                        NIC/SSO
                                    </button>
                                    <div className="relative group">
                                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-600 z-10" size={18} />
                                        <input
                                            type="tel"
                                            value={phoneNumber}
                                            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Mobile"
                                            className="w-full pl-10 pr-12 py-4 border-2 border-slate-100 rounded-2xl text-xs font-bold focus:border-brand-500 outline-none transition-all placeholder:font-black placeholder:uppercase placeholder:tracking-widest"
                                        />
                                        <button
                                            type="button"
                                            onClick={handlePhoneLogin}
                                            disabled={isLoading || phoneNumber.length < 10}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-2 text-[8px] font-black uppercase bg-[#003366] text-white rounded-lg disabled:opacity-50 hover:bg-brand-800 transition-colors"
                                        >
                                            OTP
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-[#003366] text-white py-5 rounded-2xl font-black uppercase tracking-[0.2em] hover:bg-[#001a33] transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-navy hover:scale-[1.02] active:scale-[0.98] animate-reveal"
                        >
                            {isLoading ? (
                                <Loader2 className="animate-spin" size={24} />
                            ) : (
                                <>
                                    {isRoleStep ? 'Confirm Identity' : isOtpStep ? 'Verify Credentials' : 'Authorize Access'}
                                    <ArrowRight size={22} className="text-[#FF9933]" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-10 text-center border-t border-slate-50 pt-8">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Official Registry Access Only
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                            {t('auth.noAccount')}{' '}
                            <Link to="/signup" className="font-black text-accent-600 hover:text-accent-700 underline underline-offset-4">
                                Request Access
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
