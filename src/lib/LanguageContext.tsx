import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { type Language, translations, LANGUAGES } from './translations';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string) => string;
    languages: typeof LANGUAGES;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function LanguageSelectionSplash({ onSelect }: { onSelect: (lang: Language) => void }) {
    const [hoveredLang, setHoveredLang] = useState<string | null>(null);

    const langEmojis: Record<string, string> = {
        en: '🇬🇧',
        hi: '🇮🇳',
        te: '🏛️',
        ta: '🏛️',
    };

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'linear-gradient(135deg, #001a33 0%, #003366 40%, #004d99 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        }}>
            {/* Subtle animated background circles */}
            <div style={{
                position: 'absolute', inset: 0, overflow: 'hidden', opacity: 0.08,
            }}>
                <div style={{
                    position: 'absolute', width: 600, height: 600, borderRadius: '50%',
                    border: '2px solid white', top: '-200px', right: '-100px',
                }} />
                <div style={{
                    position: 'absolute', width: 400, height: 400, borderRadius: '50%',
                    border: '2px solid white', bottom: '-150px', left: '-50px',
                }} />
            </div>

            <div style={{
                position: 'relative', textAlign: 'center', maxWidth: 500, width: '90%',
                animation: 'fadeInUp 0.6s ease-out',
            }}>
                {/* Logo */}
                <div style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 80, height: 80, borderRadius: 24,
                    background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)',
                    marginBottom: 24, border: '2px solid rgba(255,255,255,0.2)',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                }}>
                    <span style={{ fontSize: 36 }}>📍</span>
                </div>

                <h1 style={{
                    color: 'white', fontSize: 32, fontWeight: 900,
                    letterSpacing: '-0.02em', margin: '0 0 8px 0',
                }}>SRMS</h1>

                <p style={{
                    color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: 800,
                    textTransform: 'uppercase', letterSpacing: '0.3em', margin: '0 0 32px 0',
                }}>Smart Road Maintenance System</p>

                {/* Divider */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    gap: 12, marginBottom: 28,
                }}>
                    <div style={{ width: 40, height: 1, background: 'rgba(255,255,255,0.2)' }} />
                    <p style={{
                        color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: 600, margin: 0,
                    }}>Select Your Language / अपनी भाषा चुनें</p>
                    <div style={{ width: 40, height: 1, background: 'rgba(255,255,255,0.2)' }} />
                </div>

                {/* Language Cards */}
                <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12,
                }}>
                    {LANGUAGES.map((lang) => (
                        <button
                            key={lang.id}
                            onClick={() => onSelect(lang.id)}
                            onMouseEnter={() => setHoveredLang(lang.id)}
                            onMouseLeave={() => setHoveredLang(null)}
                            style={{
                                padding: '20px 16px',
                                borderRadius: 16,
                                border: '2px solid',
                                borderColor: hoveredLang === lang.id ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.15)',
                                background: hoveredLang === lang.id ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.06)',
                                cursor: 'pointer',
                                transition: 'all 0.3s ease',
                                transform: hoveredLang === lang.id ? 'translateY(-2px)' : 'none',
                                boxShadow: hoveredLang === lang.id ? '0 10px 40px rgba(0,0,0,0.3)' : 'none',
                                backdropFilter: 'blur(10px)',
                                display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 8,
                            }}
                        >
                            <span style={{ fontSize: 28 }}>{langEmojis[lang.id]}</span>
                            <span style={{
                                color: 'white', fontSize: 20, fontWeight: 800,
                            }}>{lang.nativeName}</span>
                            <span style={{
                                color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 600,
                                textTransform: 'uppercase', letterSpacing: '0.1em',
                            }}>{lang.name}</span>
                        </button>
                    ))}
                </div>

                {/* India flag accent */}
                <div style={{
                    display: 'flex', justifyContent: 'center', gap: 0, marginTop: 32,
                    borderRadius: 4, overflow: 'hidden',
                }}>
                    <div style={{ width: 40, height: 4, background: '#FF9933' }} />
                    <div style={{ width: 40, height: 4, background: 'white' }} />
                    <div style={{ width: 40, height: 4, background: '#138808' }} />
                </div>

                <p style={{
                    color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.2em', marginTop: 16,
                }}>Government of India • Ministry of Urban Development</p>
            </div>

            <style>{`
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
}

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<Language>(() => {
        const saved = localStorage.getItem('srms-language');
        return (saved as Language) || 'en';
    });

    // Track whether user has ever selected a language
    const [hasSelected, setHasSelected] = useState<boolean>(() => {
        return localStorage.getItem('srms-language') !== null;
    });

    const setLanguage = (lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('srms-language', lang);
        setHasSelected(true);
        document.documentElement.lang = lang;
    };

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    const t = (key: string): string => {
        return translations[language][key] || translations['en'][key] || key;
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t, languages: LANGUAGES }}>
            {!hasSelected && <LanguageSelectionSplash onSelect={setLanguage} />}
            {hasSelected && children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
