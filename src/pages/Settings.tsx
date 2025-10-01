import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { Bell, Moon, Shield, Sparkles, Check, ArrowLeft } from 'lucide-react';
import { cn } from '../lib/utils';
import { useLanguage } from '../lib/LanguageContext';

export function Settings() {
    const navigate = useNavigate();
    const { settings, updateSettings } = useAppStore();
    const { t } = useLanguage();
    const [savedKey, setSavedKey] = useState<string | null>(null);

    const toggle = (key: keyof typeof settings) => {
        updateSettings({ [key]: !settings[key] });
        setSavedKey(key);
        setTimeout(() => setSavedKey(null), 1500);
    };

    const settingsItems = [
        {
            key: 'notifications' as const,
            label: t('settings.notifications'),
            description: t('settings.notificationsDesc'),
            icon: Bell,
            iconBg: 'bg-blue-100 text-blue-600',
        },
        {
            key: 'darkMode' as const,
            label: t('settings.darkMode'),
            description: t('settings.darkModeDesc'),
            icon: Moon,
            iconBg: 'bg-purple-100 text-purple-600',
        },
        {
            key: 'publicProfile' as const,
            label: t('settings.publicProfile'),
            description: t('settings.publicProfileDesc'),
            icon: Shield,
            iconBg: 'bg-green-100 text-green-600',
        },
        {
            key: 'autoLocation' as const,
            label: t('settings.autoLocation'),
            description: t('settings.autoLocationDesc'),
            icon: Sparkles,
            iconBg: 'bg-amber-100 text-amber-600',
        },
    ];

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                {/* Header with Back Button */}
                <div className="mb-8">
                    <button
                        onClick={() => navigate(-1)}
                        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 transition-colors"
                    >
                        <ArrowLeft size={20} />
                        <span className="font-medium">{t('common.back')}</span>
                    </button>
                    <h1 className="text-2xl font-bold text-gray-900">{t('settings.title')}</h1>
                    <p className="text-gray-500 text-sm">{t('settings.subtitle')}</p>
                </div>

                <div className="space-y-4">
                    {settingsItems.map((item) => {
                        const Icon = item.icon;
                        const isEnabled = settings[item.key];
                        const justSaved = savedKey === item.key;

                        return (
                            <div
                                key={item.key}
                                className={cn(
                                    "flex items-center justify-between p-4 rounded-xl transition-all duration-300",
                                    justSaved ? "bg-green-50 border border-green-200" : "bg-gray-50"
                                )}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={cn("p-2 rounded-lg", item.iconBg)}>
                                        <Icon size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-medium text-gray-900 flex items-center gap-2">
                                            {item.label}
                                            {justSaved && (
                                                <span className="text-xs text-green-600 font-normal flex items-center gap-1">
                                                    <Check size={12} /> Saved
                                                </span>
                                            )}
                                        </h3>
                                        <p className="text-sm text-gray-500">{item.description}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => toggle(item.key)}
                                    className={cn(
                                        "w-12 h-6 rounded-full transition-colors relative",
                                        isEnabled ? 'bg-brand-600' : 'bg-gray-300'
                                    )}
                                >
                                    <div
                                        className={cn(
                                            "absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform shadow-sm",
                                            isEnabled ? 'translate-x-6' : ''
                                        )}
                                    />
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
