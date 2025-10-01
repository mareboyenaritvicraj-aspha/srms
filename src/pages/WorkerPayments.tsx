import { useState } from 'react';
import { useAppStore, ISSUE_TYPES, type IssueType, type Report } from '../stores/appStore';
import { ArrowLeft, Wallet, Briefcase, CheckCircle, Clock, TrendingUp, Award, Calendar, Filter, DollarSign, Video, Play, CreditCard, BarChart3, History, ArrowUpRight, BanknoteIcon, PieChart, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useLanguage } from '../lib/LanguageContext';

type MainTab = 'history' | 'withdrawal' | 'analytics';
type JobFilter = 'all' | 'active' | 'completed' | 'paid';

export function WorkerPayments() {
    const { reports, user } = useAppStore();
    const navigate = useNavigate();
    const { t } = useLanguage();
    const [mainTab, setMainTab] = useState<MainTab>('history');
    const [jobFilter, setJobFilter] = useState<JobFilter>('all');
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [bankDetails, setBankDetails] = useState({ accountNo: '', ifsc: '', name: '' });

    // Filter jobs assigned to the current worker
    const myJobs = reports.filter(r => r.assignedTo === user?.id);

    // Calculate earnings
    const completedPaidJobs = myJobs.filter(r => r.paymentStatus === 'paid');
    const pendingApprovalJobs = myJobs.filter(r => r.paymentStatus === 'pending_approval');
    const assignedJobs = myJobs.filter(r => r.status === 'assigned' && r.paymentStatus === 'unpaid');
    // const completedJobs = myJobs.filter(r => r.status === 'completed' || r.paymentStatus === 'paid' || r.paymentStatus === 'pending_approval');
    const activeJobs = myJobs.filter(r => r.status === 'assigned' && r.paymentStatus === 'unpaid');

    const totalEarnings = completedPaidJobs.length * 5000;
    const pendingEarnings = pendingApprovalJobs.length * 5000;
    const potentialEarnings = assignedJobs.length * 5000;
    const availableForWithdraw = totalEarnings; // Only paid jobs can be withdrawn

    // Filter jobs for display based on selected filter
    const filteredJobs = myJobs.filter(job => {
        if (jobFilter === 'active') return job.status === 'assigned' && job.paymentStatus === 'unpaid';
        if (jobFilter === 'completed') return job.paymentStatus === 'pending_approval';
        if (jobFilter === 'paid') return job.paymentStatus === 'paid';
        return true;
    }).sort((a, b) => b.timestamp - a.timestamp);

    // Monthly earnings calculation
    const currentMonthJobs = myJobs.filter(j => {
        const jobDate = new Date(j.timestamp);
        const now = new Date();
        return jobDate.getMonth() === now.getMonth() && jobDate.getFullYear() === now.getFullYear();
    });
    const currentMonthEarnings = currentMonthJobs.filter(j => j.paymentStatus === 'paid').length * 5000;

    const getIssueTypeInfo = (issueType?: IssueType) => {
        return ISSUE_TYPES.find(t => t.id === issueType) || ISSUE_TYPES[5];
    };

    const getPaymentStatusInfo = (report: Report) => {
        if (report.paymentStatus === 'paid') {
            return {
                label: t('payment.status.paid'),
                icon: CheckCircle,
                color: 'text-green-600 bg-green-50 border-green-200',
                badge: 'bg-green-500'
            };
        } else if (report.paymentStatus === 'pending_approval') {
            return {
                label: t('payment.status.pendingApproval'),
                icon: Clock,
                color: 'text-orange-600 bg-orange-50 border-orange-200',
                badge: 'bg-orange-500'
            };
        } else {
            return {
                label: t('payment.status.inProgress'),
                icon: Briefcase,
                color: 'text-blue-600 bg-blue-50 border-blue-200',
                badge: 'bg-blue-500'
            };
        }
    };

    const handleWithdraw = (e: React.FormEvent) => {
        e.preventDefault();
        alert(`Withdrawal request for ₹${withdrawAmount} submitted! Payment will be processed within 3-5 business days.`);
        setWithdrawAmount('');
    };

    // Main tabs configuration
    const mainTabs = [
        { id: 'history' as MainTab, label: 'Payment History', icon: History },
        { id: 'withdrawal' as MainTab, label: 'Withdrawal', icon: BanknoteIcon },
        { id: 'analytics' as MainTab, label: 'Analytics', icon: BarChart3 },
    ];

    // Job filter tabs
    const jobFilterTabs = [
        { id: 'all' as JobFilter, label: 'All Jobs', count: myJobs.length },
        { id: 'active' as JobFilter, label: 'Active Jobs', count: activeJobs.length },
        { id: 'completed' as JobFilter, label: 'Pending Approval', count: pendingApprovalJobs.length },
        { id: 'paid' as JobFilter, label: 'Paid', count: completedPaidJobs.length },
    ];

    return (
        <div className="space-y-6 font-sans">
            {/* Header */}
            <div className="flex items-center gap-4 animate-fade-in-up">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Go back"
                >
                    <ArrowLeft size={24} className="text-gray-600" />
                </button>
                <div className="flex-1">
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">{t('worker.payments.title')}</h1>
                    <p className="text-gray-500 mt-1">{t('worker.payments.subtitle')}</p>
                </div>
            </div>

            {/* Quick Stats Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-fade-in-up [animation-delay:50ms]">
                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-4 text-white shadow-lg">
                    <div className="flex items-center gap-2 mb-1">
                        <Wallet size={18} />
                        <span className="text-sm font-medium opacity-90">Available</span>
                    </div>
                    <p className="text-2xl font-bold">₹{availableForWithdraw.toLocaleString()}</p>
                </div>
                <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 text-white shadow-lg">
                    <div className="flex items-center gap-2 mb-1">
                        <Clock size={18} />
                        <span className="text-sm font-medium opacity-90">Pending</span>
                    </div>
                    <p className="text-2xl font-bold">₹{pendingEarnings.toLocaleString()}</p>
                </div>
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 text-white shadow-lg">
                    <div className="flex items-center gap-2 mb-1">
                        <Briefcase size={18} />
                        <span className="text-sm font-medium opacity-90">Active</span>
                    </div>
                    <p className="text-2xl font-bold">₹{potentialEarnings.toLocaleString()}</p>
                </div>
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-4 text-white shadow-lg">
                    <div className="flex items-center gap-2 mb-1">
                        <Award size={18} />
                        <span className="text-sm font-medium opacity-90">Total Jobs</span>
                    </div>
                    <p className="text-2xl font-bold">{myJobs.length}</p>
                </div>
            </div>

            {/* Main Tab Navigation */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-1.5 animate-fade-in-up [animation-delay:100ms]">
                <div className="flex gap-1">
                    {mainTabs.map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setMainTab(tab.id)}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition-all",
                                    mainTab === tab.id
                                        ? "bg-brand-600 text-white shadow-lg"
                                        : "text-gray-600 hover:bg-gray-50"
                                )}
                            >
                                <Icon size={18} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Tab Content */}
            <div className="animate-fade-in-up [animation-delay:150ms]">
                {/* Payment History Tab */}
                {mainTab === 'history' && (
                    <div className="space-y-6">
                        {/* Job Filter Tabs */}
                        <div className="flex items-center gap-2 overflow-x-auto pb-2">
                            <Filter size={16} className="text-gray-400 flex-shrink-0" />
                            {jobFilterTabs.map((filter) => (
                                <button
                                    key={filter.id}
                                    onClick={() => setJobFilter(filter.id)}
                                    className={cn(
                                        "px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap",
                                        jobFilter === filter.id
                                            ? "bg-brand-100 text-brand-700"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                    )}
                                >
                                    {filter.label} ({filter.count})
                                </button>
                            ))}
                        </div>

                        {/* Jobs List */}
                        <div className="card">
                            <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <Briefcase size={20} className="text-brand-600" />
                                    {t('payment.history')}
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">{t('payment.allReports')}</p>
                            </div>

                            <div className="p-6">
                                {filteredJobs.length === 0 ? (
                                    <div className="text-center py-12 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Briefcase size={32} className="text-gray-400" />
                                        </div>
                                        <p className="text-gray-500 font-medium mb-2">{t('worker.noJobs')}</p>
                                        <p className="text-sm text-gray-400">{t('worker.noJobsDesc')}</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {filteredJobs.map((job) => {
                                            const issueInfo = getIssueTypeInfo(job.issueType);
                                            const statusInfo = getPaymentStatusInfo(job);
                                            const StatusIcon = statusInfo.icon;

                                            return (
                                                <div
                                                    key={job.id}
                                                    className="group border border-gray-100 rounded-xl p-5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5 transition-all bg-white relative overflow-hidden"
                                                >
                                                    <div className="absolute top-0 right-0 w-24 h-24 bg-brand-50 rounded-bl-full -mr-12 -mt-12 transition-transform group-hover:scale-110"></div>

                                                    <div className="flex gap-5 relative z-10">
                                                        {/* Images */}
                                                        <div className="flex gap-2 flex-shrink-0">
                                                            <div className="relative">
                                                                <img
                                                                    src={job.imageUrl}
                                                                    alt="Before"
                                                                    className="w-24 h-24 rounded-lg object-cover shadow-sm"
                                                                />
                                                                <div className="absolute -bottom-1 -left-1 bg-gray-900 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                                                    {t('worker.before')}
                                                                </div>
                                                            </div>
                                                            {job.repairEvidence?.videoUrl && (
                                                                <div className="relative group/video">
                                                                    <div className="w-24 h-24 rounded-lg overflow-hidden bg-gray-900 shadow-sm">
                                                                        <video
                                                                            src={job.repairEvidence.videoUrl}
                                                                            className="w-full h-full object-cover"
                                                                            muted
                                                                            playsInline
                                                                        />
                                                                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover/video:bg-black/50 transition-colors">
                                                                            <div className="w-8 h-8 bg-white/90 rounded-full flex items-center justify-center">
                                                                                <Play size={14} className="text-gray-900 ml-0.5" />
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="absolute -bottom-1 -left-1 bg-green-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                                                        <Video size={8} />
                                                                        {t('worker.after')}
                                                                    </div>
                                                                </div>
                                                            )}
                                                            {/* Issue type badge */}
                                                            <div className={cn("absolute -top-2 -left-2 px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-sm border", issueInfo.color)}>
                                                                <span>{issueInfo.icon}</span>
                                                            </div>
                                                        </div>

                                                        {/* Details */}
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-start justify-between mb-2">
                                                                <div className="flex-1">
                                                                    <h3 className="font-bold text-gray-900 text-lg truncate">{job.location}</h3>
                                                                    <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-1">
                                                                        <Calendar size={14} />
                                                                        {t('worker.assignedOn')}: {new Date(job.timestamp).toLocaleDateString('en-IN', {
                                                                            year: 'numeric',
                                                                            month: 'short',
                                                                            day: 'numeric'
                                                                        })}
                                                                    </p>
                                                                </div>
                                                                <div className="flex flex-col items-end gap-2">
                                                                    <span className="text-2xl font-bold text-brand-600">₹5,000</span>
                                                                    <div className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border", statusInfo.color)}>
                                                                        <StatusIcon size={14} />
                                                                        {statusInfo.label}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {job.repairEvidence?.description && (
                                                                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                                                                    <p className="text-xs font-semibold text-gray-700 mb-1">{t('worker.workCompleted')}:</p>
                                                                    <p className="text-sm text-gray-600 line-clamp-2">{job.repairEvidence.description}</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Withdrawal Tab */}
                {mainTab === 'withdrawal' && (
                    <div className="grid md:grid-cols-2 gap-6">
                        {/* Withdrawal Form */}
                        <div className="card p-6">
                            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2 mb-6">
                                <BanknoteIcon size={20} className="text-green-600" />
                                Request Withdrawal
                            </h2>

                            <div className="bg-gradient-to-br from-green-50 to-white rounded-xl p-4 mb-6 border border-green-100">
                                <p className="text-sm text-gray-600 mb-1">Available for Withdrawal</p>
                                <p className="text-3xl font-bold text-green-700">₹{availableForWithdraw.toLocaleString()}</p>
                            </div>

                            <form onSubmit={handleWithdraw} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Withdrawal Amount (₹)
                                    </label>
                                    <input
                                        type="number"
                                        value={withdrawAmount}
                                        onChange={(e) => setWithdrawAmount(e.target.value)}
                                        placeholder="Enter amount"
                                        max={availableForWithdraw}
                                        min={100}
                                        required
                                        className="w-full rounded-xl border-gray-200 shadow-sm focus:border-brand-500 focus:ring-brand-500 text-gray-900 p-3"
                                    />
                                    <p className="text-xs text-gray-500 mt-1">Minimum withdrawal: ₹100</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Account Holder Name
                                    </label>
                                    <input
                                        type="text"
                                        value={bankDetails.name}
                                        onChange={(e) => setBankDetails({ ...bankDetails, name: e.target.value })}
                                        placeholder="Enter your full name"
                                        required
                                        className="w-full rounded-xl border-gray-200 shadow-sm focus:border-brand-500 focus:ring-brand-500 text-gray-900 p-3"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Bank Account Number
                                    </label>
                                    <input
                                        type="text"
                                        value={bankDetails.accountNo}
                                        onChange={(e) => setBankDetails({ ...bankDetails, accountNo: e.target.value })}
                                        placeholder="Enter account number"
                                        required
                                        className="w-full rounded-xl border-gray-200 shadow-sm focus:border-brand-500 focus:ring-brand-500 text-gray-900 p-3"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        IFSC Code
                                    </label>
                                    <input
                                        type="text"
                                        value={bankDetails.ifsc}
                                        onChange={(e) => setBankDetails({ ...bankDetails, ifsc: e.target.value.toUpperCase() })}
                                        placeholder="Enter IFSC code"
                                        required
                                        className="w-full rounded-xl border-gray-200 shadow-sm focus:border-brand-500 focus:ring-brand-500 text-gray-900 p-3 uppercase"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={availableForWithdraw < 100}
                                    className={cn(
                                        "w-full btn-primary py-3 flex items-center justify-center gap-2",
                                        availableForWithdraw < 100 && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    <ArrowUpRight size={18} />
                                    Request Withdrawal
                                </button>
                            </form>
                        </div>

                        {/* Withdrawal Info */}
                        <div className="space-y-6">
                            <div className="card p-6">
                                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                    <CreditCard size={18} className="text-brand-600" />
                                    Payment Information
                                </h3>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600">Processing Time</span>
                                        <span className="font-semibold text-gray-900">3-5 Business Days</span>
                                    </div>
                                    <div className="flex justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600">Minimum Withdrawal</span>
                                        <span className="font-semibold text-gray-900">₹100</span>
                                    </div>
                                    <div className="flex justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600">Maximum per Transaction</span>
                                        <span className="font-semibold text-gray-900">₹50,000</span>
                                    </div>
                                    <div className="flex justify-between py-2">
                                        <span className="text-gray-600">Transfer Fee</span>
                                        <span className="font-semibold text-green-600">Free</span>
                                    </div>
                                </div>
                            </div>

                            <div className="card p-6 bg-gradient-to-br from-blue-50 to-white border-blue-100">
                                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                    <Building2 size={18} className="text-blue-600" />
                                    Supported Banks
                                </h3>
                                <p className="text-sm text-gray-600">
                                    All major Indian banks including SBI, HDFC, ICICI, Axis, PNB, Bank of Baroda, and more.
                                    NEFT/IMPS transfers supported.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Analytics Tab */}
                {mainTab === 'analytics' && (
                    <div className="space-y-6">
                        {/* Earnings Overview */}
                        <div className="grid md:grid-cols-3 gap-6">
                            <div className="card p-6">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2 bg-brand-100 rounded-lg">
                                        <TrendingUp size={20} className="text-brand-600" />
                                    </div>
                                    <h3 className="font-bold text-gray-900">{t('worker.avgPerJob')}</h3>
                                </div>
                                <p className="text-3xl font-bold text-brand-600">₹5,000</p>
                                <p className="text-xs text-gray-500 mt-1">{t('worker.consistentRate')}</p>
                            </div>

                            <div className="card p-6">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2 bg-green-100 rounded-lg">
                                        <DollarSign size={20} className="text-green-600" />
                                    </div>
                                    <h3 className="font-bold text-gray-900">{t('worker.completionRate')}</h3>
                                </div>
                                <p className="text-3xl font-bold text-green-600">
                                    {myJobs.length > 0 ? Math.round(((completedPaidJobs.length + pendingApprovalJobs.length) / myJobs.length) * 100) : 0}%
                                </p>
                                <p className="text-xs text-gray-500 mt-1">{t('worker.tasksCompleted')}</p>
                            </div>

                            <div className="card p-6">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2 bg-blue-100 rounded-lg">
                                        <Calendar size={20} className="text-blue-600" />
                                    </div>
                                    <h3 className="font-bold text-gray-900">{t('worker.thisMonth')}</h3>
                                </div>
                                <p className="text-3xl font-bold text-blue-600">
                                    {currentMonthJobs.length}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">{t('worker.jobsAssigned')}</p>
                            </div>
                        </div>

                        {/* Earnings Breakdown */}
                        <div className="grid md:grid-cols-2 gap-6">
                            <div className="card p-6">
                                <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
                                    <PieChart size={18} className="text-brand-600" />
                                    Job Status Breakdown
                                </h3>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-4 h-4 rounded-full bg-green-500"></div>
                                        <span className="flex-1 text-sm text-gray-600">Paid Jobs</span>
                                        <span className="font-bold text-gray-900">{completedPaidJobs.length}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-4 h-4 rounded-full bg-orange-500"></div>
                                        <span className="flex-1 text-sm text-gray-600">Pending Approval</span>
                                        <span className="font-bold text-gray-900">{pendingApprovalJobs.length}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                                        <span className="flex-1 text-sm text-gray-600">Active Jobs</span>
                                        <span className="font-bold text-gray-900">{activeJobs.length}</span>
                                    </div>
                                </div>

                                {/* Visual Bar */}
                                {myJobs.length > 0 && (
                                    <div className="mt-6 h-4 rounded-full overflow-hidden bg-gray-100 flex">
                                        <div
                                            className="bg-green-500 transition-all"
                                            style={{ width: `${(completedPaidJobs.length / myJobs.length) * 100}%` }}
                                        ></div>
                                        <div
                                            className="bg-orange-500 transition-all"
                                            style={{ width: `${(pendingApprovalJobs.length / myJobs.length) * 100}%` }}
                                        ></div>
                                        <div
                                            className="bg-blue-500 transition-all"
                                            style={{ width: `${(activeJobs.length / myJobs.length) * 100}%` }}
                                        ></div>
                                    </div>
                                )}
                            </div>

                            <div className="card p-6">
                                <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
                                    <BarChart3 size={18} className="text-brand-600" />
                                    Earnings Summary
                                </h3>
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                                        <div className="flex items-center gap-2">
                                            <Wallet size={18} className="text-green-600" />
                                            <span className="text-sm font-medium text-gray-700">Total Earned</span>
                                        </div>
                                        <span className="text-xl font-bold text-green-600">₹{totalEarnings.toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-100">
                                        <div className="flex items-center gap-2">
                                            <Clock size={18} className="text-orange-600" />
                                            <span className="text-sm font-medium text-gray-700">Awaiting Approval</span>
                                        </div>
                                        <span className="text-xl font-bold text-orange-600">₹{pendingEarnings.toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-100">
                                        <div className="flex items-center gap-2">
                                            <Briefcase size={18} className="text-blue-600" />
                                            <span className="text-sm font-medium text-gray-700">Potential (Active)</span>
                                        </div>
                                        <span className="text-xl font-bold text-blue-600">₹{potentialEarnings.toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg border border-purple-100">
                                        <div className="flex items-center gap-2">
                                            <Calendar size={18} className="text-purple-600" />
                                            <span className="text-sm font-medium text-gray-700">This Month</span>
                                        </div>
                                        <span className="text-xl font-bold text-purple-600">₹{currentMonthEarnings.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
