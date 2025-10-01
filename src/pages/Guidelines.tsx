import { FileText, Scale, Building2, ClipboardList, CheckCircle, AlertCircle, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';

export function Guidelines() {
    const { t } = useLanguage();
    const policies = [
        {
            title: t('guidelines.roadMaintenance'),
            icon: ClipboardList,
            description: t('guidelines.ircGuidelines'),
            items: [
                t('guidelines.road1'),
                t('guidelines.road2'),
                t('guidelines.road3'),
                t('guidelines.road4'),
                t('guidelines.road5')
            ]
        },
        {
            title: t('guidelines.reportingProcedures'),
            icon: FileText,
            description: t('guidelines.sopDescription'),
            items: [
                t('guidelines.report1'),
                t('guidelines.report2'),
                t('guidelines.report3'),
                t('guidelines.report4'),
                t('guidelines.report5')
            ]
        },
        {
            title: t('guidelines.workerCompensation'),
            icon: Building2,
            description: t('guidelines.paymentStructure'),
            items: [
                t('guidelines.worker1'),
                t('guidelines.worker2'),
                t('guidelines.worker3'),
                t('guidelines.worker4'),
                t('guidelines.worker5')
            ]
        }
    ];

    const legalFramework = [
        { title: t('guidelines.motorVehiclesAct'), desc: t('guidelines.motorVehiclesDesc') },
        { title: t('guidelines.ircStandard'), desc: t('guidelines.ircStandardDesc') },
        { title: t('guidelines.nhaiGuidelines'), desc: t('guidelines.nhaiGuidelinesDesc') },
        { title: t('guidelines.pwdRegulations'), desc: t('guidelines.pwdRegulationsDesc') }
    ];

    const escalationMatrix = [
        { level: t('guidelines.level1'), time: t('guidelines.time1'), authority: t('guidelines.authority1'), action: t('guidelines.action1') },
        { level: t('guidelines.level2'), time: t('guidelines.time2'), authority: t('guidelines.authority2'), action: t('guidelines.action2') },
        { level: t('guidelines.level3'), time: t('guidelines.time3'), authority: t('guidelines.authority3'), action: t('guidelines.action3') },
        { level: t('guidelines.level4'), time: t('guidelines.time4'), authority: t('guidelines.authority4'), action: t('guidelines.action4') }
    ];

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Hero Section */}
            <div className="bg-gradient-to-br from-indigo-700 to-purple-700 text-white py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-sm font-medium mb-6">
                        <Scale size={16} />
                        {t('guidelines.officialDoc')}
                    </div>
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
                        {t('guidelines.title')}
                    </h1>
                    <p className="text-xl text-indigo-100 max-w-2xl mx-auto">
                        {t('guidelines.subtitle')}
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                {/* Main Policies */}
                <div className="space-y-8 mb-16">
                    {policies.map((policy) => {
                        const Icon = policy.icon;
                        return (
                            <div key={policy.title} className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                                <div className="p-6 bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-gray-100">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-white rounded-xl shadow-sm text-indigo-600">
                                            <Icon size={28} />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-bold text-gray-900">{policy.title}</h2>
                                            <p className="text-sm text-gray-500">{policy.description}</p>
                                        </div>
                                    </div>
                                </div>
                                <ul className="p-6 space-y-3">
                                    {policy.items.map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-3">
                                            <CheckCircle size={18} className="text-green-500 mt-0.5 flex-shrink-0" />
                                            <span className="text-gray-700">{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        );
                    })}
                </div>

                {/* Escalation Matrix */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 mb-16">
                    <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <AlertCircle size={24} className="text-orange-500" />
                        {t('guidelines.escalationMatrix')}
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gray-50">
                                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 rounded-tl-lg">{t('guidelines.levelHeader')}</th>
                                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">{t('guidelines.timeframeHeader')}</th>
                                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">{t('guidelines.authorityHeader')}</th>
                                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 rounded-tr-lg">{t('guidelines.actionHeader')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {escalationMatrix.map((row) => (
                                    <tr key={row.level} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-4 py-4 font-semibold text-indigo-600">{row.level}</td>
                                        <td className="px-4 py-4 text-gray-600">{row.time}</td>
                                        <td className="px-4 py-4 text-gray-800 font-medium">{row.authority}</td>
                                        <td className="px-4 py-4 text-gray-600">{row.action}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Legal Framework */}
                <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-8 text-white">
                    <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                        <BookOpen size={24} />
                        {t('guidelines.legalFramework')}
                    </h2>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {legalFramework.map((item) => (
                            <div key={item.title} className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:bg-white/10 transition-colors">
                                <p className="font-semibold text-lg">{item.title}</p>
                                <p className="text-sm text-slate-300">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Back to Home */}
                <div className="text-center mt-12">
                    <Link to="/" className="inline-flex items-center gap-2 text-brand-600 hover:text-brand-700 font-semibold">
                        ← {t('common.backToHome')}
                    </Link>
                </div>
            </div>
        </div>
    );
}
