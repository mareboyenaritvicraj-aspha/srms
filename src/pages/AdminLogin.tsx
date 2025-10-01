import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { ShieldCheck, Lock, Mail, ArrowRight, Loader2, MapPin, AlertCircle } from 'lucide-react';
import { validateAdminLogin, ADMIN_CONFIG } from '../lib/adminConfig';

export function AdminLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        if (validateAdminLogin(email, password)) {
            const adminUser = {
                id: ADMIN_CONFIG.id,
                name: ADMIN_CONFIG.name,
                email: ADMIN_CONFIG.email,
                role: ADMIN_CONFIG.role
            };
            await finalizeLogin(adminUser.id, adminUser.email, adminUser.role);
        } else {
            setError('Invalid administrative credentials. Access denied and logged.');
            setIsLoading(false);
        }
    };

    const finalizeLogin = async (userId: string, email: string, role: string) => {
        const { createSession } = await import('../lib/firestoreService');
        const sessionId = await createSession({ id: userId, email, role });

        useAppStore.setState({
            user: { id: userId, email, role: role as any, name: ADMIN_CONFIG.name },
            sessionId
        });
        navigate('/admin');
    };

    return (
        <div className="min-h-screen bg-[#001a33] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decoration & High-Tech Imagery */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-gradient-to-br from-[#001a33]/95 via-[#003366]/90 to-[#001a33]/95 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop"
                    alt="Digital Sovereignty"
                    className="absolute inset-0 w-full h-full object-cover opacity-30 scale-110"
                />
                <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-500/10 rounded-full blur-[150px] -translate-y-1/2 translate-x-1/2"></div>
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2"></div>
            </div>



            <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
                <div className="text-center mb-10">
                    <Link to="/" className="inline-flex flex-col items-center gap-6 group">
                        <div className="bg-[#FF9933] text-white p-6 rounded-[3rem] shadow-saffron group-hover:scale-110 transition-transform duration-700 border-4 border-white/20 relative overflow-hidden">
                            <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                            <ShieldCheck size={48} className="relative z-10" />
                        </div>
                        <div className="space-y-2">
                            <span className="text-5xl font-black text-white tracking-tighter block leading-none">ADMIN PORTAL</span>
                            <span className="text-xs font-black text-blue-400 uppercase tracking-[0.5em] block">National Infrastructure Oversight</span>
                        </div>
                    </Link>
                </div>

                <div className="bg-[#002b55]/40 backdrop-blur-3xl py-12 px-8 shadow-2xl sm:rounded-[4rem] sm:px-16 border border-white/10 shadow-black/50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
                        <Lock size={150} className="text-white" />
                    </div>

                    <div className="mb-8 p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-4">
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                        <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest leading-none pt-0.5">
                            Secure Encrypted Channel v4.2 Enabled
                        </p>
                    </div>

                    {error && (
                        <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-4 text-red-400 text-sm font-bold animate-shake">
                            <AlertCircle size={24} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <label className="block text-[10px] font-black text-blue-300/60 uppercase tracking-widest ml-2">Administrative ID</label>
                                <div className="relative group">
                                    <Mail className="absolute left-6 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-white transition-colors" size={22} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="admin@srms.nic.in"
                                        className="w-full pl-16 pr-6 py-6 border-2 border-white/5 rounded-3xl bg-white/5 focus:bg-white/10 focus:border-blue-500/50 outline-none transition-all font-bold text-white placeholder:text-blue-200/20"
                                    />
                                </div>
                            </div>
                            <div className="space-y-3">
                                <label className="block text-[10px] font-black text-blue-300/60 uppercase tracking-widest ml-2">Access Token</label>
                                <div className="relative group">
                                    <Lock className="absolute left-6 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-white transition-colors" size={22} />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                        className="w-full pl-16 pr-6 py-6 border-2 border-white/5 rounded-3xl bg-white/5 focus:bg-white/10 focus:border-blue-500/50 outline-none transition-all font-bold text-white placeholder:text-blue-200/20"
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-white text-[#001a33] py-6 rounded-3xl font-black uppercase tracking-[0.3em] hover:bg-white transition-all flex items-center justify-center gap-4 disabled:opacity-50 shadow-lg shadow-white/5 hover:scale-[1.02] active:scale-[0.98] group"
                        >
                            {isLoading ? <Loader2 className="animate-spin" size={28} /> : null}
                            Initialize Control
                            {!isLoading && <ArrowRight size={24} className="group-hover:translate-x-1 transition-transform" />}
                        </button>
                    </form>

                    <div className="mt-12 text-center border-t border-white/5 pt-10">
                        <Link to="/" className="inline-flex items-center gap-3 text-[11px] font-black text-blue-300/40 hover:text-white uppercase tracking-[0.2em] transition-all group">
                            <MapPin size={18} className="group-hover:-translate-y-1 transition-transform" />
                            Return to Public Registry
                        </Link>
                    </div>
                </div>
            </div>

            <footer className="mt-16 text-center text-[11px] font-black text-blue-400/40 uppercase tracking-[0.4em] relative z-10 px-6">
                Official Government of India Oversight Terminal <br />
                <span className="text-white/20 mt-2 block">Ministry of Electronics & Information Technology</span>
            </footer>
        </div>
    );
}
