import { useState } from 'react';
import { useLanguage } from '../lib/LanguageContext';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
    const { language, setLanguage, languages } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);

    const currentLang = languages.find(l => l.id === language);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition-all",
                    compact ? "text-sm" : "text-base"
                )}
                aria-label="Select language"
            >
                <Globe size={compact ? 16 : 20} className="text-brand-600" />
                <span className="font-medium text-gray-700">
                    {currentLang?.nativeName}
                </span>
                <ChevronDown size={16} className={cn("text-gray-400 transition-transform", isOpen && "rotate-180")} />
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 z-50 animate-fade-in-up">
                        <div className="px-3 py-2 border-b border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                भाषा चुनें / Select Language
                            </p>
                        </div>
                        {languages.map((lang) => (
                            <button
                                key={lang.id}
                                onClick={() => {
                                    setLanguage(lang.id);
                                    setIsOpen(false);
                                }}
                                className={cn(
                                    "w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors text-left",
                                    language === lang.id && "bg-brand-50"
                                )}
                            >
                                <div>
                                    <p className={cn(
                                        "font-semibold",
                                        language === lang.id ? "text-brand-700" : "text-gray-900"
                                    )}>
                                        {lang.nativeName}
                                    </p>
                                    <p className="text-xs text-gray-500">{lang.name}</p>
                                </div>
                                {language === lang.id && (
                                    <Check size={18} className="text-brand-600" />
                                )}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
