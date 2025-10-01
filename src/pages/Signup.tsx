import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore, type UserRole } from '../stores/appStore';
import { MapPin, ShieldCheck, ArrowRight, Loader2, Mail, Lock, User, CheckCircle, Smartphone, Sparkles } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { DEFAULT_SERVICE_RADIUS } from '../lib/locationUtils';

export function Signup() {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role: 'citizen' as UserRole
    });
    const [isLoading, setIsLoading] = useState(false);
    const [workerLocation, setWorkerLocation] = useState<[number, number] | null>(null);
    const [locationStatus, setLocationStatus] = useState<'idle' | 'detecting' | 'success' | 'error'>('idle');
    const [locationError, setLocationError] = useState('');
    const registerUser = useAppStore((state) => state.registerUser);
    const navigate = useNavigate();
    const { t } = useLanguage();

    const detectLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation not supported by your browser');
            setLocationStatus('error');
            return;
        }

        setLocationStatus('detecting');
        setLocationError('');

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setWorkerLocation([position.coords.latitude, position.coords.longitude]);
                setLocationStatus('success');
            },
            (error) => {
                console.error('Location error:', error);
                setLocationError('Could not detect location. Please enable GPS.');
                setLocationStatus('error');
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    }, []);

    // Auto-detect location when worker role is selected
    useEffect(() => {
        if (formData.role === 'worker' && !workerLocation && locationStatus === 'idle') {
            detectLocation();
        }
    }, [formData.role, workerLocation, locationStatus, detectLocation]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (formData.role === 'worker' && !workerLocation) {
            setLocationError('Location is required for workers. Please enable GPS.');
            detectLocation();
            return;
        }

        setIsLoading(true);

        const newUser = {
            id: crypto.randomUUID(),
            name: formData.name,
            email: formData.email,
            role: formData.role,
            ...(formData.role === 'worker' && workerLocation ? {
                coordinates: workerLocation,
                serviceRadius: DEFAULT_SERVICE_RADIUS
            } : {})
        };

        const success = await registerUser(newUser);

        if (success) {
            navigate(newUser.role === 'citizen' ? '/citizen' : `/${newUser.role}`);
        } else {
            alert('Email already registered! Please log in instead.');
        }
        setIsLoading(false);
    };

    const roles = [
        {
            id: 'citizen',
            title: 'Citizen',
            description: 'Report issues & track municipal progress',
            icon: User,
            color: 'from-blue-500 to-blue-700'
        },
        // In this implementation, citizens can sign up. Workers are created by admin, 
        // but if the UI allows it, we make it look premium.
    ];

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decoration & Imagery */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-50/90 via-slate-100/95 to-slate-200/90 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1574958234937-25114ee0726d?q=80&w=2070&auto=format&fit=crop"
                    alt="Infrastructure Oversight"
                    className="absolute inset-0 w-full h-full object-cover opacity-10"
                />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#003366]/5 rounded-full blur-[120px] pointer-events-none"></div>
            </div>



            <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
                <div className="text-center mb-8">
                    <Link to="/" className="inline-flex flex-col items-center gap-4 group">
                        <div className="bg-[#003366] text-white p-5 rounded-[2.5rem] shadow-navy group-hover:scale-105 transition-transform duration-500 border-4 border-white/40">
                            <MapPin size={40} className="text-white" />
                        </div>
                        <div>
                            <span className="text-4xl font-black text-[#001a33] tracking-tighter block leading-none uppercase">Account Registry</span>
                            <span className="text-[10px] font-black text-slate-400 border-t border-slate-200 pt-2 px-4 uppercase tracking-[0.3em] mt-2 block">National Infrastructure Network</span>
                        </div>
                    </Link>
                </div>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl relative z-10 px-4 sm:px-0">
                <div className="bg-white/70 backdrop-blur-2xl py-12 px-8 shadow-2xl sm:rounded-[3rem] sm:px-16 border border-white/60 shadow-slate-200/50 relative overflow-hidden animate-reveal">

                    <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
                        <ShieldCheck size={180} />
                    </div>

                    <div className="text-center mb-10">
                        <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Create Account</h2>
                        <p className="text-sm font-medium text-slate-500">
                            Already registered?{' '}
                            <Link to="/login" className="font-black text-[#003366] hover:underline underline-offset-4 decoration-2">
                                Sign In Here
                            </Link>
                        </p>
                    </div>

                    <form className="space-y-8" onSubmit={handleSubmit}>
                        {/* Role Selection - Refined Premium Cards */}
                        <div className="space-y-4">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                Authority Level Selection
                            </label>
                            <div className="grid gap-4">
                                {roles.map((role) => {
                                    const Icon = role.icon;
                                    const isSelected = formData.role === role.id;
                                    return (
                                        <button
                                            key={role.id}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, role: role.id as UserRole })}
                                            className={`group relative w-full p-6 rounded-[2rem] border-2 transition-all flex items-center gap-6 text-left overflow-hidden ${isSelected
                                                ? 'border-[#003366] bg-[#003366]/5 shadow-lg scale-[1.02]'
                                                : 'border-slate-100 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                                                }`}
                                        >
                                            <div className="absolute top-0 right-0 p-4 opacity-[0.05] group-hover:scale-125 transition-transform duration-700">
                                                <Icon size={100} />
                                            </div>
                                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-sm ${isSelected ? 'bg-[#003366] text-white scale-110' : 'bg-white text-slate-400'
                                                }`}>
                                                <Icon size={28} />
                                            </div>
                                            <div className="relative z-10 pr-12">
                                                <p className={`font-black uppercase tracking-wide ${isSelected ? 'text-[#003366]' : 'text-slate-900'}`}>{role.title}</p>
                                                <p className={`text-xs mt-1 leading-relaxed ${isSelected ? 'text-slate-600 font-medium' : 'text-slate-500'}`}>{role.description}</p>
                                            </div>
                                            {isSelected && (
                                                <div className="absolute right-6 top-1/2 -translate-y-1/2">
                                                    <div className="w-6 h-6 bg-[#003366] rounded-full flex items-center justify-center text-white shadow-md">
                                                        <CheckCircle size={14} />
                                                    </div>
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}

                                <div className="p-6 bg-slate-900 rounded-[2rem] text-white overflow-hidden relative group">
                                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:rotate-12 transition-transform">
                                        <ShieldCheck size={40} />
                                    </div>
                                    <div className="flex items-center gap-3 mb-3">
                                        <span className="w-2 h-2 rounded-full bg-[#FF9933] animate-pulse"></span>
                                        <p className="font-black text-[10px] uppercase tracking-widest text-blue-300">Personnel Notice</p>
                                    </div>
                                    <p className="text-[11px] font-medium text-slate-300 leading-relaxed">
                                        Professional & Worker accounts are strictly provisioned by Regional Administrators. Contact your Municipal HQ for credentials.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Input Fields - Premium Glassmorphism style */}
                        <div className="space-y-6 pt-2">
                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Identity Manifest</label>
                                <div className="relative group">
                                    <User className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#003366] transition-colors" size={20} />
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-[#003366] outline-none transition-all font-bold text-slate-900"
                                        placeholder="Full Legal Name"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Institutional Communication</label>
                                <div className="relative group">
                                    <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#003366] transition-colors" size={20} />
                                    <input
                                        type="email"
                                        required
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className="w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-[#003366] outline-none transition-all font-bold text-slate-900"
                                        placeholder="Email Identity"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Secure Authorization Token</label>
                                <div className="relative group">
                                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#003366] transition-colors" size={20} />
                                    <input
                                        type="password"
                                        required
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        className="w-full pl-14 pr-6 py-5 border-2 border-slate-100 rounded-2xl bg-slate-50/50 focus:bg-white focus:border-[#003366] outline-none transition-all font-bold text-slate-900"
                                        placeholder="••••••••••••"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pt-4">
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full bg-[#003366] text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] hover:bg-[#001a33] transition-all flex items-center justify-center gap-4 disabled:opacity-50 shadow-navy hover:scale-[1.02] active:scale-[0.98]"
                            >
                                {isLoading ? (
                                    <Loader2 className="animate-spin" size={24} />
                                ) : (
                                    <>
                                        Authorize & Initialize <ArrowRight size={22} className="text-[#FF9933]" />
                                    </>
                                )}
                            </button>
                        </div>
                    </form>

                    <div className="mt-12 text-center border-t border-slate-50 pt-10">
                        <div className="p-4 bg-blue-50 rounded-2xl mb-8 border border-blue-100">
                            <div className="flex items-center justify-center gap-2 mb-2">
                                <Sparkles size={16} className="text-[#003366]" />
                                <p className="text-[10px] font-black text-[#003366] uppercase tracking-widest">Global Sovereignty Protection</p>
                            </div>
                            <p className="text-[11px] font-medium text-slate-500 leading-relaxed">
                                Your data is protected under the National Digital Infrastructure Act. Secure encryption is active.
                            </p>
                        </div>
                        <Link to="/login" className="inline-flex items-center gap-2 text-[10px] font-black text-slate-400 hover:text-[#003366] uppercase tracking-widest transition-colors">
                            ← Return to Primary Control
                        </Link>
                    </div>
                </div>
            </div>

            <footer className="mt-12 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] relative z-10 px-4">
                SRMS Official Citizen Registry v3.1 <br />
                <span className="text-[#003366] mt-1 block">Ministry of Electronics & Information Technology</span>
            </footer>
        </div>
    );
}
