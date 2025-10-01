import { useNavigate } from 'react-router-dom';
import { useAppStore, ISSUE_TYPES } from '../stores/appStore';
import { MapPin, Camera, Clock, CheckCircle2, ArrowRight, AlertTriangle, Shield, Star, Sparkles, Phone, FileText, Users, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { useState, useEffect } from 'react';
import { firestoreGetAllUsers, firestoreGetAllReports } from '../lib/firestoreService';

export function Landing() {
    const { user } = useAppStore();
    const navigate = useNavigate();
    const { t } = useLanguage();

    // Live stats from Firestore
    const [liveStats, setLiveStats] = useState({
        totalReports: 0,
        resolvedReports: 0,
        activeWorkers: 0,
        districts: 0,
    });

    useEffect(() => {
        const fetchLiveStats = async () => {
            try {
                const [users, reports] = await Promise.all([
                    firestoreGetAllUsers(),
                    firestoreGetAllReports(),
                ]);

                const workers = users.filter(u => u.role === 'worker');
                const resolved = reports.filter(r => (r.status as string) === 'resolved' || r.status === 'completed');

                // Get unique districts/areas from report locations
                const uniqueAreas = new Set(
                    reports
                        .map(r => r.location?.split(',').pop()?.trim())
                        .filter(Boolean)
                );

                setLiveStats({
                    totalReports: reports.length,
                    resolvedReports: resolved.length,
                    activeWorkers: workers.length,
                    districts: uniqueAreas.size || 1,
                });
            } catch (error) {
                console.error('Failed to fetch live stats:', error);
            }
        };

        fetchLiveStats();
    }, []);

    const handleGetStarted = () => {
        if (user) {
            // If logged in, go to citizen dashboard for reporting
            navigate('/citizen');
        } else {
            // Navigate to login for citizens (then to reporting page after login)
            navigate('/login');
        }
    };

    const steps = [
        {
            step: 1,
            icon: Camera,
            title: 'Capture Issue',
            description: 'Take a photo or video of the road damage with your phone',
            color: 'bg-blue-100 text-blue-600'
        },
        {
            step: 2,
            icon: MapPin,
            title: 'Auto Location',
            description: 'Your GPS location is automatically detected and tagged',
            color: 'bg-green-100 text-green-600'
        },
        {
            step: 3,
            icon: FileText,
            title: 'Submit Report',
            description: 'Add details and submit - takes less than a minute',
            color: 'bg-purple-100 text-purple-600'
        },
        {
            step: 4,
            icon: CheckCircle2,
            title: 'Track Progress',
            description: 'Get notifications as your issue gets resolved',
            color: 'bg-orange-100 text-orange-600'
        }
    ];

    const benefits = [
        { icon: Clock, title: 'Quick Reporting', desc: 'Report in under 60 seconds' },
        { icon: MapPin, title: 'GPS Tracking', desc: 'Automatic location detection' },
        { icon: Shield, title: 'Government Backed', desc: 'Official initiative' },
        { icon: Star, title: 'Track Progress', desc: 'Real-time status updates' },
    ];

    return (
        <div className="min-h-screen bg-white flex flex-col font-sans">
            {/* Hero Section - Official Government Portal Aesthetic */}
            <div className="relative min-h-[90vh] flex items-center bg-[#001a33] text-white overflow-hidden">
                {/* Background Pattern & Image */}
                <div className="absolute inset-0 z-0">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#001a33] via-[#001a33]/80 to-transparent z-10"></div>
                    <img
                        src="https://images.unsplash.com/photo-1573167243872-a3c8833095ac?q=80&w=2069&auto=format&fit=crop"
                        alt="Infrastructure"
                        className="absolute inset-0 w-full h-full object-cover opacity-40"
                    />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-from)_0%,_transparent_70%)] from-brand-500/10 opacity-50 z-10"></div>
                </div>

                <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32">
                    <div className="max-w-3xl">
                        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 backdrop-blur-md border border-white/10 text-accent-300 text-sm font-semibold mb-8 animate-fade-in-up">
                            <ShieldCheck size={18} className="text-[#FF9933]" />
                            <span className="tracking-wider uppercase text-xs">National Road Infrastructure Support</span>
                        </div>

                        <h1 className="text-4xl sm:text-6xl md:text-8xl font-black tracking-tight mb-8 leading-[1.1] animate-fade-in-up [animation-delay:100ms] text-shadow-premium">
                            Engineering <br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF9933] to-[#FFFFFF]">
                                Safer Roads
                            </span><br />
                            For India
                        </h1>

                        <p className="text-xl md:text-2xl text-blue-100/80 max-w-2xl mb-12 leading-relaxed animate-fade-in-up [animation-delay:200ms]">
                            A centralized government platform for rapid reporting, AI-driven validation,
                            and professional maintenance of our national road network.
                        </p>

                        <div className="flex flex-wrap gap-5 animate-fade-in-up [animation-delay:300ms]">
                            <button
                                onClick={handleGetStarted}
                                className="btn-accent px-10 py-5 text-lg shadow-saffron flex items-center justify-center gap-3 group"
                            >
                                <Camera size={24} className="group-hover:scale-110 transition-transform" />
                                Report an Issue
                                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                            </button>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => navigate('/worker-login')}
                                    className="px-6 py-5 rounded-xl bg-white/5 backdrop-blur-md border border-white/10 hover:bg-white/10 transition-all font-bold text-sm flex items-center gap-2"
                                >
                                    <Users size={18} className="text-blue-300" />
                                    Worker Portal
                                </button>
                                <button
                                    onClick={() => navigate('/admin-login')}
                                    className="px-6 py-5 rounded-xl bg-[#003366] border border-white/10 hover:bg-[#004080] transition-all font-bold text-sm flex items-center gap-2 shadow-navy"
                                >
                                    <Shield size={18} className="text-[#FF9933]" />
                                    Admin Console
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Decorative Edge */}
                <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-slate-50 to-transparent z-20"></div>
            </div>

            {/* Quick Benefits Bar */}
            <div className="relative z-20 -mt-8 sm:-mt-16 max-w-5xl mx-auto px-4 w-full">
                <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {benefits.map((item, idx) => {
                            const Icon = item.icon;
                            return (
                                <div key={idx} className="flex items-center gap-3 text-center sm:text-left">
                                    <div className="w-12 h-12 bg-brand-100 text-brand-600 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <Icon size={22} />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">{item.title}</p>
                                        <p className="text-xs text-gray-500">{item.desc}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* How It Works Section - Refined Glassmorphism */}
            <div id="how-it-works" className="py-24 bg-slate-50 relative">
                <div className="absolute top-0 left-0 w-64 h-64 bg-accent-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="text-center mb-20">
                        <div className="inline-flex items-center justify-center px-4 py-1.5 bg-brand-100 text-brand-700 rounded-full mb-6">
                            <Sparkles size={16} className="mr-2" />
                            <span className="font-bold text-xs tracking-widest uppercase">Operational Workflow</span>
                        </div>
                        <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-6">How It Works</h2>
                        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                            Transforming community reporting into professional action through a seamless
                            four-step engineering workflow.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                        {steps.map((step, idx) => {
                            const Icon = step.icon;
                            return (
                                <div
                                    key={idx}
                                    className="group relative bg-white p-8 rounded-3xl border border-slate-200 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 overflow-hidden"
                                >
                                    <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 ${step.color.split(' ')[0]} opacity-20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700`}></div>

                                    <div className="relative z-10">
                                        <div className="flex justify-between items-start mb-6">
                                            <div className={`w-14 h-14 ${step.color} rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-500`}>
                                                <Icon size={28} />
                                            </div>
                                            <span className="text-4xl font-black text-slate-100 group-hover:text-slate-200 transition-colors">0{step.step}</span>
                                        </div>
                                        <h3 className="text-xl font-extrabold text-slate-900 mb-3">{step.title}</h3>
                                        <p className="text-slate-500 text-sm leading-relaxed">{step.description}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* What You Can Report Section - Professional Grid */}
            <div className="py-24 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center justify-center px-4 py-1.5 bg-accent-100 text-accent-700 rounded-full mb-6">
                            <AlertTriangle size={16} className="mr-2 text-[#ea580c]" />
                            <span className="font-bold text-xs tracking-widest uppercase">Reporting Categories</span>
                        </div>
                        <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-6">{t('landing.reportTypes')}</h2>
                        <p className="text-lg text-slate-600 max-w-2xl mx-auto">{t('landing.reportTypesDesc')}</p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
                        {ISSUE_TYPES.map((type, idx) => (
                            <div
                                key={type.id}
                                className="group relative bg-slate-50 p-8 rounded-3xl border border-slate-100 hover:bg-white hover:border-accent-200 hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 text-center cursor-default overflow-hidden"
                                style={{ animationDelay: `${idx * 50}ms` }}
                            >
                                <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-accent-300 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <div className="text-5xl mb-5 group-hover:scale-125 group-hover:rotate-6 transition-transform duration-500">{type.icon}</div>
                                <h3 className="text-sm font-black text-slate-900 mb-2">{t(`issue.${type.id}`) || type.label}</h3>
                                <div className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold tracking-tighter uppercase border ${type.color.replace('bg-', 'bg-opacity-10 text-')}`}>
                                    Active Now
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="mt-16 text-center">
                        <button
                            onClick={handleGetStarted}
                            className="btn-accent px-12 py-5 inline-flex items-center gap-3 text-lg shadow-saffron group"
                        >
                            <Camera size={24} />
                            Launch Reporting Portal <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Stats Section - Live Intelligence Dashboard */}
            <div className="py-20 bg-[#001a33] text-white relative overflow-hidden">
                <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=2069&auto=format&fit=crop')] bg-cover bg-center"></div>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-black uppercase tracking-widest">
                            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                            Live Infrastructure Intelligence
                        </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-12">
                        {[
                            { label: 'Issues Reported', val: liveStats.totalReports, color: 'text-[#FF9933]' },
                            { label: 'Issues Resolved', val: liveStats.resolvedReports, color: 'text-green-400' },
                            { label: 'Active Personnel', val: liveStats.activeWorkers, color: 'text-blue-400' },
                            { label: 'Operational Areas', val: liveStats.districts, color: 'text-purple-400' }
                        ].map((stat, i) => (
                            <div key={i} className="text-center p-8 bg-white/5 backdrop-blur-sm rounded-3xl border border-white/5 hover:border-white/10 transition-colors group">
                                <p className={`text-5xl md:text-6xl font-black mb-3 ${stat.color} group-hover:scale-110 transition-transform duration-500`}>{stat.val}</p>
                                <p className="text-blue-100/60 font-bold uppercase tracking-widest text-xs">{stat.label}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* CTA Section - National Impact */}
            <div className="py-24 bg-white">
                <div className="max-w-6xl mx-auto px-4">
                    <div className="relative rounded-[3rem] p-12 md:p-20 overflow-hidden shadow-navy isolate">
                        <div className="absolute inset-0 z-[-1] bg-[#002b55]"></div>
                        <img
                            src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=2069&auto=format&fit=crop"
                            alt="Road"
                            className="absolute inset-0 w-full h-full object-cover opacity-20 z-[-1] mix-blend-overlay"
                        />
                        <div className="absolute top-0 left-0 w-full h-[15px] bg-[#FF9933]"></div>
                        <div className="absolute bottom-0 left-0 w-full h-[15px] bg-[#128807]"></div>

                        <div className="text-center max-w-3xl mx-auto">
                            <h2 className="text-3xl md:text-6xl font-black text-white mb-8 text-shadow-premium">
                                Help Build Better <br />
                                Infrastructure Today
                            </h2>
                            <p className="text-blue-100/80 text-lg md:text-xl mb-12 leading-relaxed font-medium">
                                Join our national mission to create safer, more efficient road networks across the country.
                                Your participation directly impacts local infrastructure quality.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-5 justify-center">
                                <button
                                    onClick={handleGetStarted}
                                    className="bg-white text-[#003366] px-12 py-5 rounded-2xl font-black text-lg hover:bg-slate-100 transition-all shadow-2xl flex items-center justify-center gap-3 active:scale-95"
                                >
                                    <Users size={24} />
                                    Join as Citizen
                                    <ArrowRight size={22} />
                                </button>
                                <button
                                    onClick={() => navigate('/support')}
                                    className="bg-white/10 backdrop-blur-md text-white border border-white/20 px-8 py-5 rounded-2xl font-bold hover:bg-white/20 transition-all flex items-center justify-center gap-2"
                                >
                                    Contact Support Office
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
}
