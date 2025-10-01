import { useState, useMemo } from 'react';
import { useAppStore, type Transaction } from '../stores/appStore';
import {
    FileText, Download, Filter, Calendar, IndianRupee, ArrowUpRight, ArrowDownLeft,
    User, CheckCircle, XCircle, Clock, Search, Wallet, BarChart3, Printer
} from 'lucide-react';
import { cn } from '../lib/utils';

type FilterType = 'all' | 'fund_addition' | 'worker_payment' | 'fund_allocation';
type DateFilter = 'all' | 'today' | 'week' | 'month' | 'year';

export function TransactionHistory() {
    const { transactions, funds } = useAppStore();
    const [filterType, setFilterType] = useState<FilterType>('all');
    const [dateFilter, setDateFilter] = useState<DateFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    // Use stable time for filtering to avoid purity issues
    const [now] = useState(() => Date.now());

    // Calculate summary statistics
    const stats = useMemo(() => {
        const totalFundAdditions = transactions
            .filter(t => t.type === 'fund_addition' && t.status === 'completed')
            .reduce((sum, t) => sum + t.amount, 0);

        const totalWorkerPayments = transactions
            .filter(t => t.type === 'worker_payment' && t.status === 'completed')
            .reduce((sum, t) => sum + t.amount, 0);

        const pendingPayments = transactions.filter(t => t.status === 'pending').length;
        const completedPayments = transactions.filter(t => t.status === 'completed').length;

        return {
            totalFundAdditions,
            totalWorkerPayments,
            pendingPayments,
            completedPayments,
            currentBalance: funds.total - funds.allocated,
            totalTransactions: transactions.length
        };
    }, [transactions, funds]);

    // Filter transactions
    const filteredTransactions = useMemo(() => {
        let result = [...transactions];

        // Filter by type
        if (filterType !== 'all') {
            result = result.filter(t => t.type === filterType);
        }

        // Filter by date
        if (dateFilter === 'today') {
            const today = new Date(now).setHours(0, 0, 0, 0);
            result = result.filter(t => t.timestamp >= today);
        } else if (dateFilter === 'week') {
            result = result.filter(t => t.timestamp >= now - 7 * 24 * 60 * 60 * 1000);
        } else if (dateFilter === 'month') {
            result = result.filter(t => t.timestamp >= now - 30 * 24 * 60 * 60 * 1000);
        } else if (dateFilter === 'year') {
            result = result.filter(t => t.timestamp >= now - 365 * 24 * 60 * 60 * 1000);
        }

        // Search
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(t =>
                t.description.toLowerCase().includes(query) ||
                t.reference?.toLowerCase().includes(query) ||
                t.workerName?.toLowerCase().includes(query)
            );
        }

        // Sort by date (newest first)
        return result.sort((a, b) => b.timestamp - a.timestamp);
    }, [transactions, filterType, dateFilter, searchQuery]);

    const getTransactionIcon = (type: Transaction['type']) => {
        switch (type) {
            case 'fund_addition':
                return <ArrowDownLeft className="text-green-600" size={20} />;
            case 'worker_payment':
                return <ArrowUpRight className="text-orange-600" size={20} />;
            case 'fund_allocation':
                return <Wallet className="text-blue-600" size={20} />;
            default:
                return <IndianRupee size={20} />;
        }
    };

    const getStatusBadge = (status: Transaction['status']) => {
        switch (status) {
            case 'completed':
                return <span className="flex items-center gap-1 text-green-700 bg-green-100 px-2 py-0.5 rounded-full text-xs font-medium"><CheckCircle size={12} /> Completed</span>;
            case 'pending':
                return <span className="flex items-center gap-1 text-yellow-700 bg-yellow-100 px-2 py-0.5 rounded-full text-xs font-medium"><Clock size={12} /> Pending</span>;
            case 'failed':
                return <span className="flex items-center gap-1 text-red-700 bg-red-100 px-2 py-0.5 rounded-full text-xs font-medium"><XCircle size={12} /> Failed</span>;
        }
    };

    const formatDate = (timestamp: number) => {
        return new Date(timestamp).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const handleExportCSV = () => {
        const headers = ['Date', 'Type', 'Description', 'Amount (₹)', 'Reference', 'Worker', 'Status'];
        const rows = filteredTransactions.map(t => [
            formatDate(t.timestamp),
            t.type.replace(/_/g, ' ').toUpperCase(),
            t.description,
            t.amount.toString(),
            t.reference || '-',
            t.workerName || '-',
            t.status.toUpperCase()
        ]);

        const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `SRMS_Transaction_Report_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="space-y-4 md:space-y-6 font-sans">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#003366] to-[#002244] rounded-xl md:rounded-2xl p-4 md:p-6 text-white relative overflow-hidden">
                {/* Indian Flag Colors */}
                <div className="absolute top-0 left-0 right-0 h-1.5 flex">
                    <div className="flex-1 bg-[#FF9933]"></div>
                    <div className="flex-1 bg-white"></div>
                    <div className="flex-1 bg-[#138808]"></div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 md:gap-4">
                        <div className="w-10 h-10 md:w-14 md:h-14 bg-white/10 rounded-xl flex items-center justify-center">
                            <FileText size={20} className="md:hidden text-[#FF9933]" />
                            <FileText size={28} className="hidden md:block text-[#FF9933]" />
                        </div>
                        <div>
                            <h1 className="text-xl md:text-2xl font-bold">Transaction History</h1>
                            <p className="text-blue-200 text-xs md:text-sm">Government Fund Report</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 md:gap-3">
                        <button
                            onClick={handleExportCSV}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 px-3 md:px-4 py-2 rounded-lg transition-colors text-sm"
                        >
                            <Download size={16} />
                            <span className="hidden sm:inline">Export</span> CSV
                        </button>
                        <button
                            onClick={handlePrint}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#FF9933] hover:bg-[#e68929] px-3 md:px-4 py-2 rounded-lg transition-colors font-medium text-sm"
                        >
                            <Printer size={16} />
                            Print
                        </button>
                    </div>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
                <div className="bg-white p-3 md:p-5 rounded-xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2 md:mb-3">
                        <div className="w-8 h-8 md:w-10 md:h-10 bg-green-100 text-green-600 rounded-lg flex items-center justify-center">
                            <ArrowDownLeft size={16} className="md:hidden" />
                            <ArrowDownLeft size={20} className="hidden md:block" />
                        </div>
                        <span className="text-[10px] md:text-xs text-gray-400">Received</span>
                    </div>
                    <p className="text-lg md:text-2xl font-bold text-gray-900">₹{stats.totalFundAdditions.toLocaleString()}</p>
                    <p className="text-xs md:text-sm text-green-600 mt-1">Fund Additions</p>
                </div>
                <div className="bg-white p-3 md:p-5 rounded-xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2 md:mb-3">
                        <div className="w-8 h-8 md:w-10 md:h-10 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center">
                            <ArrowUpRight size={16} className="md:hidden" />
                            <ArrowUpRight size={20} className="hidden md:block" />
                        </div>
                        <span className="text-[10px] md:text-xs text-gray-400">Paid</span>
                    </div>
                    <p className="text-lg md:text-2xl font-bold text-gray-900">₹{stats.totalWorkerPayments.toLocaleString()}</p>
                    <p className="text-xs md:text-sm text-orange-600 mt-1">Worker Payments</p>
                </div>
                <div className="bg-white p-3 md:p-5 rounded-xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2 md:mb-3">
                        <div className="w-8 h-8 md:w-10 md:h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center">
                            <Wallet size={16} className="md:hidden" />
                            <Wallet size={20} className="hidden md:block" />
                        </div>
                        <span className="text-[10px] md:text-xs text-gray-400">Balance</span>
                    </div>
                    <p className="text-lg md:text-2xl font-bold text-gray-900">₹{stats.currentBalance.toLocaleString()}</p>
                    <p className="text-xs md:text-sm text-blue-600 mt-1">Available</p>
                </div>
                <div className="bg-white p-3 md:p-5 rounded-xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-2 md:mb-3">
                        <div className="w-8 h-8 md:w-10 md:h-10 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center">
                            <BarChart3 size={16} className="md:hidden" />
                            <BarChart3 size={20} className="hidden md:block" />
                        </div>
                        <span className="text-[10px] md:text-xs text-gray-400">Total</span>
                    </div>
                    <p className="text-lg md:text-2xl font-bold text-gray-900">{stats.totalTransactions}</p>
                    <p className="text-xs md:text-sm text-purple-600 mt-1">Transactions</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 md:p-4">
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 md:gap-4">
                    <div className="hidden sm:flex items-center gap-2">
                        <Filter size={16} className="text-gray-400" />
                        <span className="text-sm font-medium text-gray-600">Filters:</span>
                    </div>

                    <div className="flex gap-2">
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value as FilterType)}
                            className="flex-1 sm:flex-none px-3 py-2 border border-gray-200 rounded-lg text-sm focus:border-blue-500 outline-none"
                        >
                            <option value="all">All Types</option>
                            <option value="fund_addition">Fund Additions</option>
                            <option value="worker_payment">Worker Payments</option>
                            <option value="fund_allocation">Allocations</option>
                        </select>

                        <select
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                            className="flex-1 sm:flex-none px-3 py-2 border border-gray-200 rounded-lg text-sm focus:border-blue-500 outline-none"
                        >
                            <option value="all">All Time</option>
                            <option value="today">Today</option>
                            <option value="week">This Week</option>
                            <option value="month">This Month</option>
                            <option value="year">This Year</option>
                        </select>
                    </div>

                    <div className="flex-1">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search transactions..."
                                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Transactions - Mobile Cards / Desktop Table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-4 md:px-6 py-3 md:py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 text-sm md:text-base">Transaction Records</h2>
                    <span className="text-xs md:text-sm text-gray-500">{filteredTransactions.length} transactions</span>
                </div>

                {filteredTransactions.length === 0 ? (
                    <div className="p-8 md:p-12 text-center">
                        <div className="w-12 h-12 md:w-16 md:h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <FileText size={24} className="md:hidden text-gray-400" />
                            <FileText size={32} className="hidden md:block text-gray-400" />
                        </div>
                        <h3 className="text-base md:text-lg font-medium text-gray-900 mb-2">No Transactions Yet</h3>
                        <p className="text-gray-500 text-sm">Transaction history will appear here once funds are added or payments are made.</p>
                    </div>
                ) : (
                    <>
                        {/* Mobile Card View */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {filteredTransactions.map((t) => (
                                <div key={t.id} className="p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                                                t.type === 'fund_addition' && "bg-green-100",
                                                t.type === 'worker_payment' && "bg-orange-100",
                                                t.type === 'fund_allocation' && "bg-blue-100"
                                            )}>
                                                {getTransactionIcon(t.type)}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-gray-900 capitalize">{t.type.replace(/_/g, ' ')}</p>
                                                <p className="text-xs text-gray-500 truncate">{t.description}</p>
                                            </div>
                                        </div>
                                        <div className="text-right flex-shrink-0">
                                            <p className={cn(
                                                "text-sm font-bold",
                                                t.type === 'fund_addition' ? "text-green-600" : "text-orange-600"
                                            )}>
                                                {t.type === 'fund_addition' ? '+' : '-'}₹{t.amount.toLocaleString()}
                                            </p>
                                            {getStatusBadge(t.status)}
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
                                        <span>{formatDate(t.timestamp)}</span>
                                        <code className="bg-gray-100 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                            {t.reference || '-'}
                                        </code>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop Table View */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-gray-50 text-left">
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date & Time</th>
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reference</th>
                                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredTransactions.map((t) => (
                                        <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-medium text-gray-900">{formatDate(t.timestamp)}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-lg flex items-center justify-center",
                                                        t.type === 'fund_addition' && "bg-green-100",
                                                        t.type === 'worker_payment' && "bg-orange-100",
                                                        t.type === 'fund_allocation' && "bg-blue-100"
                                                    )}>
                                                        {getTransactionIcon(t.type)}
                                                    </div>
                                                    <span className="text-sm capitalize">{t.type.replace(/_/g, ' ')}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm text-gray-900">{t.description}</p>
                                                {t.workerName && (
                                                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                        <User size={12} /> {t.workerName}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className={cn(
                                                    "text-sm font-bold",
                                                    t.type === 'fund_addition' ? "text-green-600" : "text-orange-600"
                                                )}>
                                                    {t.type === 'fund_addition' ? '+' : '-'}₹{t.amount.toLocaleString()}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono">
                                                    {t.reference || '-'}
                                                </code>
                                            </td>
                                            <td className="px-6 py-4">
                                                {getStatusBadge(t.status)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>

            {/* Footer */}
            <div className="bg-[#003366] text-white rounded-xl p-4 text-center text-sm">
                <p>SRMS Transaction Report • Generated on {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                <p className="text-blue-200 text-xs mt-1">This is an official government document. Unauthorized modification is prohibited.</p>
            </div>
        </div>
    );
}
