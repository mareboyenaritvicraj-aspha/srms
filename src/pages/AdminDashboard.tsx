import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAppStore, type Report, ISSUE_TYPES } from '../stores/appStore';
import { firestoreGetAllReports, getAllActiveSessions, type SessionData, updateSessionActivity } from '../lib/firestoreService';
import {
    IndianRupee, TrendingUp, Users, PlusCircle, CheckCircle, Video, Play, X,
    LayoutDashboard, FileText, UserCircle, BarChart3, Search, Activity, ShieldAlert,
    Clock, AlertTriangle, Download, Award, Target, Briefcase, ArrowUpRight, CreditCard, Wallet, UserPlus, MapPin, RefreshCw, Trash2, MousePointer2, Star, MessageSquare
} from 'lucide-react';
import { cn } from '../lib/utils';
import { createPaymentOrder, openPaymentPopup, RAZORPAY_CONFIG } from '../lib/paymentService';
import { calculateDistance } from '../lib/locationUtils';

type AdminTab = 'overview' | 'reports' | 'workers' | 'citizens' | 'analytics';
type ReportFilter = 'all' | 'pending' | 'assigned' | 'completed';

export function AdminDashboard() {
    const { sessionId, user, funds, reports, addFunds, approvePayment, users, updateReportStatus, deleteUserById, updateUserById, registerUser } = useAppStore();
    const [selectedVideo, setSelectedVideo] = useState<Report | null>(null);
    const [activeTab, setActiveTab] = useState<AdminTab>('overview');
    const [reportFilter, setReportFilter] = useState<ReportFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [issueTypeFilter, setIssueTypeFilter] = useState<string>('all');
    const [showAddFundsModal, setShowAddFundsModal] = useState(false);
    const [fundAmount, setFundAmount] = useState<number>(50000);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [manualSelectReportId, setManualSelectReportId] = useState<string | null>(null);
    const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);

    const toggleReportSelection = (id: string) => {
        setSelectedReportIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };
    const [isSyncing, setIsSyncing] = useState(false);

    // Create Worker Modal State
    const [showCreateWorkerModal, setShowCreateWorkerModal] = useState(false);
    const [newWorkerName, setNewWorkerName] = useState('');
    const [newWorkerEmail, setNewWorkerEmail] = useState('');
    const [newWorkerPhone, setNewWorkerPhone] = useState('');
    const [newWorkerLat, setNewWorkerLat] = useState<string>('17.3850'); // Default Hyderabad Lat
    const [newWorkerLng, setNewWorkerLng] = useState<string>('78.4867'); // Default Hyderabad Lng
    const [isCreatingWorker, setIsCreatingWorker] = useState(false);
    const [createWorkerError, setCreateWorkerError] = useState('');
    const [createWorkerSuccess, setCreateWorkerSuccess] = useState('');
    const [newWorkerType, setNewWorkerType] = useState<'plumber' | 'electrician'>('plumber');
    const [newWorkerSubCategory, setNewWorkerSubCategory] = useState('');
    const [newWorkerExperience, setNewWorkerExperience] = useState('');
    const [editingWorkerLocation, setEditingWorkerLocation] = useState<{ id: string, name: string, lat: string, lng: string } | null>(null);

    // Active Sessions State
    const [activeSessions, setActiveSessions] = useState<SessionData[]>([]);

    // Heartbeat to keep Firestore session alive
    useEffect(() => {
        if (!user?.id || !sessionId) return;

        const hb = setInterval(() => {
            updateSessionActivity(sessionId, user.id).catch(e => console.error('Admin HB failed:', e));
        }, 30000);

        return () => clearInterval(hb);
    }, [user?.id, sessionId]);

    // Fetch active sessions
    useEffect(() => {
        const fetchSessions = async () => {
            try {
                const sessions = await getAllActiveSessions();
                setActiveSessions(sessions);
            } catch (error) {
                console.error('Failed to fetch sessions:', error);
            }
        };
        fetchSessions();
        const interval = setInterval(fetchSessions, 15000); // Refresh every 15 seconds
        return () => clearInterval(interval);
    }, []);

    // Manual sync function to fetch reports and users from Firebase
    const syncDatabase = useCallback(async () => {
        setIsSyncing(true);
        try {
            const [freshReports, freshUsers] = await Promise.all([
                firestoreGetAllReports(),
                useAppStore.getState().initializeFirestore().then(() => useAppStore.getState().users)
            ]);

            console.log('🔄 Manual sync: fetched', freshReports.length, 'reports and', freshUsers.length, 'users');
            useAppStore.getState().setReports(freshReports);
            useAppStore.getState().setUsers(freshUsers);

            // Re-fetch users explicitly if initializeFirestore was already called
            const { firestoreGetAllUsers } = await import('../lib/firestoreService');
            const latestUsers = await firestoreGetAllUsers();
            useAppStore.getState().setUsers(latestUsers);

        } catch (error) {
            console.error('Sync failed:', error);
        } finally {
            setIsSyncing(false);
        }
    }, []);

    // Auto-sync on mount
    useEffect(() => {
        syncDatabase();
    }, [syncDatabase]);

    // Workers data
    const workers = users.filter(u => u.role === 'worker');

    // Helper function to get workers within a radius of a report's coordinates
    const getNearbyWorkers = (reportCoords: [number, number], radiusKm: number = 10) => {
        return workers
            .map(worker => ({
                ...worker,
                distance: worker.coordinates ? calculateDistance(reportCoords, worker.coordinates) : Infinity
            }))
            .filter(w => radiusKm === Infinity || w.distance <= radiusKm)
            .sort((a, b) => a.distance - b.distance);
    };

    // Auto-assign function: Finds nearest worker within 10km and assigns
    // Prioritizes nearest, then those with fewer active jobs
    const handleAutoAssign = async (report: Report) => {
        const nearbyWorkers = getNearbyWorkers(report.coordinates);

        if (nearbyWorkers.length > 0) {
            // Further optimization: Sort by distance, then by active workload
            const bestWorker = nearbyWorkers.sort((a, b) => {
                if (Math.abs(a.distance - b.distance) < 0.1) { // If distance is very similar (within 100m)
                    // Find worker stats for workload comparison
                    const aStats = workerStats.find(s => s.id === a.id);
                    const bStats = workerStats.find(s => s.id === b.id);
                    return (aStats?.active || 0) - (bStats?.active || 0);
                }
                return a.distance - b.distance;
            })[0];

            await updateReportStatus(report.id, 'assigned', bestWorker.id);
            return { success: true, workerName: bestWorker.name, distance: bestWorker.distance };
        }
        return { success: false, error: 'No workers within 10km' };
    };


    const handleBulkAutoAssign = async () => {
        if (selectedReportIds.length === 0) return;

        setIsSyncing(true);
        let successCount = 0;
        let failCount = 0;

        for (const reportId of selectedReportIds) {
            const report = reports.find(r => r.id === reportId);
            if (report && report.status === 'pending') {
                const result = await handleAutoAssign(report);
                if (result.success) successCount++;
                else failCount++;
            }
        }

        setIsSyncing(false);
        alert(`Bulk Assignment Complete:\n✅ ${successCount} reports assigned\n${failCount > 0 ? `⚠️ ${failCount} reports could not be assigned (no nearby workers)` : ''}`);
        setSelectedReportIds([]);
    };

    const citizens = users.filter(u => u.role === 'citizen');

    // Calculate statistics
    const stats = useMemo(() => {
        const pending = reports.filter(r => r.status === 'pending').length;
        const assigned = reports.filter(r => r.status === 'assigned').length;
        const completed = reports.filter(r => r.paymentStatus === 'paid').length;
        const pendingApproval = reports.filter(r => r.paymentStatus === 'pending_approval').length;
        const totalPaid = completed * 5000;

        return {
            totalFunds: funds.total - funds.allocated,
            allocated: funds.allocated,
            pending,
            assigned,
            completed,
            pendingApproval,
            totalReports: reports.length,
            totalWorkers: workers.length,
            totalCitizens: citizens.length,
            completionRate: reports.length > 0 ? Math.round((completed / reports.length) * 100) : 0,
            totalPaid
        };
    }, [funds, reports, workers, citizens]);

    // Filtered reports
    const filteredReports = useMemo(() => {
        let result = [...reports];

        // Filter by status
        if (reportFilter !== 'all') {
            result = result.filter(r => r.status === reportFilter);
        }

        // Filter by issue type
        if (issueTypeFilter !== 'all') {
            result = result.filter(r => r.issueType === issueTypeFilter);
        }

        // Search by location
        if (searchQuery) {
            result = result.filter(r =>
                r.location.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        return result.sort((a, b) => b.timestamp - a.timestamp);
    }, [reports, reportFilter, issueTypeFilter, searchQuery]);

    // Worker performance data
    const workerStats = useMemo(() => {
        return workers.map(worker => {
            const workerReports = reports.filter(r => r.assignedTo === worker.id);
            const completed = workerReports.filter(r => r.paymentStatus === 'paid').length;
            const pending = workerReports.filter(r => r.paymentStatus === 'pending_approval').length;
            const active = workerReports.filter(r => r.status === 'assigned' && r.paymentStatus === 'unpaid').length;
            const earnings = completed * 5000;

            return {
                ...worker,
                totalJobs: workerReports.length,
                completed,
                pending,
                active,
                earnings,
                completionRate: workerReports.length > 0 ? Math.round((completed / workerReports.length) * 100) : 0
            };
        }).sort((a, b) => b.earnings - a.earnings);
    }, [workers, reports]);

    // Citizen statistics data
    const citizenStats = useMemo(() => {
        return citizens.map(citizen => {
            const citizenReports = reports.filter(r => r.reportedBy === citizen.id);
            const completed = citizenReports.filter(r => r.paymentStatus === 'paid').length;
            const pending = citizenReports.filter(r => r.status === 'pending').length;
            // Citizen rewards discontinued

            return {
                ...citizen,
                totalReports: citizenReports.length,
                completed,
                pending
            };
        }).sort((a, b) => b.totalReports - a.totalReports);
    }, [citizens, reports]);

    // Issue type breakdown
    const issueBreakdown = useMemo(() => {
        return ISSUE_TYPES.map(type => ({
            ...type,
            count: reports.filter(r => r.issueType === type.id).length
        })).sort((a, b) => b.count - a.count);
    }, [reports]);

    // Export data function
    const exportData = () => {
        const headers = ['Report ID', 'Location', 'Issue Type', 'Status', 'Payment Status', 'Date', 'Assigned Worker', 'Coordinates'];
        const csvRows = [headers.join(',')];

        reports.forEach(report => {
            const issueType = ISSUE_TYPES.find(t => t.id === report.issueType)?.label || report.issueType;
            const worker = workers.find(w => w.id === report.assignedTo)?.name || 'Unassigned';
            const row = [
                report.id,
                `"${report.location.replace(/"/g, '""')}"`,
                issueType,
                report.status,
                report.paymentStatus,
                new Date(report.timestamp).toLocaleDateString('en-IN'),
                worker,
                `"${report.coordinates[0]}, ${report.coordinates[1]}"`
            ];
            csvRows.push(row.join(','));
        });

        csvRows.push('');
        csvRows.push(`Total Reports,${reports.length}`);
        csvRows.push(`Pending,${stats.pending}`);
        csvRows.push(`In Progress,${stats.assigned}`);
        csvRows.push(`Completed,${stats.completed}`);
        csvRows.push(`Total Workers,${workers.length}`);
        csvRows.push(`Total Funds,₹${funds.total.toLocaleString()}`);
        csvRows.push(`Allocated Funds,₹${funds.allocated.toLocaleString()}`);

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `SRMS_Report_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Export Rating Report function
    const exportRatingReport = () => {
        const headers = ['Citizen Name', 'Assigned Worker', 'Comment', 'Star Count'];
        const csvRows = [headers.join(',')];

        reports.filter(r => r.citizenRating).forEach(report => {
            const citizen = users.find(u => u.id === report.reportedBy);
            const worker = users.find(u => u.id === report.assignedTo);
            const citizenName = citizen?.name || citizen?.phone || 'Unknown';
            const workerName = worker?.name || worker?.phone || 'Unknown';
            const row = [
                `"${citizenName.replace(/"/g, '""')}"`,
                `"${workerName.replace(/"/g, '""')}"`,
                `"${(report.citizenComment || 'No comment').replace(/"/g, '""')}"`,
                report.citizenRating || 0
            ];
            csvRows.push(row.join(','));
        });

        csvRows.push('');
        csvRows.push(`Total Rated Reports,${reports.filter(r => r.citizenRating).length}`);
        const avgRating = reports.filter(r => r.citizenRating).reduce((sum, r) => sum + (r.citizenRating || 0), 0) / (reports.filter(r => r.citizenRating).length || 1);
        csvRows.push(`Average Rating,${avgRating.toFixed(1)}`);

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `SRMS_Rating_Report_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const tabs = [
        { id: 'overview' as AdminTab, label: 'Overview', icon: LayoutDashboard },
        { id: 'reports' as AdminTab, label: 'Reports', icon: FileText },
        { id: 'workers' as AdminTab, label: 'Workers', icon: UserCircle },
        { id: 'citizens' as AdminTab, label: 'Citizens', icon: Users },
        { id: 'analytics' as AdminTab, label: 'Analytics', icon: BarChart3 },
    ];

    return (
        <div className="space-y-6 font-sans relative">
            {/* National Identity Bar */}
            <div className="fixed top-0 left-0 right-0 h-1.5 flex z-[60]">
                <div className="flex-1 bg-[#FF9933]"></div>
                <div className="flex-1 bg-white"></div>
                <div className="flex-1 bg-[#138808]"></div>
            </div>


            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 animate-fade-in-up">
                <div className="flex items-start gap-4">
                    <div className="hidden sm:flex bg-[#003366] text-white p-3.5 rounded-2xl shadow-navy border-2 border-white/20 shrink-0">
                        <ShieldAlert size={28} className="text-accent-400" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-black text-accent-600 uppercase tracking-[0.3em] bg-accent-50 px-2 py-0.5 rounded-md border border-accent-100">Restricted Access</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black text-[#001a33] tracking-tighter leading-none mb-1">Admin Command Center</h1>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-md">Institutional control terminal for the Smart Road Maintenance Ecosystem</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <button
                        onClick={syncDatabase}
                        disabled={isSyncing}
                        className={cn(
                            "group p-2.5 sm:p-3 bg-white border-2 border-slate-100 rounded-2xl text-slate-500 hover:text-brand-600 hover:border-brand-200 hover:bg-brand-50 transition-all shadow-sm active:scale-95",
                            isSyncing && "animate-spin text-brand-600 border-brand-200"
                        )}
                        title="Sync with database"
                    >
                        <RefreshCw size={20} className="group-hover:rotate-180 transition-transform duration-700" />
                    </button>
                    <button
                        onClick={() => setShowAddFundsModal(true)}
                        className="group flex items-center gap-2.5 py-2.5 sm:py-3 px-4 sm:px-6 bg-[#138808] hover:bg-[#0f6b06] text-white rounded-2xl font-black text-[10px] sm:text-xs uppercase tracking-widest shadow-lg shadow-emerald-900/10 transition-all hover:-translate-y-1 active:scale-95"
                    >
                        <PlusCircle size={18} className="group-hover:rotate-90 transition-transform duration-500" />
                        Add Funds
                    </button>
                    <button
                        onClick={exportData}
                        className="flex items-center gap-2.5 py-2.5 sm:py-3 px-4 sm:px-6 bg-[#003366] hover:bg-[#002244] text-white rounded-2xl font-black text-[10px] sm:text-xs uppercase tracking-widest shadow-lg shadow-navy/10 transition-all hover:-translate-y-1 active:scale-95 border-2 border-white/10"
                    >
                        <Download size={18} />
                        Export Log
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar animate-fade-in-up [animation-delay:50ms]">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap",
                                activeTab === tab.id
                                    ? "bg-white text-brand-700 shadow-sm"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                            )}
                        >
                            <Icon size={16} className="sm:w-[18px] sm:h-[18px]" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Overview Tab */}
            {activeTab === 'overview' && (
                <div className="space-y-8 animate-fade-in-up">
                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-[#138808] p-6 rounded-[2rem] text-white relative overflow-hidden group hover:shadow-2xl hover:shadow-emerald-900/20 transition-all duration-500 border border-white/20">
                            <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
                            <div className="flex items-center justify-between mb-6">
                                <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
                                    <IndianRupee size={24} className="text-white" />
                                </div>
                                <button
                                    onClick={() => setShowAddFundsModal(true)}
                                    className="text-[10px] font-black bg-white text-[#138808] px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 shadow-lg"
                                >
                                    <PlusCircle size={14} /> ADD FUNDS
                                </button>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-emerald-100 uppercase tracking-[0.2em] opacity-80">Treasury Total</p>
                                <p className="text-4xl font-black tracking-tighter">₹{stats.totalFunds.toLocaleString()}</p>
                            </div>
                            {RAZORPAY_CONFIG.testMode && (
                                <span className="absolute bottom-4 right-6 text-[8px] bg-yellow-500 text-yellow-900 px-2 py-0.5 rounded-md font-black tracking-widest border border-white/20 shadow-xl">TEST SYSTEM</span>
                            )}
                        </div>

                        <div className="bg-[#FF9933] p-6 rounded-[2rem] text-white relative overflow-hidden group hover:shadow-2xl hover:shadow-orange-900/20 transition-all duration-500 border border-white/20">
                            <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
                            <div className="flex items-center justify-between mb-6">
                                <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
                                    <TrendingUp size={24} className="text-white" />
                                </div>
                                <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-[10px] font-black tracking-widest uppercase">
                                    {stats.pendingApproval} Pending
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-orange-50 uppercase tracking-[0.2em] opacity-80">Allocated Disbursement</p>
                                <p className="text-4xl font-black tracking-tighter">₹{stats.allocated.toLocaleString()}</p>
                            </div>
                        </div>

                        <div className="bg-[#003366] p-6 rounded-[2rem] text-white relative overflow-hidden group hover:shadow-2xl hover:shadow-navy/20 transition-all duration-500 border border-white/20">
                            <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
                            <div className="flex items-center justify-between mb-6">
                                <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
                                    <FileText size={24} className="text-white" />
                                </div>
                                <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-[10px] font-black tracking-widest uppercase">
                                    {stats.completionRate}% Efficiency
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-blue-100 uppercase tracking-[0.2em] opacity-80">Infrastructure Filings</p>
                                <p className="text-4xl font-black tracking-tighter">{stats.totalReports}</p>
                            </div>
                        </div>

                        <div className="bg-gradient-to-br from-[#001a33] to-[#002244] p-6 rounded-[2rem] text-white relative overflow-hidden group hover:shadow-2xl hover:shadow-slate-900/20 transition-all duration-500 border-2 border-accent-500/30">
                            <div className="absolute -right-8 -top-8 w-32 h-32 bg-accent-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
                            <div className="flex items-center justify-between mb-6">
                                <div className="w-12 h-12 bg-accent-600/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-accent-500/30">
                                    <Users size={24} className="text-accent-400" />
                                </div>
                                <div className="bg-accent-600/20 backdrop-blur-md px-3 py-1.5 rounded-xl border border-accent-500/20 text-[10px] font-black text-accent-400 tracking-widest uppercase">
                                    Commanded Squads
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-accent-100/60 uppercase tracking-[0.2em]">Active Duty Personal</p>
                                <p className="text-4xl font-black tracking-tighter">{stats.totalWorkers}</p>
                            </div>
                        </div>
                    </div>

                    {/* Quick Stats Row */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white p-4 rounded-xl border border-gray-100 flex items-center gap-4">
                            <div className="w-12 h-12 bg-yellow-100 text-yellow-600 rounded-xl flex items-center justify-center">
                                <Clock size={22} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
                                <p className="text-sm text-gray-500">Pending</p>
                            </div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 flex items-center gap-4">
                            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
                                <Briefcase size={22} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{stats.assigned}</p>
                                <p className="text-sm text-gray-500">In Progress</p>
                            </div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 flex items-center gap-4">
                            <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
                                <AlertTriangle size={22} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{stats.pendingApproval}</p>
                                <p className="text-sm text-gray-500">Awaiting Approval</p>
                            </div>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-gray-100 flex items-center gap-4">
                            <div className="w-12 h-12 bg-green-100 text-green-600 rounded-xl flex items-center justify-center">
                                <CheckCircle size={22} />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{stats.completed}</p>
                                <p className="text-sm text-gray-500">Completed</p>
                            </div>
                        </div>
                    </div>

                    {/* Extract Rating Report */}
                    <div className="flex justify-end">
                        <button
                            onClick={exportRatingReport}
                            className="flex items-center gap-2.5 py-2.5 px-5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-200/50 transition-all hover:-translate-y-0.5 active:scale-95"
                        >
                            <Star size={16} />
                            Extract Rating Report
                        </button>
                    </div>

                    {/* Payment Approvals & Activity */}
                    <div className="grid lg:grid-cols-2 gap-6">
                        {/* Payment Approvals */}
                        <div className="card">
                            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-orange-50 to-white flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center">
                                        <IndianRupee size={20} />
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-gray-900">Payment Approvals</h2>
                                        <p className="text-xs text-gray-500">Review and release funds</p>
                                    </div>
                                </div>
                                <span className="text-sm font-bold bg-orange-100 text-orange-700 px-3 py-1 rounded-full">
                                    {stats.pendingApproval} Pending
                                </span>
                            </div>
                            <div className="divide-y divide-gray-100 max-h-[400px] overflow-auto">
                                {reports.filter(r => r.paymentStatus === 'pending_approval').length === 0 ? (
                                    <div className="p-8 text-center text-gray-400">
                                        <CheckCircle className="mx-auto h-10 w-10 text-gray-200 mb-2" />
                                        <p>No pending approvals</p>
                                    </div>
                                ) : (
                                    reports.filter(r => r.paymentStatus === 'pending_approval').slice(0, 5).map(report => (
                                        <div key={report.id} className="p-4 hover:bg-gray-50 transition-colors">
                                            <div className="flex items-center gap-4">
                                                <div
                                                    className="w-16 h-12 bg-gray-900 rounded-lg overflow-hidden cursor-pointer relative group"
                                                    onClick={() => setSelectedVideo(report)}
                                                >
                                                    {report.repairEvidence?.videoUrl && (
                                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/60 transition-colors">
                                                            <Play size={16} className="text-white" />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-gray-900 text-sm">{report.location}</p>
                                                    <p className="text-xs text-gray-500 line-clamp-1">{report.repairEvidence?.description}</p>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => {
                                                            // Reject - reset to pending so another worker can pick it up
                                                            updateReportStatus(report.id, 'pending', undefined);
                                                        }}
                                                        className="py-1.5 px-3 text-xs bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors font-medium"
                                                    >
                                                        Reject
                                                    </button>
                                                    <button
                                                        onClick={() => approvePayment(report.id)}
                                                        className="btn-primary py-1.5 px-4 text-xs"
                                                    >
                                                        Approve ₹5K
                                                    </button>
                                                </div>
                                            </div>
                                            {/* Citizen Rating & Feedback */}
                                            {report.citizenRating ? (
                                                <div className="mt-3 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-xs font-semibold text-amber-800">Citizen Rating</span>
                                                        <div className="flex items-center gap-0.5">
                                                            {[1, 2, 3, 4, 5].map(s => (
                                                                <Star key={s} size={12} className={s <= report.citizenRating! ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />
                                                            ))}
                                                        </div>
                                                        <span className="text-xs font-bold text-amber-700">{report.citizenRating}/5</span>
                                                    </div>
                                                    {report.citizenComment && (
                                                        <p className="text-xs text-amber-700 italic">"{report.citizenComment}"</p>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="mt-3 p-2 bg-gray-50 border border-gray-100 rounded-lg">
                                                    <p className="text-[10px] text-gray-400 italic flex items-center gap-1">
                                                        <Star size={10} className="text-gray-300" />
                                                        Awaiting citizen feedback
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Issue Type Breakdown */}
                        <div className="card">
                            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-white flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center">
                                        <BarChart3 size={20} />
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-gray-900">Issue Breakdown</h2>
                                        <p className="text-xs text-gray-500">Reports by category</p>
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 space-y-3">
                                {issueBreakdown.map((issue) => (
                                    <div key={issue.id} className="flex items-center gap-3">
                                        <span className="text-2xl">{issue.icon}</span>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between mb-1">
                                                <p className="text-sm font-medium text-gray-900">{issue.label}</p>
                                                <span className="text-sm font-bold text-gray-600">{issue.count}</span>
                                            </div>
                                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-brand-500 rounded-full transition-all"
                                                    style={{ width: `${stats.totalReports > 0 ? (issue.count / stats.totalReports) * 100 : 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Reports Tab */}
            {activeTab === 'reports' && (
                <div className="space-y-4 animate-fade-in-up">
                    {/* Filters */}
                    <div className="bg-white p-4 rounded-xl border border-gray-100 flex flex-wrap items-center gap-4">
                        <div className="flex-1 min-w-[200px]">
                            <div className="relative">
                                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search by location..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            {['all', 'pending', 'assigned', 'completed'].map((filter) => (
                                <button
                                    key={filter}
                                    onClick={() => setReportFilter(filter as ReportFilter)}
                                    className={cn(
                                        "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                        reportFilter === filter
                                            ? "bg-brand-600 text-white"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                    )}
                                >
                                    {filter.charAt(0).toUpperCase() + filter.slice(1)}
                                </button>
                            ))}
                            <button
                                onClick={syncDatabase}
                                disabled={isSyncing}
                                className={cn(
                                    "px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
                                    isSyncing
                                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                        : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                                )}
                                title="Sync reports from Firebase"
                            >
                                <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} />
                                {isSyncing ? 'Syncing...' : 'Sync'}
                            </button>
                        </div>
                        <select
                            value={issueTypeFilter}
                            onChange={(e) => setIssueTypeFilter(e.target.value)}
                            className="px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-500"
                        >
                            <option value="all">All Issue Types</option>
                            {ISSUE_TYPES.map(type => (
                                <option key={type.id} value={type.id}>{type.icon} {type.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Bulk Action Bar */}
                    {selectedReportIds.length > 0 && (
                        <div className="p-4 bg-brand-50 border border-brand-100 rounded-xl flex items-center justify-between animate-fade-in shadow-sm">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold shadow-lg shadow-brand-200">
                                    {selectedReportIds.length}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-brand-900">Selection Active</p>
                                    <p className="text-[10px] text-brand-600 uppercase tracking-widest font-black">Registry Units Selected</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        if (confirm(`Authorize AUTO-ASSIGN for ${selectedReportIds.length} units?`)) {
                                            selectedReportIds.forEach(id => {
                                                const report = reports.find(r => r.id === id);
                                                if (report) {
                                                    const nearby = getNearbyWorkers(report.coordinates);
                                                    if (nearby.length > 0) updateReportStatus(id, 'assigned', nearby[0].id);
                                                }
                                            });
                                            setSelectedReportIds([]);
                                        }
                                    }}
                                    className="px-4 py-2 bg-brand-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-700 transition-all shadow-md"
                                >
                                    Auto-Assign Squads
                                </button>
                                <button
                                    onClick={() => setSelectedReportIds([])}
                                    className="px-4 py-2 bg-white border-2 border-brand-100 text-brand-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-50 transition-all"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-[2rem] border-2 border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden group">
                        <div className="overflow-x-auto no-scrollbar">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-slate-50/50 border-b-2 border-slate-100">
                                        <th className="px-6 py-5 text-left">
                                            <input
                                                type="checkbox"
                                                className="w-4 h-4 rounded border-2 border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedReportIds(filteredReports.map(r => r.id));
                                                    else setSelectedReportIds([]);
                                                }}
                                                checked={selectedReportIds.length === filteredReports.length && filteredReports.length > 0}
                                            />
                                        </th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Infrastructure Unit</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hidden md:table-cell">Observer</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Coordinates</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hidden lg:table-cell">Classification</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Mission Status</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hidden sm:table-cell">Squad Assignee</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hidden lg:table-cell">Settlement</th>
                                        <th className="px-6 py-5 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredReports.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="px-6 py-20 text-center">
                                                <div className="max-w-xs mx-auto">
                                                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-white">
                                                        <Search size={32} className="text-slate-200" />
                                                    </div>
                                                    <p className="text-sm font-black text-slate-900 mb-1">No matches in registry</p>
                                                    <p className="text-xs text-slate-400 font-medium leading-relaxed">Adjust your filters or command parameters to locate infrastructure reports.</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredReports.slice(0, 20).map((report) => {
                                            const issueType = ISSUE_TYPES.find(t => t.id === report.issueType);
                                            const isSelected = selectedReportIds.includes(report.id);

                                            return (
                                                <tr
                                                    key={report.id}
                                                    className={cn(
                                                        "group hover:bg-slate-50/80 transition-all duration-300",
                                                        isSelected && "bg-brand-50/50"
                                                    )}
                                                >
                                                    <td className="px-6 py-5">
                                                        <input
                                                            type="checkbox"
                                                            className="w-4 h-4 rounded border-2 border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                                                            checked={isSelected}
                                                            onChange={() => toggleReportSelection(report.id)}
                                                        />
                                                    </td>
                                                    <td className="px-6 py-5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center border-2 border-white shadow-sm overflow-hidden group-hover:scale-110 transition-transform">
                                                                <MapPin size={18} className="text-slate-400" />
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span className="text-xs font-black text-slate-900 tracking-tight">#{report.id.slice(0, 6).toUpperCase()}</span>
                                                                <span className="text-[10px] font-bold text-slate-400 leading-none mt-0.5">REGISTERED UNIT</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 hidden md:table-cell">
                                                        {(() => {
                                                            const citizen = users.find(u => u.id === report.reportedBy);
                                                            if (citizen) {
                                                                const isGenericName = citizen.name.startsWith('User-');
                                                                return (
                                                                    <div className="flex flex-col">
                                                                        <span className="text-sm font-semibold text-gray-900">
                                                                            {isGenericName && citizen.phone ? citizen.phone : citizen.name}
                                                                        </span>
                                                                        <span className="text-xs text-gray-500">
                                                                            {isGenericName
                                                                                ? (citizen.email || 'Citizen User')
                                                                                : (citizen.phone || citizen.email || 'No contact')}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            }
                                                            return <span className="text-xs text-gray-400">Unknown Reporter</span>;
                                                        })()}
                                                    </td>
                                                    <td className="px-5 py-4 text-sm font-medium text-gray-900 truncate max-w-[180px]">
                                                        {report.location}
                                                    </td>
                                                    <td className="px-5 py-4 hidden lg:table-cell">
                                                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap", issueType?.color)}>
                                                            <span className="text-sm">{issueType?.icon}</span>
                                                            {issueType?.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <span className={cn(
                                                            "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm",
                                                            report.status === 'pending' && "bg-yellow-100 text-yellow-700 border border-yellow-200",
                                                            report.status === 'assigned' && "bg-blue-100 text-blue-700 border border-blue-200",
                                                            report.status === 'completed' && "bg-green-100 text-green-700 border border-green-200"
                                                        )}>
                                                            {report.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 hidden sm:table-cell">
                                                        {report.status === 'pending' ? (
                                                            manualSelectReportId === report.id ? (
                                                                <div className="flex flex-col gap-2 p-1 animate-fade-in bg-gray-50 rounded-lg border border-gray-100">
                                                                    <div className="flex items-center gap-2">
                                                                        <select
                                                                            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:ring-2 focus:ring-brand-500 outline-none cursor-pointer flex-1"
                                                                            value=""
                                                                            onChange={(e) => {
                                                                                if (e.target.value) {
                                                                                    updateReportStatus(report.id, 'assigned', e.target.value);
                                                                                    setManualSelectReportId(null);
                                                                                }
                                                                            }}
                                                                        >
                                                                            <option value="">Choose Worker</option>
                                                                            {getNearbyWorkers(report.coordinates, Infinity).map(worker => (
                                                                                <option key={worker.id} value={worker.id}>
                                                                                    {worker.name} {worker.distance !== Infinity ? `(${worker.distance.toFixed(1)} km)` : '(Loc. Unknown)'}{worker.workerType ? ` - ${worker.workerType === 'plumber' ? '🔧 Plumber' : '⚡ Electrician'}` : ''}
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                        <button
                                                                            onClick={() => setManualSelectReportId(null)}
                                                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                                                            title="Cancel Selection"
                                                                        >
                                                                            <X size={14} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-[10px] text-gray-400 font-bold px-2 py-0.5 bg-gray-50 rounded italic border border-gray-100">
                                                                        BULK AUTO
                                                                    </span>
                                                                    <button
                                                                        onClick={() => setManualSelectReportId(report.id)}
                                                                        className="p-2 text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-all active:scale-90"
                                                                        title="Manual Select Worker"
                                                                    >
                                                                        <MousePointer2 size={16} />
                                                                    </button>
                                                                </div>
                                                            )
                                                        ) : report.assignedTo ? (
                                                            (() => {
                                                                const worker = users.find(u => u.id === report.assignedTo);
                                                                if (worker) {
                                                                    const isGenericName = worker.name.startsWith('User-');
                                                                    return (
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xs">
                                                                                {(isGenericName && worker.phone ? worker.phone.slice(-1) : worker.name.charAt(0)).toUpperCase()}
                                                                            </div>
                                                                            <div className="flex flex-col">
                                                                                <span className="text-xs font-bold text-gray-900">
                                                                                    {isGenericName && worker.phone ? worker.phone : worker.name}
                                                                                </span>
                                                                                <span className="text-[10px] text-gray-500">
                                                                                    {isGenericName ? (worker.email || 'Personnel') : (worker.phone || worker.email)}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }
                                                                return <span className="text-xs text-gray-400">Unassigned</span>;
                                                            })()
                                                        ) : (
                                                            <span className="text-xs text-gray-400 italic">Not assigned</span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-4 hidden lg:table-cell">
                                                        <span className={cn(
                                                            "px-2.5 py-1 rounded-full text-[11px] font-bold border",
                                                            report.paymentStatus === 'unpaid' && "bg-gray-50 text-gray-500 border-gray-200",
                                                            report.paymentStatus === 'pending_approval' && "bg-orange-50 text-orange-700 border-orange-200",
                                                            report.paymentStatus === 'paid' && "bg-green-50 text-green-700 border-green-200"
                                                        )}>
                                                            {report.paymentStatus === 'pending_approval' ? 'Pending' : report.paymentStatus === 'paid' ? '₹5,000 Paid' : 'Unpaid'}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-sm text-gray-500 font-medium hidden xl:table-cell">
                                                        {new Date(report.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                    </td>
                                                    <td className="px-5 py-4 text-right">
                                                        <div className="flex items-center justify-end gap-1.5 text-gray-400">
                                                            {report.repairEvidence?.videoUrl && (
                                                                <button
                                                                    onClick={() => setSelectedVideo(report)}
                                                                    className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                                                                    title="View Repair Evidence"
                                                                >
                                                                    <Video size={18} />
                                                                </button>
                                                            )}
                                                            {report.paymentStatus === 'pending_approval' && (
                                                                <button
                                                                    onClick={() => approvePayment(report.id)}
                                                                    className="p-2 hover:bg-green-50 hover:text-green-600 rounded-lg transition-all"
                                                                    title="Approve Settlement"
                                                                >
                                                                    <CheckCircle size={18} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {filteredReports.length > 20 && (
                            <div className="p-4 bg-gray-50/50 border-t border-gray-100 text-center text-xs font-semibold text-gray-400 uppercase tracking-widest">
                                Showing top 20 of {filteredReports.length} reports
                            </div>
                        )}
                    </div>
                </div>
            )
            }

            {/* Workers Tab */}
            {
                activeTab === 'workers' && (
                    <div className="space-y-4 animate-fade-in-up">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-gray-500">{workers.length} registered workers</p>
                            <button
                                onClick={() => {
                                    setShowCreateWorkerModal(true);
                                    setNewWorkerName('');
                                    setNewWorkerEmail('');
                                    setNewWorkerPhone('');
                                    setCreateWorkerError('');
                                    setCreateWorkerSuccess('');
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 transition-colors"
                            >
                                <UserPlus size={18} />
                                Create Worker
                            </button>
                        </div>

                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {workerStats.map((worker, idx) => (
                                <div key={worker.id} className="bg-white p-5 rounded-xl border border-gray-100 hover:shadow-lg transition-shadow">
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="flex items-center gap-3">
                                            {(() => {
                                                const isGenericName = worker.name.startsWith('User-');
                                                return (
                                                    <>
                                                        <div className="w-12 h-12 bg-gradient-to-br from-brand-500 to-brand-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm">
                                                            {(isGenericName && worker.phone ? worker.phone.slice(-1) : worker.name.charAt(0)).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">
                                                                {isGenericName && worker.phone ? worker.phone : worker.name}
                                                            </p>
                                                            <p className="text-xs text-gray-500">{isGenericName ? (worker.email || 'Personnel') : (worker.email || worker.phone)}</p>
                                                        </div>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                        {worker.workerType && (
                                            <div className="flex flex-wrap gap-1">
                                                <span className={cn(
                                                    "inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full",
                                                    worker.workerType === 'plumber' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'
                                                )}>
                                                    {worker.workerType === 'plumber' ? '🔧' : '⚡'} {worker.workerType.charAt(0).toUpperCase() + worker.workerType.slice(1)}
                                                </span>
                                                {worker.workerSubCategory && (
                                                    <span className="inline-flex items-center text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100">
                                                        {worker.workerSubCategory}
                                                    </span>
                                                )}
                                                {worker.workerExperience && (
                                                    <span className="inline-flex items-center text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
                                                        📅 {worker.workerExperience}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        {idx < 3 && (
                                            <div className={cn(
                                                "w-8 h-8 rounded-full flex items-center justify-center",
                                                idx === 0 ? "bg-yellow-100 text-yellow-600" :
                                                    idx === 1 ? "bg-gray-100 text-gray-600" :
                                                        "bg-orange-100 text-orange-600"
                                            )}>
                                                <Award size={16} />
                                            </div>
                                        )}
                                    </div>

                                    {/* Worker Rating & Recent Comments */}
                                    {(worker.rating || worker.recentComments?.length) && (
                                        <div className="mb-3 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                                            {worker.rating && (
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Star size={14} className="fill-amber-400 text-amber-400" />
                                                    <span className="text-sm font-black text-amber-700">{worker.rating}/5</span>
                                                    <span className="text-[10px] text-amber-500 font-medium">avg rating</span>
                                                </div>
                                            )}
                                            {worker.recentComments?.slice(0, 2).map((c, i) => (
                                                <div key={i} className="flex items-start gap-1.5 mt-1.5 p-1.5 bg-white/60 rounded-md">
                                                    <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
                                                        <Star size={10} className="fill-amber-400 text-amber-400" />
                                                        <span className="text-[10px] font-bold text-amber-600">{c.rating || '?'}</span>
                                                    </div>
                                                    <p className="text-[10px] text-amber-700 italic leading-tight">
                                                        "{c.text}" — <span className="font-semibold not-italic">{c.citizenName}</span>
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                        <div className="text-center p-2 bg-gray-50 rounded-lg">
                                            <p className="text-lg font-bold text-gray-900">{worker.totalJobs}</p>
                                            <p className="text-[10px] text-gray-500">Total Jobs</p>
                                        </div>
                                        <div className="text-center p-2 bg-green-50 rounded-lg">
                                            <p className="text-lg font-bold text-green-600">{worker.completed}</p>
                                            <p className="text-[10px] text-gray-500">Completed</p>
                                        </div>
                                        <div className="text-center p-2 bg-orange-50 rounded-lg">
                                            <p className="text-lg font-bold text-orange-600">{worker.active}</p>
                                            <p className="text-[10px] text-gray-500">Active</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                                        <div>
                                            <p className="text-xs text-gray-500">Total Earned</p>
                                            <p className="text-lg font-bold text-green-600">₹{worker.earnings.toLocaleString()}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs text-gray-500">Success Rate</p>
                                            <p className="text-lg font-bold text-brand-600">{worker.completionRate}%</p>
                                        </div>
                                    </div>

                                    {/* Admin Management Options */}
                                    <div className="flex items-center gap-2 pt-3 mt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => {
                                                if (confirm(`Are you sure you want to DELETE ${worker.name}? They will not be able to login anymore.`)) {
                                                    deleteUserById(worker.id);
                                                }
                                            }}
                                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                                        >
                                            <Trash2 size={14} />
                                            Delete
                                        </button>
                                        <button
                                            onClick={() => {
                                                setEditingWorkerLocation({
                                                    id: worker.id,
                                                    name: worker.name,
                                                    lat: worker.coordinates?.[0]?.toString() || '17.3850',
                                                    lng: worker.coordinates?.[1]?.toString() || '78.4867'
                                                });
                                            }}
                                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-brand-600 bg-brand-50 hover:bg-brand-100 rounded-lg transition-colors"
                                        >
                                            <MapPin size={14} />
                                            Set Location
                                        </button>
                                    </div>
                                </div>
                            ))}

                            {workers.length === 0 && (
                                <div className="col-span-full text-center py-12 text-gray-400">
                                    <Users size={48} className="mx-auto mb-3 opacity-50" />
                                    <p>No workers registered yet</p>
                                </div>
                            )}
                        </div>

                        {/* Active Sessions Panel */}
                        <div className="mt-8 bg-white rounded-xl border border-gray-100 p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                    Active Login Sessions
                                </h3>
                                <span className="text-xs text-gray-500">
                                    {activeSessions.length} active session{activeSessions.length !== 1 ? 's' : ''} • Auto-refreshes every 15s
                                </span>
                            </div>

                            {activeSessions.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b border-gray-100">
                                                <th className="pb-3 pr-4">User</th>
                                                <th className="pb-3 pr-4">Role</th>
                                                <th className="pb-3 pr-4 hidden md:table-cell">Device</th>
                                                <th className="pb-3 pr-4 hidden lg:table-cell">Login Time</th>
                                                <th className="pb-3 pr-4 hidden sm:table-cell">Last Active</th>
                                                <th className="pb-3">Devices</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {activeSessions.map((session) => {
                                                const deviceCount = activeSessions.filter(s => s.userEmail === session.userEmail).length;
                                                return (
                                                    <tr key={session.id} className="border-b border-gray-50 hover:bg-gray-50">
                                                        <td className="py-3 pr-4">
                                                            <div className="flex items-center gap-2">
                                                                <div className={cn(
                                                                    "w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs",
                                                                    session.userRole === 'worker' ? 'bg-orange-500' :
                                                                        session.userRole === 'admin' ? 'bg-purple-600' : 'bg-brand-500'
                                                                )}>
                                                                    {session.userEmail.charAt(0).toUpperCase()}
                                                                </div>
                                                                <span className="font-medium text-gray-900">{session.userEmail}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3 pr-4">
                                                            <span className={cn(
                                                                "px-2 py-1 rounded-full text-xs font-medium",
                                                                session.userRole === 'worker' ? 'bg-orange-100 text-orange-700' :
                                                                    session.userRole === 'admin' ? 'bg-purple-100 text-purple-700' :
                                                                        'bg-green-100 text-green-700'
                                                            )}>
                                                                {session.userRole}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 pr-4 text-gray-600 hidden md:table-cell">{session.deviceInfo}</td>
                                                        <td className="py-3 pr-4 text-gray-500 text-xs hidden lg:table-cell">
                                                            {new Date(session.loginTime).toLocaleString()}
                                                        </td>
                                                        <td className="py-3 pr-4 text-gray-500 text-xs hidden sm:table-cell">
                                                            {new Date(session.lastActive).toLocaleString()}
                                                        </td>
                                                        <td className="py-3">
                                                            <span className={cn(
                                                                "px-2 py-1 rounded-full text-xs font-bold",
                                                                deviceCount > 1 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                                                            )}>
                                                                {deviceCount} {deviceCount > 1 ? '⚠️' : '✅'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-400">
                                    <Users size={36} className="mx-auto mb-2 opacity-50" />
                                    <p>No active sessions right now</p>
                                    <p className="text-xs mt-1">Sessions appear when users log in</p>
                                </div>
                            )}
                        </div>
                    </div>
                )
            }

            {/* Citizens Tab */}
            {
                activeTab === 'citizens' && (
                    <div className="space-y-4 animate-fade-in-up">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-gray-500">{citizens.length} registered citizens</p>
                        </div>

                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {citizenStats.map((citizen) => (
                                <div key={citizen.id} className="bg-white p-5 rounded-xl border border-gray-100 hover:shadow-lg transition-shadow">
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="flex items-center gap-3">
                                            {(() => {
                                                const isGenericName = citizen.name.startsWith('User-');
                                                return (
                                                    <>
                                                        <div className="w-12 h-12 bg-gradient-to-br from-brand-500 to-brand-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm">
                                                            {(isGenericName && citizen.phone ? citizen.phone.slice(-1) : citizen.name.charAt(0)).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">
                                                                {isGenericName && citizen.phone ? citizen.phone : citizen.name}
                                                            </p>
                                                            <p className="text-xs text-gray-500">
                                                                {isGenericName ? (citizen.email || 'Citizen User') : (citizen.phone || citizen.email)}
                                                            </p>
                                                        </div>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                        <div className="text-center p-2 bg-gray-50 rounded-lg">
                                            <p className="text-lg font-bold text-gray-900">{citizen.totalReports}</p>
                                            <p className="text-[10px] text-gray-500">Total Reports</p>
                                        </div>
                                        <div className="text-center p-2 bg-yellow-50 rounded-lg">
                                            <p className="text-lg font-bold text-yellow-600">{citizen.pending}</p>
                                            <p className="text-[10px] text-gray-500">Pending</p>
                                        </div>
                                        <div className="text-center p-2 bg-green-50 rounded-lg">
                                            <p className="text-lg font-bold text-green-600">{citizen.completed}</p>
                                            <p className="text-[10px] text-gray-500">Completed</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                                        <div>
                                            <p className="text-xs text-gray-500">Citizen Level</p>
                                            <p className="text-lg font-bold text-brand-600">Active Contributor</p>
                                        </div>
                                    </div>

                                    {/* Admin Management Options */}
                                    <div className="flex items-center gap-2 pt-3 mt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => {
                                                if (confirm(`Are you sure you want to DELETE ${citizen.name}?`)) {
                                                    deleteUserById(citizen.id);
                                                }
                                            }}
                                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                                        >
                                            <Trash2 size={14} />
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}

                            {citizens.length === 0 && (
                                <div className="col-span-full text-center py-12 text-gray-400">
                                    <Users size={48} className="mx-auto mb-3 opacity-50" />
                                    <p>No citizens registered yet</p>
                                </div>
                            )}
                        </div>

                        {/* Active Sessions Panel */}
                        <div className="mt-8 bg-white rounded-xl border border-gray-100 p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                    Citizen Active Sessions
                                </h3>
                                <span className="text-xs text-gray-500">
                                    {activeSessions.filter(s => s.userRole === 'citizen').length} active session{activeSessions.filter(s => s.userRole === 'citizen').length !== 1 ? 's' : ''}
                                </span>
                            </div>

                            {activeSessions.filter(s => s.userRole === 'citizen').length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b border-gray-100">
                                                <th className="pb-3 pr-4">User</th>
                                                <th className="pb-3 pr-4">Device</th>
                                                <th className="pb-3 pr-4">Login Time</th>
                                                <th className="pb-3 pr-4">Last Active</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {activeSessions.filter(s => s.userRole === 'citizen').map((session) => (
                                                <tr key={session.id} className="border-b border-gray-50 hover:bg-gray-50">
                                                    <td className="py-3 pr-4">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-white font-bold text-xs">
                                                                {session.userEmail.charAt(0).toUpperCase()}
                                                            </div>
                                                            <span className="font-medium text-gray-900">{session.userEmail}</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 pr-4 text-gray-600">{session.deviceInfo}</td>
                                                    <td className="py-3 pr-4 text-gray-500 text-xs">
                                                        {new Date(session.loginTime).toLocaleString()}
                                                    </td>
                                                    <td className="py-3 pr-4 text-gray-500 text-xs">
                                                        {new Date(session.lastActive).toLocaleString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-400">
                                    <Users size={36} className="mx-auto mb-2 opacity-50" />
                                    <p>No active citizen sessions</p>
                                </div>
                            )}
                        </div>
                    </div>
                )
            }

            {/* Analytics Tab */}
            {
                activeTab === 'analytics' && (
                    <div className="space-y-8 animate-fade-in-up">
                        {/* Key Metrics */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            <div className="bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-xl shadow-slate-200/50 group hover:border-emerald-200 transition-all duration-500">
                                <div className="flex items-center justify-between mb-4">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Liquid Capital</p>
                                    <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center border border-emerald-100 group-hover:scale-110 transition-transform">
                                        <ArrowUpRight size={18} />
                                    </div>
                                </div>
                                <p className="text-3xl font-black text-[#001a33] tracking-tighter mb-1">₹{stats.totalPaid.toLocaleString()}</p>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">+₹{stats.pendingApproval * 5000} PENDING</p>
                                </div>
                            </div>

                            <div className="bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-xl shadow-slate-200/50 group hover:border-blue-200 transition-all duration-500">
                                <div className="flex items-center justify-between mb-4">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">System Efficiency</p>
                                    <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center border border-blue-100 group-hover:scale-110 transition-transform">
                                        <Target size={18} />
                                    </div>
                                </div>
                                <p className="text-3xl font-black text-[#001a33] tracking-tighter mb-1">{stats.completionRate}%</p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stats.completed} UNIT RESOLUTIONS</p>
                            </div>

                            <div className="bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-xl shadow-slate-200/50 group hover:border-purple-200 transition-all duration-500">
                                <div className="flex items-center justify-between mb-4">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Operational Density</p>
                                    <div className="w-8 h-8 bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center border border-purple-100 group-hover:scale-110 transition-transform">
                                        <Users size={18} />
                                    </div>
                                </div>
                                <p className="text-3xl font-black text-[#001a33] tracking-tighter mb-1">
                                    {workers.length > 0 ? (stats.totalReports / workers.length).toFixed(1) : '0.0'}
                                </p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">JOBS PER SQUAD</p>
                            </div>

                            <div className="bg-[#001a33] p-6 rounded-[2rem] border-2 border-white/10 shadow-2xl shadow-navy/20 group hover:border-orange-500/50 transition-all duration-500 relative overflow-hidden">
                                <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent pointer-events-none"></div>
                                <div className="flex items-center justify-between mb-4">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Fund Utilization</p>
                                    <div className="w-8 h-8 bg-orange-500/20 text-orange-500 rounded-lg flex items-center justify-center border border-orange-500/30 group-hover:scale-110 transition-transform">
                                        <TrendingUp size={18} />
                                    </div>
                                </div>
                                <p className="text-3xl font-black text-white tracking-tighter mb-1">
                                    {funds.total > 0 ? Math.round((funds.allocated / funds.total) * 100) : 0}%
                                </p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">BUDGET ALLOCATION</p>
                            </div>
                        </div>

                        {/* Charts Section */}
                        <div className="grid lg:grid-cols-2 gap-8">
                            {/* Issue Distribution */}
                            <div className="bg-white p-8 rounded-[2.5rem] border-2 border-slate-100 shadow-2xl shadow-slate-200/30">
                                <div className="flex items-center justify-between mb-8">
                                    <div>
                                        <h3 className="text-xl font-black text-[#001a33] tracking-tight">Intelligence Breakdown</h3>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Statistical classification of reports</p>
                                    </div>
                                    <BarChart3 className="text-slate-200" size={24} />
                                </div>
                                <div className="space-y-6">
                                    {issueBreakdown.map((issue) => {
                                        const percentage = stats.totalReports > 0 ? Math.round((issue.count / stats.totalReports) * 100) : 0;
                                        return (
                                            <div key={issue.id} className="group">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-xl group-hover:scale-125 transition-transform duration-500">{issue.icon}</span>
                                                        <span className="text-xs font-black text-[#003366] uppercase tracking-wider">{issue.label}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-black text-slate-400 tracking-widest">{percentage}%</span>
                                                        <span className="text-xs font-black text-brand-600">{issue.count}</span>
                                                    </div>
                                                </div>
                                                <div className="h-4 bg-slate-50 rounded-full overflow-hidden border-2 border-white shadow-inner p-1">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-[#003366] to-brand-500 rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(0,51,102,0.3)]"
                                                        style={{ width: `${percentage}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Status Overview */}
                            <div className="bg-[#001a33] p-8 rounded-[2.5rem] border-2 border-white/5 shadow-2xl shadow-navy/40 text-white relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/10 rounded-full blur-3xl -mr-32 -mt-32"></div>
                                <div className="flex items-center justify-between mb-8 relative z-10">
                                    <div>
                                        <h3 className="text-xl font-black tracking-tight">Fleet Status Registry</h3>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Real-time operational overview</p>
                                    </div>
                                    <Activity className="text-brand-500/50" size={24} />
                                </div>

                                <div className="flex flex-col sm:flex-row items-center justify-center gap-10 py-4 relative z-10">
                                    <div className="w-48 h-48 rounded-full border-[12px] border-white/5 flex items-center justify-center relative group">
                                        <div className="absolute inset-x-0 inset-y-0 rounded-full border-4 border-dashed border-brand-500/20 animate-spin-slow"></div>
                                        <div className="text-center">
                                            <p className="text-5xl font-black tracking-tight">{stats.totalReports}</p>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">LOGGED UNITS</p>
                                        </div>
                                    </div>
                                    <div className="space-y-4 w-full sm:w-auto">
                                        {[
                                            { label: 'Pending Dispatch', count: stats.pending, color: 'bg-yellow-400', shadow: 'shadow-yellow-400/50' },
                                            { label: 'In Operation', count: stats.assigned, color: 'bg-blue-500', shadow: 'shadow-blue-500/50' },
                                            { label: 'Awaiting Audit', count: stats.pendingApproval, color: 'bg-orange-500', shadow: 'shadow-orange-500/50' },
                                            { label: 'Mission Success', count: stats.completed, color: 'bg-emerald-500', shadow: 'shadow-emerald-500/50' }
                                        ].map((item, idx) => (
                                            <div key={idx} className="flex items-center justify-between sm:justify-start gap-4 p-3 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className={cn("w-3 h-3 rounded-full shadow-lg", item.color, item.shadow)}></div>
                                                    <span className="text-[10px] font-black text-slate-100 uppercase tracking-widest">{item.label}</span>
                                                </div>
                                                <span className="text-sm font-black text-white ml-auto">{item.count}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Top Workers Leaderboard */}
                        <div className="bg-white rounded-[2.5rem] border-2 border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
                            <div className="p-8 border-b-2 border-slate-50 flex items-center justify-between bg-slate-50/50">
                                <div>
                                    <h3 className="text-xl font-black text-[#001a33] tracking-tight">Superior Squad Command</h3>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Top performing field operatives</p>
                                </div>
                                <Award className="text-orange-500" size={28} />
                            </div>
                            <div className="overflow-x-auto no-scrollbar">
                                <table className="w-full">
                                    <thead>
                                        <tr className="text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] border-b-2 border-slate-50">
                                            <th className="py-5 px-8">Operational Rank</th>
                                            <th className="py-5 px-8">Squad Unit</th>
                                            <th className="py-5 px-8 text-center">Assigned</th>
                                            <th className="py-5 px-8 text-center">Successes</th>
                                            <th className="py-5 px-8 text-center">Efficiency Rate</th>
                                            <th className="py-5 px-8 text-right">Settlements</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {workerStats.slice(0, 5).map((worker, idx) => (
                                            <tr key={worker.id} className="group hover:bg-slate-50/80 transition-all duration-300">
                                                <td className="py-6 px-8">
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm border-2 shadow-sm group-hover:scale-110 transition-transform",
                                                        idx === 0 ? "bg-yellow-50 text-yellow-700 border-yellow-200" :
                                                            idx === 1 ? "bg-slate-50 text-slate-700 border-slate-200" :
                                                                idx === 2 ? "bg-orange-50 text-orange-700 border-orange-200" :
                                                                    "bg-white text-slate-400 border-slate-100"
                                                    )}>
                                                        #{idx + 1}
                                                    </div>
                                                </td>
                                                <td className="py-6 px-8">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-12 h-12 bg-white rounded-2xl border-2 border-slate-100 shadow-sm flex items-center justify-center font-black text-brand-600 text-lg group-hover:bg-brand-600 group-hover:text-white transition-all duration-500">
                                                            {worker.name.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <p className="font-black text-[#003366] text-sm tracking-tight">{worker.name.toUpperCase()}</p>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">UNIT-ID: {worker.id.slice(0, 4)}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-6 px-8 text-center font-black text-[#003366] italic">{worker.totalJobs}</td>
                                                <td className="py-6 px-8 text-center font-black text-emerald-600 italic">{worker.completed}</td>
                                                <td className="py-6 px-8 text-center">
                                                    <span className={cn(
                                                        "px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border-2 shadow-sm",
                                                        worker.completionRate >= 80 ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                                                            worker.completionRate >= 50 ? "bg-yellow-50 text-yellow-700 border-yellow-100" :
                                                                "bg-red-50 text-red-700 border-red-100"
                                                    )}>
                                                        {worker.completionRate}%
                                                    </span>
                                                </td>
                                                <td className="py-6 px-8 text-right font-black text-emerald-600 text-lg tracking-tighter">₹{worker.earnings.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Add Funds Modal */}
            {
                showAddFundsModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-fade-in-up">
                            <div className="bg-gradient-to-r from-green-600 to-green-700 p-6 text-white">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                                            <Wallet size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold">Add Funds</h3>
                                            <p className="text-green-100 text-sm">Add money to SRMS fund</p>
                                        </div>
                                    </div>
                                    <button onClick={() => setShowAddFundsModal(false)} className="text-white/80 hover:text-white">
                                        <X size={24} />
                                    </button>
                                </div>
                                {RAZORPAY_CONFIG.testMode && (
                                    <div className="mt-4 bg-yellow-500/20 border border-yellow-400/30 rounded-lg p-3">
                                        <p className="text-yellow-100 text-sm">🧪 <strong>Test Mode:</strong> No real payment will be processed</p>
                                    </div>
                                )}
                            </div>

                            <div className="p-6">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Amount (₹)</label>
                                <div className="relative mb-4">
                                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                                    <input
                                        type="number"
                                        value={fundAmount}
                                        onChange={(e) => setFundAmount(Number(e.target.value))}
                                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl text-xl font-bold focus:border-green-500 focus:ring-2 focus:ring-green-500/20 outline-none"
                                        min={1000}
                                        step={1000}
                                    />
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
                                    {[10000, 25000, 50000, 100000].map(amt => (
                                        <button
                                            key={amt}
                                            onClick={() => setFundAmount(amt)}
                                            className={cn(
                                                "py-2.5 px-2 rounded-lg text-[10px] sm:text-sm font-medium border-2 transition-all",
                                                fundAmount === amt
                                                    ? "bg-green-100 border-green-500 text-green-700"
                                                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                                            )}
                                        >
                                            ₹{(amt / 1000)}K
                                        </button>
                                    ))}
                                </div>

                                <button
                                    onClick={async () => {
                                        setIsProcessingPayment(true);
                                        try {
                                            const order = await createPaymentOrder(fundAmount);
                                            openPaymentPopup(
                                                order,
                                                (paymentId) => {
                                                    // Payment successful
                                                    addFunds(fundAmount);
                                                    setShowAddFundsModal(false);
                                                    setIsProcessingPayment(false);
                                                    alert(`✅ Payment Successful!\n\nAmount: ₹${fundAmount.toLocaleString()}\nPayment ID: ${paymentId}\n\nFunds added to SRMS account.`);
                                                },
                                                (error) => {
                                                    setIsProcessingPayment(false);
                                                    alert(`❌ Payment Failed: ${error}`);
                                                }
                                            );
                                        } catch (err) {
                                            setIsProcessingPayment(false);
                                            alert(`Error: ${err}`);
                                        }
                                    }}
                                    disabled={isProcessingPayment || fundAmount < 1000}
                                    className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-4 rounded-xl font-semibold hover:from-green-700 hover:to-green-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
                                >
                                    {isProcessingPayment ? (
                                        <span className="animate-pulse">Processing...</span>
                                    ) : (
                                        <>
                                            <CreditCard size={20} />
                                            Pay ₹{fundAmount.toLocaleString()}
                                        </>
                                    )}
                                </button>

                                <p className="text-center text-xs text-gray-400 mt-4">
                                    Secured by Razorpay • 256-bit encryption
                                </p>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Create Worker Modal */}
            {
                showCreateWorkerModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in p-4 overflow-y-auto">
                        <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl animate-scale-in my-auto relative">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                                        <UserPlus size={24} className="text-orange-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900">Create Worker</h3>
                                        <p className="text-sm text-gray-500">Add a new worker account</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowCreateWorkerModal(false)}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            {createWorkerError && (
                                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                                    {createWorkerError}
                                </div>
                            )}

                            {createWorkerSuccess && (
                                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
                                    {createWorkerSuccess}
                                </div>
                            )}

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Worker Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={newWorkerName}
                                        onChange={(e) => {
                                            const name = e.target.value;
                                            setNewWorkerName(name);
                                            // Auto-generate email from name (lowercase, no spaces)
                                            const emailName = name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '');
                                            setNewWorkerEmail(emailName ? `${emailName}@srms.in` : '');
                                        }}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                                        placeholder="Enter worker name (e.g., Amaan)"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Worker Email (Auto-generated)
                                    </label>
                                    <input
                                        type="email"
                                        value={newWorkerEmail}
                                        readOnly
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
                                        placeholder="name@srms.in"
                                    />
                                    <p className="text-xs text-gray-500 mt-1">Email is generated from worker name</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Phone Number *
                                    </label>
                                    <input
                                        type="tel"
                                        value={newWorkerPhone}
                                        onChange={(e) => setNewWorkerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                                        placeholder="10-digit phone number"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Worker Role *
                                    </label>
                                    <select
                                        value={newWorkerType}
                                        onChange={(e) => {
                                            setNewWorkerType(e.target.value as 'plumber' | 'electrician');
                                            setNewWorkerSubCategory('');
                                        }}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white cursor-pointer"
                                    >
                                        <option value="plumber">🔧 Plumber</option>
                                        <option value="electrician">⚡ Electrician</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Sub-Category *
                                    </label>
                                    <select
                                        value={newWorkerSubCategory}
                                        onChange={(e) => setNewWorkerSubCategory(e.target.value)}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white cursor-pointer"
                                    >
                                        <option value="">Select sub-category...</option>
                                        {newWorkerType === 'plumber' ? (
                                            <>
                                                <option value="🚰 Pipe Leakage">🚰 Pipe Leakage</option>
                                                <option value="🚿 Drainage Issues">🚿 Drainage Issues</option>
                                                <option value="🚽 Toilet Problems">🚽 Toilet Problems</option>
                                                <option value="💧 Water Tank Issues">💧 Water Tank Issues</option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="💡 Lighting Issues">💡 Lighting Issues</option>
                                                <option value="🔌 Switch & Socket Problems">🔌 Switch & Socket Problems</option>
                                                <option value="⚠️ Power Supply Issues">⚠️ Power Supply Issues</option>
                                                <option value="🌀 Fan & Appliance Issues">🌀 Fan & Appliance Issues</option>
                                            </>
                                        )}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Experience *
                                    </label>
                                    <select
                                        value={newWorkerExperience}
                                        onChange={(e) => setNewWorkerExperience(e.target.value)}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white cursor-pointer"
                                    >
                                        <option value="">Select experience...</option>
                                        <option value="1yr">1 Year</option>
                                        <option value="2yrs">2 Years</option>
                                        <option value="3yrs">3 Years</option>
                                        <option value="4yrs">4 Years</option>
                                        <option value="4+yrs">4+ Years</option>
                                    </select>
                                </div>

                                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                                    <p className="text-sm text-orange-800">
                                        <strong>Login Credentials:</strong><br />
                                        Email: {newWorkerEmail || 'worker@srms.in'}<br />
                                        Password: {newWorkerPhone.length >= 4 ? `${newWorkerPhone.slice(-4)}@123` : 'Worker@123'}
                                    </p>
                                </div>

                                <button
                                    onClick={async () => {
                                        if (!newWorkerName || !newWorkerEmail || !newWorkerPhone) {
                                            setCreateWorkerError('Please fill all fields');
                                            return;
                                        }
                                        if (newWorkerPhone.length !== 10) {
                                            setCreateWorkerError('Phone number must be 10 digits');
                                            return;
                                        }

                                        setIsCreatingWorker(true);
                                        setCreateWorkerError('');

                                        try {
                                            const newWorker = {
                                                id: crypto.randomUUID(),
                                                name: newWorkerName,
                                                email: newWorkerEmail,
                                                phone: newWorkerPhone,
                                                role: 'worker' as const,
                                                workerType: newWorkerType,
                                                workerSubCategory: newWorkerSubCategory,
                                                workerExperience: newWorkerExperience,
                                                coordinates: [parseFloat(newWorkerLat), parseFloat(newWorkerLng)] as [number, number],
                                            };

                                            const success = await registerUser(newWorker);
                                            if (success) {
                                                setCreateWorkerSuccess(`Worker "${newWorkerName}" created successfully! Password: ${newWorkerPhone.slice(-4)}@123`);
                                                setNewWorkerName('');
                                                setNewWorkerEmail('');
                                                setNewWorkerPhone('');
                                            } else {
                                                setCreateWorkerError('Failed to create worker. Email may already exist.');
                                            }
                                        } catch (err) {
                                            console.error('Error creating worker:', err);
                                            setCreateWorkerError('Error creating worker');
                                        }

                                        setIsCreatingWorker(false);
                                    }}
                                    disabled={isCreatingWorker}
                                    className="w-full bg-gradient-to-r from-orange-600 to-orange-700 text-white py-3 rounded-xl font-semibold hover:from-orange-700 hover:to-orange-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {isCreatingWorker ? (
                                        <span className="animate-pulse">Creating...</span>
                                    ) : (
                                        <>
                                            <UserPlus size={20} />
                                            Create Worker Account
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Edit Worker Location Modal */}
            {
                editingWorkerLocation && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
                        <div className="bg-white rounded-2xl p-8 max-w-sm w-full mx-4 shadow-2xl animate-scale-in">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl bg-brand-100 flex items-center justify-center">
                                        <MapPin size={24} className="text-brand-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900">Set Location</h3>
                                        <p className="text-sm text-gray-500">{editingWorkerLocation.name}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setEditingWorkerLocation(null)}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                                    <input
                                        type="number"
                                        step="0.0001"
                                        value={editingWorkerLocation.lat}
                                        onChange={(e) => setEditingWorkerLocation({ ...editingWorkerLocation, lat: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                                    <input
                                        type="number"
                                        step="0.0001"
                                        value={editingWorkerLocation.lng}
                                        onChange={(e) => setEditingWorkerLocation({ ...editingWorkerLocation, lng: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
                                    />
                                </div>

                                <button
                                    onClick={async () => {
                                        const lat = parseFloat(editingWorkerLocation.lat);
                                        const lng = parseFloat(editingWorkerLocation.lng);
                                        if (isNaN(lat) || isNaN(lng)) return;

                                        await updateUserById(editingWorkerLocation.id, {
                                            coordinates: [lat, lng]
                                        });
                                        setEditingWorkerLocation(null);
                                        alert(`✅ Location updated for ${editingWorkerLocation.name}`);
                                    }}
                                    className="w-full bg-brand-600 text-white py-3 rounded-xl font-semibold hover:bg-brand-700 transition-all"
                                >
                                    Save Location
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Video Modal */}
            {
                selectedVideo && (
                    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[1000] p-0 sm:p-4 animate-fade-in-up">
                        <div className="bg-white rounded-none sm:rounded-3xl shadow-2xl max-w-3xl w-full h-full sm:h-auto overflow-hidden flex flex-col border border-white/20">
                            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                                <h3 className="text-xl font-black text-[#003366] tracking-tight truncate">
                                    Operational Intelligence Registry: {selectedVideo.location}
                                </h3>
                                <button
                                    onClick={() => setSelectedVideo(null)}
                                    className="p-2 hover:bg-red-50 hover:text-red-500 rounded-xl transition-all"
                                >
                                    <X size={24} />
                                </button>
                            </div>
                            <div className="flex-1 bg-black aspect-video flex items-center justify-center overflow-hidden">
                                <video
                                    src={selectedVideo.repairEvidence?.videoUrl}
                                    controls
                                    className="max-w-full max-h-full"
                                    autoPlay
                                />
                            </div>
                            <div className="p-6 bg-white border-t border-slate-100">
                                <p className="text-sm font-medium text-slate-600 leading-relaxed italic">
                                    "{selectedVideo.repairEvidence?.description || 'No descriptive intel provided.'}"
                                </p>
                                <div className="mt-4 flex items-center justify-between border-t border-slate-50 pt-4">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Signed Command Verification</span>
                                    <button
                                        onClick={() => setSelectedVideo(null)}
                                        className="px-6 py-2 bg-[#003366] text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-[#002244] shadow-lg transition-all"
                                    >
                                        Dismiss Intel
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
