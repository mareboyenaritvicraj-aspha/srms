import { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck, Briefcase, FileText, CreditCard, AlertCircle, X, MapPin, Video, ChevronRight, ArrowLeft, Star, Send } from 'lucide-react';
import { useAppStore, type Notification, type Report, ISSUE_TYPES } from '../stores/appStore';
import { cn } from '../lib/utils';
import { useLanguage } from '../lib/LanguageContext';

type NotificationTab = 'all' | 'reports' | 'payments' | 'jobs';

// Store read notification IDs in localStorage
const getReadNotificationIds = (): Set<string> => {
    try {
        const stored = localStorage.getItem('readNotificationIds');
        return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
        return new Set();
    }
};

const saveReadNotificationIds = (ids: Set<string>) => {
    localStorage.setItem('readNotificationIds', JSON.stringify([...ids]));
};

export function NotificationCenter() {
    const { notifications, markNotificationRead, markAllNotificationsRead, user, reports, submitCitizenRating } = useAppStore();
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<NotificationTab>('all');
    const [selectedReport, setSelectedReport] = useState<Report | null>(null);
    const [readIds, setReadIds] = useState<Set<string>>(getReadNotificationIds);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Rating state
    const [ratingReportId, setRatingReportId] = useState<string | null>(null);
    const [ratingValue, setRatingValue] = useState(0);
    const [ratingHover, setRatingHover] = useState(0);
    const [ratingComment, setRatingComment] = useState('');
    const [isSubmittingRating, setIsSubmittingRating] = useState(false);

    // Mark notification as read (handles both stored and generated notifications)
    const handleMarkRead = (id: string) => {
        // Try to mark in store first
        markNotificationRead(id);

        // Also mark in local state for generated notifications
        setReadIds(prev => {
            const newSet = new Set(prev);
            newSet.add(id);
            saveReadNotificationIds(newSet);
            return newSet;
        });
    };

    // Mark all as read
    const handleMarkAllRead = () => {
        markAllNotificationsRead();

        // Mark all generated notifications as read
        const allIds = new Set(readIds);
        allNotifications.forEach(n => allIds.add(n.id));
        setReadIds(allIds);
        saveReadNotificationIds(allIds);
    };

    // Check if notification is read
    const isNotificationRead = (notification: Notification): boolean => {
        return notification.read || readIds.has(notification.id);
    };

    // Filter notifications based on user - only show notifications specifically for this user
    const userNotifications = notifications.filter(n => {
        // Must be for the current user specifically
        if (n.forUserId && n.forUserId === user?.id) return true;
        // System-wide notifications for all users (without forUserId set)
        if (n.forRole === 'all' && !n.forUserId) return true;
        // Admin can see admin-role notifications
        if (n.forRole === 'admin' && user?.role === 'admin' && !n.forUserId) return true;
        return false;
    });

    // Generate real-time status notifications based on reports
    const getReportStatusNotifications = (): Notification[] => {
        if (!user) return [];
        const statusNotifications: Notification[] = [];

        if (user.role === 'citizen') {
            const myReports = reports.filter(r => r.reportedBy === user.id);
            myReports.forEach(report => {
                if (report.status === 'assigned') {
                    statusNotifications.push({
                        id: `status-${report.id}-assigned`,
                        message: `Your report at "${report.location}" has been assigned to a worker`,
                        type: 'info',
                        timestamp: report.timestamp + 1000,
                        read: readIds.has(`status-${report.id}-assigned`),
                        reportId: report.id,
                        forRole: 'citizen',
                        forUserId: user.id,
                        category: 'report_status'
                    });
                }
                if (report.paymentStatus === 'pending_approval') {
                    statusNotifications.push({
                        id: `status-${report.id}-repair`,
                        message: `Repair completed for your report at "${report.location}". Awaiting verification.`,
                        type: 'success',
                        timestamp: report.repairEvidence?.timestamp || report.timestamp + 2000,
                        read: readIds.has(`status-${report.id}-repair`),
                        reportId: report.id,
                        forRole: 'citizen',
                        forUserId: user.id,
                        category: 'report_status'
                    });
                }
                if (report.paymentStatus === 'paid') {
                    statusNotifications.push({
                        id: `status-${report.id}-completed`,
                        message: `Issue at "${report.location}" has been fully resolved! Thank you for reporting.`,
                        type: 'success',
                        timestamp: report.repairEvidence?.timestamp || report.timestamp + 3000,
                        read: readIds.has(`status-${report.id}-completed`),
                        reportId: report.id,
                        forRole: 'citizen',
                        forUserId: user.id,
                        category: 'report_status'
                    });
                }
            });
        }

        if (user.role === 'worker') {
            const myJobs = reports.filter(r => r.assignedTo === user.id);
            myJobs.forEach(job => {
                if (job.status === 'assigned' && job.paymentStatus === 'unpaid') {
                    statusNotifications.push({
                        id: `job-${job.id}-assigned`,
                        message: `New job assigned: "${job.location}" - ₹5,000 reward`,
                        type: 'info',
                        timestamp: job.timestamp,
                        read: readIds.has(`job-${job.id}-assigned`),
                        reportId: job.id,
                        forRole: 'worker',
                        forUserId: user.id,
                        category: 'assignment'
                    });
                }
                if (job.paymentStatus === 'pending_approval') {
                    statusNotifications.push({
                        id: `job-${job.id}-pending`,
                        message: `Payment pending approval for "${job.location}"`,
                        type: 'warning',
                        timestamp: job.repairEvidence?.timestamp || job.timestamp + 1000,
                        read: readIds.has(`job-${job.id}-pending`),
                        reportId: job.id,
                        forRole: 'worker',
                        forUserId: user.id,
                        category: 'payment'
                    });
                }
                if (job.paymentStatus === 'paid') {
                    statusNotifications.push({
                        id: `job-${job.id}-paid`,
                        message: `Payment received! ₹5,000 for "${job.location}"`,
                        type: 'success',
                        timestamp: job.repairEvidence?.timestamp || job.timestamp + 2000,
                        read: readIds.has(`job-${job.id}-paid`),
                        reportId: job.id,
                        forRole: 'worker',
                        forUserId: user.id,
                        category: 'payment'
                    });
                }
            });
        }

        return statusNotifications;
    };

    const allNotifications = [...userNotifications, ...getReportStatusNotifications()]
        .sort((a, b) => b.timestamp - a.timestamp);

    const filteredNotifications = allNotifications.filter(n => {
        if (activeTab === 'all') return true;
        if (activeTab === 'reports') return n.category === 'report_status';
        if (activeTab === 'payments') return n.category === 'payment';
        if (activeTab === 'jobs') return n.category === 'assignment';
        return true;
    });

    const unreadCount = allNotifications.filter(n => !isNotificationRead(n)).length;

    // Use a stable 'now' for this render cycle to satisfy purity requirements
    const now = Date.now();

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSelectedReport(null);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const formatTime = (timestamp: number, currentNow: number) => {
        const diff = currentNow - timestamp;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        return `${days}d ago`;
    };

    const getTypeStyles = (type: 'info' | 'success' | 'warning') => {
        switch (type) {
            case 'success': return { icon: '✅', bg: 'bg-green-50', border: 'border-green-200' };
            case 'warning': return { icon: '⚠️', bg: 'bg-orange-50', border: 'border-orange-200' };
            default: return { icon: '📋', bg: 'bg-blue-50', border: 'border-blue-200' };
        }
    };

    const getCategoryIcon = (category?: string) => {
        switch (category) {
            case 'report_status': return <FileText size={14} className="text-blue-500" />;
            case 'payment': return <CreditCard size={14} className="text-green-500" />;
            case 'assignment': return <Briefcase size={14} className="text-purple-500" />;
            default: return <AlertCircle size={14} className="text-gray-500" />;
        }
    };

    const getIssueTypeInfo = (issueType?: string) => {
        return ISSUE_TYPES.find(t => t.id === issueType) || ISSUE_TYPES[5];
    };

    const getStatusBadge = (report: Report) => {
        if (report.paymentStatus === 'paid') {
            return { label: 'Completed', color: 'bg-green-100 text-green-700 border-green-200' };
        } else if (report.paymentStatus === 'pending_approval') {
            return { label: 'Repair Done', color: 'bg-orange-100 text-orange-700 border-orange-200' };
        } else if (report.status === 'assigned') {
            return { label: 'In Progress', color: 'bg-blue-100 text-blue-700 border-blue-200' };
        } else {
            return { label: 'Pending', color: 'bg-gray-100 text-gray-700 border-gray-200' };
        }
    };

    const handleNotificationClick = (notification: Notification) => {
        handleMarkRead(notification.id);

        if (notification.reportId) {
            const report = reports.find(r => r.id === notification.reportId);
            if (report) {
                setSelectedReport(report);
            }
        }
    };

    const getTabs = () => {
        if (user?.role === 'citizen') {
            return [
                { id: 'all' as NotificationTab, label: 'All' },
                { id: 'reports' as NotificationTab, label: 'My Reports' },
            ];
        }
        if (user?.role === 'worker') {
            return [
                { id: 'all' as NotificationTab, label: 'All' },
                { id: 'jobs' as NotificationTab, label: 'Job Updates' },
                { id: 'payments' as NotificationTab, label: 'Payments' },
            ];
        }
        return [
            { id: 'all' as NotificationTab, label: 'All' },
            { id: 'reports' as NotificationTab, label: 'Reports' },
            { id: 'payments' as NotificationTab, label: 'Payments' },
        ];
    };

    const tabs = getTabs();

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Bell Button */}
            <button
                onClick={() => { setIsOpen(!isOpen); setSelectedReport(null); }}
                className="relative p-2 rounded-full hover:bg-gray-100 transition-colors"
                aria-label="Notifications"
            >
                <Bell size={22} className="text-gray-600" />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown - Full Screen on Mobile */}
            {isOpen && (
                <div className="fixed inset-0 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 w-full sm:w-[420px] h-screen sm:h-auto max-h-screen sm:max-h-[600px] bg-white sm:rounded-xl shadow-2xl sm:border sm:border-gray-200 z-[100] overflow-hidden">
                    {/* Report Details View */}
                    {selectedReport ? (
                        <div className="animate-fade-in-up h-full flex flex-col">
                            {/* Header with Back Button */}
                            <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-brand-50 to-white flex items-center gap-3 safe-area-top">
                                <button
                                    onClick={() => setSelectedReport(null)}
                                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <ArrowLeft size={20} className="text-gray-600" />
                                </button>
                                <h3 className="font-bold text-gray-900 flex-1">Report Details</h3>
                                <button
                                    onClick={() => { setIsOpen(false); setSelectedReport(null); }}
                                    className="sm:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <X size={20} className="text-gray-500" />
                                </button>
                            </div>

                            {/* Report Content */}
                            <div className="p-4 flex-1 overflow-y-auto">
                                {/* Issue Type & Status */}
                                <div className="flex items-center justify-between mb-4">
                                    <div className={cn(
                                        "flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium border",
                                        getIssueTypeInfo(selectedReport.issueType).color
                                    )}>
                                        <span>{getIssueTypeInfo(selectedReport.issueType).icon}</span>
                                        {getIssueTypeInfo(selectedReport.issueType).label}
                                    </div>
                                    <div className={cn(
                                        "px-3 py-1.5 rounded-full text-xs font-bold border",
                                        getStatusBadge(selectedReport).color
                                    )}>
                                        {getStatusBadge(selectedReport).label}
                                    </div>
                                </div>

                                {/* Location */}
                                <div className="flex items-start gap-2 mb-4 p-3 bg-gray-50 rounded-lg">
                                    <MapPin size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-semibold text-gray-900">{selectedReport.location}</p>
                                        <p className="text-xs text-gray-500">
                                            Coordinates: {selectedReport.coordinates[0].toFixed(4)}, {selectedReport.coordinates[1].toFixed(4)}
                                        </p>
                                    </div>
                                </div>

                                {/* Images Section */}
                                <div className="grid grid-cols-2 gap-3 mb-4">
                                    {/* Before Image */}
                                    <div className="relative">
                                        <img
                                            src={selectedReport.imageUrl}
                                            alt="Issue"
                                            className="w-full h-32 object-cover rounded-lg shadow-sm"
                                        />
                                        <div className="absolute bottom-2 left-2 bg-gray-900/80 text-white text-xs font-bold px-2 py-1 rounded">
                                            Before
                                        </div>
                                    </div>

                                    {/* After Video */}
                                    {selectedReport.repairEvidence?.videoUrl ? (
                                        <div className="relative group">
                                            <div className="w-full h-32 bg-gray-900 rounded-lg overflow-hidden shadow-sm">
                                                <video
                                                    src={selectedReport.repairEvidence.videoUrl}
                                                    className="w-full h-full object-cover"
                                                    controls
                                                    playsInline
                                                />
                                            </div>
                                            <div className="absolute bottom-2 left-2 bg-green-600/90 text-white text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
                                                <Video size={10} />
                                                After
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="w-full h-32 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                                            <div className="text-center">
                                                <Video size={24} className="mx-auto mb-1 opacity-50" />
                                                <p className="text-xs">No repair video yet</p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Description */}
                                {selectedReport.description && (
                                    <div className="mb-4">
                                        <p className="text-xs font-semibold text-gray-600 mb-1">Description</p>
                                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">
                                            {selectedReport.description}
                                        </p>
                                    </div>
                                )}

                                {/* Repair Evidence Description */}
                                {selectedReport.repairEvidence?.description && (
                                    <div className="mb-4">
                                        <p className="text-xs font-semibold text-green-600 mb-1">Repair Details</p>
                                        <p className="text-sm text-gray-700 bg-green-50 p-3 rounded-lg border border-green-100">
                                            {selectedReport.repairEvidence.description}
                                        </p>
                                    </div>
                                )}

                                {/* Timeline */}
                                <div className="border-t border-gray-100 pt-4">
                                    <p className="text-xs font-semibold text-gray-600 mb-3">Timeline</p>
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                                                <FileText size={14} className="text-blue-600" />
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-sm font-medium text-gray-900">Report Submitted</p>
                                                <p className="text-xs text-gray-500">
                                                    {new Date(selectedReport.timestamp).toLocaleDateString('en-IN', {
                                                        day: 'numeric', month: 'short', year: 'numeric',
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </p>
                                            </div>
                                        </div>

                                        {selectedReport.status !== 'pending' && (
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                                                    <Briefcase size={14} className="text-purple-600" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-sm font-medium text-gray-900">Assigned to Worker</p>
                                                    <p className="text-xs text-gray-500">Work in progress</p>
                                                </div>
                                            </div>
                                        )}

                                        {selectedReport.repairEvidence && (
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center">
                                                    <Video size={14} className="text-orange-600" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-sm font-medium text-gray-900">Repair Evidence Submitted</p>
                                                    <p className="text-xs text-gray-500">
                                                        {new Date(selectedReport.repairEvidence.timestamp).toLocaleDateString('en-IN', {
                                                            day: 'numeric', month: 'short', year: 'numeric',
                                                            hour: '2-digit', minute: '2-digit'
                                                        })}
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {selectedReport.paymentStatus === 'paid' && (
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                                                    <CreditCard size={14} className="text-green-600" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-sm font-medium text-gray-900">Payment Completed</p>
                                                    <p className="text-xs text-green-600 font-semibold">₹5,000 paid to worker</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col">
                            {/* Normal Notification View */}
                            {/* Header */}
                            <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-brand-50 to-white safe-area-top">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                        <Bell size={18} className="text-brand-600" />
                                        Notifications
                                    </h3>
                                    <div className="flex items-center gap-2">
                                        {unreadCount > 0 && (
                                            <button
                                                onClick={handleMarkAllRead}
                                                className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1"
                                            >
                                                <CheckCheck size={14} />
                                                <span className="hidden sm:inline">Mark all read</span>
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setIsOpen(false)}
                                            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                                        >
                                            <X size={18} className="text-gray-500" />
                                        </button>
                                    </div>
                                </div>

                                {/* Tabs */}
                                <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                                    {tabs.map((tab) => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={cn(
                                                "flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                                activeTab === tab.id
                                                    ? "bg-white text-brand-700 shadow-sm"
                                                    : "text-gray-600 hover:text-gray-900"
                                            )}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Role Header */}
                            {user && (
                                <div className={cn(
                                    "px-4 py-2 text-xs font-medium flex items-center gap-2",
                                    user.role === 'citizen' ? "bg-blue-50 text-blue-700" :
                                        user.role === 'worker' ? "bg-purple-50 text-purple-700" :
                                            "bg-gray-50 text-gray-700"
                                )}>
                                    {user.role === 'citizen' && (
                                        <>
                                            <FileText size={14} />
                                            Click notifications to view report details
                                        </>
                                    )}
                                    {user.role === 'worker' && (
                                        <>
                                            <Briefcase size={14} />
                                            Click notifications to view job details
                                        </>
                                    )}
                                    {user.role === 'admin' && (
                                        <>
                                            <AlertCircle size={14} />
                                            System and approval notifications
                                        </>
                                    )}
                                </div>
                            )}

                            {/* Notification List */}
                            <div className="flex-1 sm:max-h-80 overflow-y-auto">
                                {filteredNotifications.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <Bell size={32} className="mx-auto text-gray-300 mb-2" />
                                        <p className="text-sm text-gray-500">No notifications yet</p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            {user?.role === 'citizen'
                                                ? "Submit a report to start receiving updates"
                                                : user?.role === 'worker'
                                                    ? "Accept jobs to receive updates"
                                                    : "System notifications will appear here"}
                                        </p>
                                    </div>
                                ) : (
                                    filteredNotifications.slice(0, 15).map((notification) => {
                                        const styles = getTypeStyles(notification.type);
                                        const isRead = isNotificationRead(notification);
                                        return (
                                            <div
                                                key={notification.id}
                                                className={cn(
                                                    "p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer group",
                                                    !isRead && styles.bg
                                                )}
                                                onClick={() => handleNotificationClick(notification)}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-full flex items-center justify-center text-lg",
                                                        styles.bg, styles.border, "border"
                                                    )}>
                                                        {styles.icon}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <p className={cn(
                                                                "text-sm text-gray-700 leading-snug",
                                                                !isRead && "font-medium"
                                                            )}>
                                                                {notification.message}
                                                            </p>
                                                            <ChevronRight size={16} className="text-gray-400 flex-shrink-0 mt-0.5 group-hover:text-brand-600 transition-colors" />
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1.5">
                                                            {getCategoryIcon(notification.category)}
                                                            <p className="text-xs text-gray-400">
                                                                {formatTime(notification.timestamp, now)}
                                                            </p>
                                                            {!isRead && (
                                                                <div className="w-2 h-2 bg-brand-500 rounded-full" />
                                                            )}
                                                        </div>

                                                        {/* Citizen Rating Button for completed reports */}
                                                        {user?.role === 'citizen' && notification.reportId && (() => {
                                                            const linkedReport = reports.find(r => r.id === notification.reportId);
                                                            if (!linkedReport || linkedReport.paymentStatus !== 'pending_approval') return null;

                                                            if (linkedReport.citizenRating) {
                                                                return (
                                                                    <div className="mt-2 flex items-center gap-1.5 text-xs text-green-600 font-medium bg-green-50 px-2.5 py-1.5 rounded-lg border border-green-100">
                                                                        <Star size={12} className="fill-green-500 text-green-500" />
                                                                        Rating Submitted ({linkedReport.citizenRating}/5) ✅
                                                                    </div>
                                                                );
                                                            }

                                                            if (ratingReportId === linkedReport.id) {
                                                                return (
                                                                    <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl animate-fade-in" onClick={(e) => e.stopPropagation()}>
                                                                        <p className="text-xs font-semibold text-amber-800 mb-2">Rate this repair</p>
                                                                        <div className="flex items-center gap-1 mb-2">
                                                                            {[1, 2, 3, 4, 5].map(star => (
                                                                                <button
                                                                                    key={star}
                                                                                    onClick={() => setRatingValue(star)}
                                                                                    onMouseEnter={() => setRatingHover(star)}
                                                                                    onMouseLeave={() => setRatingHover(0)}
                                                                                    className="p-0.5 transition-transform hover:scale-125"
                                                                                >
                                                                                    <Star
                                                                                        size={22}
                                                                                        className={cn(
                                                                                            "transition-colors",
                                                                                            (ratingHover || ratingValue) >= star
                                                                                                ? "fill-amber-400 text-amber-400"
                                                                                                : "text-gray-300"
                                                                                        )}
                                                                                    />
                                                                                </button>
                                                                            ))}
                                                                            {ratingValue > 0 && (
                                                                                <span className="ml-2 text-xs font-bold text-amber-700">{ratingValue}/5</span>
                                                                            )}
                                                                        </div>
                                                                        <textarea
                                                                            className="w-full px-3 py-2 text-xs border border-amber-200 rounded-lg bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none resize-none"
                                                                            rows={2}
                                                                            placeholder="Share your feedback about the repair..."
                                                                            value={ratingComment}
                                                                            onChange={(e) => setRatingComment(e.target.value)}
                                                                        />
                                                                        <div className="flex items-center gap-2 mt-2">
                                                                            <button
                                                                                onClick={async () => {
                                                                                    if (ratingValue === 0) return;
                                                                                    setIsSubmittingRating(true);
                                                                                    await submitCitizenRating(linkedReport.id, ratingValue, ratingComment);
                                                                                    setIsSubmittingRating(false);
                                                                                    setRatingReportId(null);
                                                                                    setRatingValue(0);
                                                                                    setRatingComment('');
                                                                                }}
                                                                                disabled={ratingValue === 0 || isSubmittingRating}
                                                                                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-500 hover:bg-amber-600 rounded-lg transition-colors disabled:opacity-50"
                                                                            >
                                                                                <Send size={12} />
                                                                                {isSubmittingRating ? 'Submitting...' : 'Submit Rating'}
                                                                            </button>
                                                                            <button
                                                                                onClick={() => { setRatingReportId(null); setRatingValue(0); setRatingComment(''); }}
                                                                                className="px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-lg transition-colors"
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            }

                                                            return (
                                                                <button
                                                                    className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 transition-colors"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setRatingReportId(linkedReport.id);
                                                                        setRatingValue(0);
                                                                        setRatingComment('');
                                                                    }}
                                                                >
                                                                    <Star size={14} className="text-amber-500" />
                                                                    ⭐ Give Rating
                                                                </button>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Footer Stats */}
                            {user && (
                                <div className="p-3 border-t border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                                    {user.role === 'citizen' && (
                                        <div className="flex items-center justify-around text-center">
                                            <div>
                                                <p className="text-lg font-bold text-blue-600">
                                                    {reports.filter(r => r.reportedBy === user.id && r.status === 'pending').length}
                                                </p>
                                                <p className="text-xs text-gray-500">Pending</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-orange-600">
                                                    {reports.filter(r => r.reportedBy === user.id && r.status === 'assigned').length}
                                                </p>
                                                <p className="text-xs text-gray-500">In Progress</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-green-600">
                                                    {reports.filter(r => r.reportedBy === user.id && r.paymentStatus === 'paid').length}
                                                </p>
                                                <p className="text-xs text-gray-500">Resolved</p>
                                            </div>
                                        </div>
                                    )}
                                    {user.role === 'worker' && (
                                        <div className="flex items-center justify-around text-center">
                                            <div>
                                                <p className="text-lg font-bold text-blue-600">
                                                    {reports.filter(r => r.assignedTo === user.id && r.status === 'assigned' && r.paymentStatus === 'unpaid').length}
                                                </p>
                                                <p className="text-xs text-gray-500">Active Jobs</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-orange-600">
                                                    {reports.filter(r => r.assignedTo === user.id && r.paymentStatus === 'pending_approval').length}
                                                </p>
                                                <p className="text-xs text-gray-500">Pending</p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-green-600">
                                                    ₹{reports.filter(r => r.assignedTo === user.id && r.paymentStatus === 'paid').length * 5000}
                                                </p>
                                                <p className="text-xs text-gray-500">Earned</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )
            }
        </div >
    );
}
