import { useState } from 'react';
import { Headphones, Phone, Mail, MapPin, Clock, MessageCircle, ChevronDown, ChevronUp, Send, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/LanguageContext';

export function Support() {
    const { t } = useLanguage();
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
    const [isSubmitted, setIsSubmitted] = useState(false);

    const contactInfo = [
        { icon: Phone, label: t('support.tollFree'), value: "1800-XXX-XXXX", subtext: t('support.available247') },
        { icon: Mail, label: t('support.emailSupport'), value: "support@srms.gov.in", subtext: t('support.response24h') },
        { icon: MapPin, label: t('support.headOffice'), value: t('support.ministry'), subtext: t('support.location') },
        { icon: Clock, label: t('support.officeHours'), value: t('support.timings'), subtext: t('support.exceptHolidays') }
    ];

    const faqs = [
        {
            question: t('support.faq1q'),
            answer: t('support.faq1a')
        },
        {
            question: t('support.faq2q'),
            answer: t('support.faq2a')
        },
        {
            question: t('support.faq3q'),
            answer: t('support.faq3a')
        },
        {
            question: t('support.faq4q'),
            answer: t('support.faq4a')
        },
        {
            question: t('support.faq5q'),
            answer: t('support.faq5a')
        },
        {
            question: t('support.faq6q'),
            answer: t('support.faq6a')
        }
    ];

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // Mock submission
        setTimeout(() => {
            setIsSubmitted(true);
            setFormData({ name: '', email: '', subject: '', message: '' });
        }, 1000);
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Hero Section */}
            <div className="bg-gradient-to-br from-teal-600 to-cyan-600 text-white py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-sm font-medium mb-6">
                        <Headphones size={16} />
                        {t('support.hereToHelp')}
                    </div>
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
                        {t('support.title')}
                    </h1>
                    <p className="text-xl text-teal-100 max-w-2xl mx-auto">
                        {t('support.subtitle')}
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                {/* Contact Info Cards */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
                    {contactInfo.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div key={item.label} className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 text-center hover:shadow-xl transition-shadow">
                                <div className="w-14 h-14 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Icon size={28} />
                                </div>
                                <p className="text-sm text-gray-500 mb-1">{item.label}</p>
                                <p className="text-lg font-bold text-gray-900">{item.value}</p>
                                <p className="text-xs text-gray-400 mt-1">{item.subtext}</p>
                            </div>
                        );
                    })}
                </div>

                <div className="grid lg:grid-cols-2 gap-12">
                    {/* FAQ Section */}
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <MessageCircle size={24} className="text-teal-600" />
                            {t('support.faq')}
                        </h2>
                        <div className="space-y-4">
                            {faqs.map((faq, idx) => (
                                <div key={idx} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                                    <button
                                        onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                        className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
                                    >
                                        <span className="font-medium text-gray-900">{faq.question}</span>
                                        {openFaq === idx ? (
                                            <ChevronUp size={20} className="text-gray-400" />
                                        ) : (
                                            <ChevronDown size={20} className="text-gray-400" />
                                        )}
                                    </button>
                                    {openFaq === idx && (
                                        <div className="px-6 pb-4 text-gray-600 border-t border-gray-100 pt-3">
                                            {faq.answer}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Contact Form */}
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <Send size={24} className="text-teal-600" />
                            {t('support.sendMessage')}
                        </h2>
                        {isSubmitted ? (
                            <div className="bg-green-50 border border-green-200 rounded-xl p-8 text-center">
                                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle size={32} className="text-green-600" />
                                </div>
                                <h3 className="text-xl font-bold text-green-800 mb-2">{t('support.messageSent')}</h3>
                                <p className="text-green-600">{t('support.getBack24h')}</p>
                                <button
                                    onClick={() => setIsSubmitted(false)}
                                    className="mt-4 text-teal-600 font-semibold hover:underline"
                                >
                                    {t('support.sendAnother')}
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 space-y-4">
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('support.yourName')}</label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                                            placeholder="John Doe"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">{t('form.email')}</label>
                                        <input
                                            type="email"
                                            required
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                                            placeholder="john@example.com"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('support.subject')}</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.subject}
                                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                                        placeholder="How can we help?"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('support.message')}</label>
                                    <textarea
                                        required
                                        rows={5}
                                        value={formData.message}
                                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none resize-none"
                                        placeholder="Describe your issue or question..."
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="w-full bg-teal-600 text-white py-3 rounded-lg font-semibold hover:bg-teal-700 transition-colors flex items-center justify-center gap-2"
                                >
                                    <Send size={18} />
                                    {t('support.sendBtn')}
                                </button>
                            </form>
                        )}
                    </div>
                </div>

                {/* Live Chat Banner */}
                <div className="mt-16 bg-gradient-to-r from-teal-600 to-cyan-600 rounded-2xl p-8 text-white text-center">
                    <h2 className="text-2xl font-bold mb-2">{t('support.needAssistance')}</h2>
                    <p className="text-teal-100 mb-6">{t('support.liveChatDesc')}</p>
                    <div className="inline-flex items-center gap-2 px-6 py-3 bg-white/20 rounded-lg backdrop-blur-sm border border-white/30">
                        <MessageCircle size={20} />
                        <span className="font-semibold">{t('support.liveChatNow')}</span>
                        <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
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
