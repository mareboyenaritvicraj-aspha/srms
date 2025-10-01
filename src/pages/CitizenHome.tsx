import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore, ISSUE_TYPES, type IssueType, type Report } from '../stores/appStore';
import { Plus, MapPin, Clock, CheckCircle, AlertCircle, Trash2, Filter, UserCircle, FileText, Shield } from 'lucide-react';
import { ReportForm } from '../components/ReportForm';
import { useLanguage } from '../lib/LanguageContext';
import { cn } from '../lib/utils';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, COLLECTIONS, updateSessionActivity } from '../lib/firestoreService';
import { useEffect } from 'react';

export function CitizenHome() {
    const { reports, deleteReport, user, logout, sessionId } = useAppStore();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [showReportForm, setShowReportForm] = useState(false);
    const [filterType, setFilterType] = useState<IssueType | 'all'>('all');
    const [sessionError, setSessionError] = useState<string | null>(null);

    useEffect(() => {
        if (!user?.id || !sessionId) return;

        // 1. REAL-TIME SESSION MONITORING
        const userDocRef = doc(db, COLLECTIONS.users, user.id);
        const unsubscribe = onSnapshot(userDocRef, (snapshot) => {
            if (snapshot.exists()) {
                const userData = snapshot.data();
                if (userData.currentSessionId && userData.currentSessionId !== sessionId) {
                    setSessionError('You have been logged in from another device. This session is now inactive.');
                    setTimeout(() => {
                        logout();
                        navigate('/');
                    }, 4000); // Give user 4 seconds to see the message
                }
            } else {
                setSessionError('Your account was not found.');
                setTimeout(() => {
                    logout();
                    navigate('/');
                }, 4000);
            }
        }, (err) => console.error('Citizen session listener error:', err));

        // 2. HEARTBEAT
        const hb = setInterval(() => {
            updateSessionActivity(sessionId, user.id).catch(e => console.error('Citizen HB failed:', e));
        }, 30000);

        return () => {
            unsubscribe();
            clearInterval(hb);
        };
    }, [user?.id, sessionId, logout, navigate]);

    // Check if profile is complete (mandatory fields: name, phone, address)
    const isProfileComplete = Boolean(user?.name && user?.phone && user?.address);

    // CRITICAL: Only show reports created by the current user
    const myReports = reports.filter(r => r.reportedBy === user?.id);

    const filteredReports = filterType === 'all'
        ? myReports
        : myReports.filter(r => r.issueType === filterType);

    const getIssueTypeInfo = (issueType?: IssueType) => {
        return ISSUE_TYPES.find(t => t.id === issueType) || ISSUE_TYPES[5]; // Default to 'other'
    };

    const stats = [
        { label: 'Files Submitted', value: myReports.length, color: 'text-blue-600', bg: 'bg-blue-50', icon: FileText },
        { label: 'Resolved Integrity', value: myReports.filter(r => r.status === 'completed').length, color: 'text-emerald-600', bg: 'bg-emerald-50', icon: CheckCircle },
        { label: 'Active Process', value: myReports.filter(r => r.status === 'pending' || r.status === 'assigned').length, color: 'text-amber-600', bg: 'bg-amber-50', icon: Clock },
    ];

    return (
        <div className="space-y-10 font-sans relative pb-20">
            {/* Session Expired Overlay */}
            {sessionError && (
                <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
                    <div className="bg-white rounded-[2.5rem] p-10 max-w-sm w-full text-center shadow-navy border-t-8 border-accent-600 animate-reveal">
                        <div className="w-24 h-24 bg-accent-50 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-inner">
                            <AlertCircle className="w-12 h-12 text-accent-600" />
                        </div>
                        <h2 className="text-3xl font-black text-[#001a33] mb-3 tracking-tighter">Session Inactive</h2>
                        <p className="text-slate-500 mb-8 font-medium leading-relaxed">{sessionError}</p>
                        <div className="flex items-center justify-center gap-3 py-3 px-6 bg-slate-50 rounded-2xl">
                            <div className="w-2 h-2 bg-accent-600 rounded-full animate-ping"></div>
                            <span className="text-xs font-black uppercase tracking-widest text-[#003366]">Redirecting to Terminal</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Profile Security Notice */}
            {!isProfileComplete && (
                <div className="bg-[#003366] text-white rounded-[2rem] p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-navy border-t-4 border-accent-600 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-700">
                        <UserCircle size={100} />
                    </div>
                    <div className="flex items-center gap-6 relative z-10">
                        <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-md border border-white/20">
                            <Shield className="w-8 h-8 text-accent-500" />
                        </div>
                        <div>
                            <p className="font-black text-xs uppercase tracking-[0.2em] text-accent-500 mb-1">Security Requirement</p>
                            <h3 className="text-xl font-bold">Unconfirmed Citizen Profile</h3>
                            <p className="text-sm text-blue-100/80 mt-1 font-medium italic">Complete institutional identity records to enable infrastructure reporting capabilities.</p>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate('/profile')}
                        className="px-8 py-4 bg-white text-[#003366] rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-xl active:scale-95 relative z-10"
                    >
                        Personnel Terminal
                    </button>
                </div>
            )}

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 animate-reveal">
                <div>
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-12 h-1.5 bg-accent-600 rounded-full"></span>
                        <span className="text-xs font-black text-slate-400 uppercase tracking-[0.4em]">Official Registry Dashboard</span>
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black text-[#001a33] tracking-tighter leading-tight">Registry <span className="text-[#003366]">Command</span></h1>
                    <p className="text-slate-500 mt-2 font-medium">Monitoring public infrastructure integrity in real-time.</p>
                </div>
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => isProfileComplete ? setShowReportForm(true) : navigate('/profile')}
                        className={cn(
                            "flex items-center gap-3 px-8 py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] transition-all shadow-navy group hover:scale-105 active:scale-95 text-xs",
                            isProfileComplete
                                ? "bg-[#003366] text-white hover:bg-[#001a33]"
                                : "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                        )}
                    >
                        <Plus size={20} className="text-[#FF9933]" />
                        Report Integrity Issue
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-reveal [animation-delay:100ms]">
                {stats.map((stat, i) => {
                    const Icon = stat.icon;
                    return (
                        <div key={i} className="bg-white/70 backdrop-blur-xl border border-white/40 p-8 rounded-[2rem] shadow-xl shadow-slate-200/50 flex items-center gap-6 group hover:border-[#003366]/20 transition-all duration-500">
                            <div className={cn("p-4 rounded-2xl shadow-inner transition-transform group-hover:scale-110", stat.bg, stat.color)}>
                                <Icon size={28} />
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                                <p className="text-4xl font-black text-[#001a33] tracking-tighter">{stat.value}</p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Category Filter */}
            {myReports.length > 0 && (
                <div className="flex items-center gap-3 overflow-x-auto pb-4 no-scrollbar animate-reveal [animation-delay:200ms]">
                    <div className="flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-navy shrink-0">
                        <Filter size={14} className="text-accent-500" />
                        Criteria
                    </div>
                    <button
                        onClick={() => setFilterType('all')}
                        className={cn(
                            "px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border-2",
                            filterType === 'all'
                                ? "bg-white border-[#003366] text-[#003366] shadow-md"
                                : "bg-white/50 border-slate-100 text-slate-400 hover:border-slate-300"
                        )}
                    >
                        Global ({myReports.length})
                    </button>
                    {ISSUE_TYPES.map(type => {
                        const count = myReports.filter(r => r.issueType === type.id).length;
                        if (count === 0) return null;
                        return (
                            <button
                                key={type.id}
                                onClick={() => setFilterType(type.id)}
                                className={cn(
                                    "px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap border-2",
                                    filterType === type.id
                                        ? "bg-white border-[#003366] text-[#003366] shadow-md"
                                        : "bg-white/50 border-slate-100 text-slate-400 hover:border-slate-300"
                                )}
                            >
                                <span>{type.icon}</span>
                                {type.label} ({count})
                            </button>
                        );
                    })}
                </div>
            )}

            {myReports.length === 0 ? (
                <div className="bg-white/50 backdrop-blur-sm rounded-[3rem] p-24 text-center border-4 border-dashed border-slate-200 animate-reveal [animation-delay:300ms]">
                    <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl">
                        <MapPin className="text-slate-200" size={48} />
                    </div>
                    <h3 className="text-3xl font-black text-[#001a33] mb-3 tracking-tighter">Zero Active Filings</h3>
                    <p className="text-slate-500 max-w-sm mx-auto mb-10 font-medium">
                        Your official infrastructure registry is currently empty. Start reporting to improve our public spaces.
                    </p>
                    <button
                        onClick={() => setShowReportForm(true)}
                        className="bg-[#003366] text-white px-10 py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-navy hover:scale-105 active:scale-95 transition-all text-xs"
                    >
                        Initiate Reporting Sequence
                    </button>
                </div>
            ) : filteredReports.length === 0 ? (
                <div className="bg-white/70 backdrop-blur-md rounded-[2.5rem] p-16 text-center border-2 border-slate-100 shadow-xl">
                    <p className="text-slate-400 font-black text-xs uppercase tracking-widest">No matching registry entries found</p>
                </div>
            ) : (
                <div className="grid gap-6 sm:gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 animate-reveal [animation-delay:300ms]">
                    {filteredReports.map((report) => {
                        const issueInfo = getIssueTypeInfo(report.issueType);
                        return (
                            <div key={report.id} className="bg-white rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50 hover:shadow-2xl transition-all duration-500 group border border-white/40 ring-1 ring-slate-100">
                                <div className="aspect-[4/3] bg-slate-900 relative overflow-hidden">
                                    <img
                                        src={report.imageUrl}
                                        alt="Official Entry Record"
                                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 opacity-80 group-hover:opacity-100"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#001a33]/80 via-transparent to-transparent" />

                                    {/* Status Badge - Fixed to Top Right */}
                                    <div className={cn(
                                        "absolute top-5 right-5 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-lg backdrop-blur-md",
                                        report.status === 'pending' ? 'bg-amber-500/90 text-white border-amber-400' :
                                            report.status === 'assigned' ? 'bg-blue-600/90 text-white border-blue-500' :
                                                'bg-emerald-600/90 text-white border-emerald-500'
                                    )}>
                                        {report.status}
                                    </div>

                                    {/* Issue Type Badge */}
                                    <div className="absolute top-5 left-5 px-4 py-2 rounded-xl bg-white/90 backdrop-blur-md text-[10px] font-black uppercase tracking-widest text-[#003366] shadow-lg flex items-center gap-2 border border-white/40 font-mono">
                                        <span>{issueInfo.icon}</span>
                                        {issueInfo.label}
                                    </div>

                                    <div className="absolute bottom-5 left-5 right-5">
                                        <div className="flex items-center gap-2 text-white/90 text-[10px] font-black uppercase tracking-widest">
                                            <MapPin size={14} className="text-accent-500 shrink-0" />
                                            <span className="truncate">{report.location}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-6 sm:p-8">
                                    <div className="flex items-center justify-between mb-6">
                                        <div className="px-3 py-1 bg-slate-100 rounded-lg text-[9px] font-black text-slate-400 uppercase tracking-widest font-mono">
                                            UID: {report.id.slice(0, 8)}
                                        </div>
                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                            {new Date(report.timestamp).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </span>
                                    </div>

                                    {report.description ? (
                                        <p className="text-sm font-medium text-slate-600 mb-6 line-clamp-2 leading-relaxed italic border-l-3 border-slate-100 pl-4">
                                            "{report.description}"
                                        </p>
                                    ) : (
                                        <div className="h-10 mb-6"></div>
                                    )}

                                    <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Current Status</span>
                                            <div className="flex items-center gap-2">
                                                {report.status === 'pending' && <span className="flex items-center gap-2 text-amber-600 font-black uppercase text-[10px] tracking-widest"><Clock size={14} /> {t('status.awaitingReview')}</span>}
                                                {report.status === 'assigned' && <span className="flex items-center gap-2 text-blue-600 font-black uppercase text-[10px] tracking-widest"><AlertCircle size={14} /> {t('status.inProgress')}</span>}
                                                {report.status === 'completed' && <span className="flex items-center gap-2 text-emerald-600 font-black uppercase text-[10px] tracking-widest"><CheckCircle size={14} /> Integrity Restored</span>}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => deleteReport(report.id)}
                                            className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all duration-300"
                                            title="Archive Entry"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {showReportForm && <ReportForm onClose={() => setShowReportForm(false)} />}
        </div>
    );
}
