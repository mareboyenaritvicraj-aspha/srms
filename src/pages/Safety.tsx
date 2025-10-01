import { Shield, HardHat, AlertTriangle, Phone, CheckCircle2, XCircle, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';

export function Safety() {
    const { t } = useLanguage();

    const safetyTips = [
        {
            title: t('safety.forCitizens'),
            icon: MapPin,
            color: "bg-blue-50 text-blue-600",
            tips: [
                t('safety.tip1'),
                t('safety.tip2'),
                t('safety.tip3'),
                t('safety.tip4'),
                t('safety.tip5')
            ]
        },
        {
            title: t('safety.forWorkers'),
            icon: HardHat,
            color: "bg-orange-50 text-orange-600",
            tips: [
                t('safety.worker1'),
                t('safety.worker2'),
                t('safety.worker3'),
                t('safety.worker4'),
                t('safety.worker5')
            ]
        }
    ];

    const emergencyContacts = [
        { name: t('safety.emergency'), number: "112", description: t('safety.emergencyDesc') },
        { name: t('safety.roadAccident'), number: "1073", description: t('safety.roadAccidentDesc') },
        { name: t('safety.ambulance'), number: "108", description: t('safety.ambulanceDesc') },
        { name: t('safety.srmsSupport'), number: "1800-XXX-XXXX", description: t('safety.srmsSupportDesc') }
    ];

    const dosAndDonts = {
        dos: [
            t('safety.do1'),
            t('safety.do2'),
            t('safety.do3'),
            t('safety.do4'),
            t('safety.do5')
        ],
        donts: [
            t('safety.dont1'),
            t('safety.dont2'),
            t('safety.dont3'),
            t('safety.dont4'),
            t('safety.dont5')
        ]
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Hero Section */}
            <div className="bg-gradient-to-br from-orange-600 to-red-600 text-white py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-sm font-medium mb-6">
                        <Shield size={16} />
                        {t('safety.safetyFirst')}
                    </div>
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
                        {t('safety.title')}
                    </h1>
                    <p className="text-xl text-orange-100 max-w-2xl mx-auto">
                        {t('safety.subtitle')}
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                {/* Safety Tips Grid */}
                <div className="grid md:grid-cols-2 gap-8 mb-16">
                    {safetyTips.map((section) => {
                        const Icon = section.icon;
                        return (
                            <div key={section.title} className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                                <div className={`p-6 ${section.color} border-b border-gray-100`}>
                                    <div className="flex items-center gap-3">
                                        <div className="p-3 bg-white rounded-xl shadow-sm">
                                            <Icon size={24} />
                                        </div>
                                        <h2 className="text-2xl font-bold text-gray-900">{section.title}</h2>
                                    </div>
                                </div>
                                <ul className="p-6 space-y-4">
                                    {section.tips.map((tip, idx) => (
                                        <li key={idx} className="flex items-start gap-3">
                                            <CheckCircle2 size={20} className="text-green-500 mt-0.5 flex-shrink-0" />
                                            <span className="text-gray-700">{tip}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        );
                    })}
                </div>

                {/* Do's and Don'ts */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 mb-16">
                    <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center flex items-center justify-center gap-2">
                        <AlertTriangle size={24} className="text-orange-500" />
                        {t('safety.dosAndDonts')}
                    </h2>
                    <div className="grid md:grid-cols-2 gap-8">
                        <div>
                            <h3 className="text-lg font-semibold text-green-700 mb-4 flex items-center gap-2">
                                <CheckCircle2 size={20} /> {t('safety.dos')}
                            </h3>
                            <ul className="space-y-3">
                                {dosAndDonts.dos.map((item, idx) => (
                                    <li key={idx} className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                                        <CheckCircle2 size={16} className="text-green-600" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold text-red-700 mb-4 flex items-center gap-2">
                                <XCircle size={20} /> {t('safety.donts')}
                            </h3>
                            <ul className="space-y-3">
                                {dosAndDonts.donts.map((item, idx) => (
                                    <li key={idx} className="flex items-center gap-3 p-3 bg-red-50 rounded-lg">
                                        <XCircle size={16} className="text-red-600" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Emergency Contacts */}
                <div className="bg-gradient-to-br from-red-600 to-orange-600 rounded-2xl p-8 text-white">
                    <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                        <Phone size={24} />
                        {t('safety.emergencyContacts')}
                    </h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {emergencyContacts.map((contact) => (
                            <div key={contact.name} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                                <p className="text-3xl font-bold mb-1">{contact.number}</p>
                                <p className="font-semibold">{contact.name}</p>
                                <p className="text-sm text-orange-100">{contact.description}</p>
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
