import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setApiLocale, type Locale } from '@shared/api';
import { formatCents, formatDateTime } from '@shared/format';
import { de, type Texts } from './de';
import { en } from './en';
import { fr } from './fr';

const STORAGE_KEY = 'boutique.langue';

export type Language = Locale;
export const languages: Record<Language, string> = { de: 'Deutsch', fr: 'Français', en: 'English' };

const texts: Record<Language, Texts> = { de, fr, en };

interface Translation {
    lang: Language;
    setLang: (lang: Language) => void;
    t: Texts;
    price: (cents: number) => string;
    dateTime: (iso: string) => string;
}

const LanguageContext = createContext<Translation | null>(null);

/** L'allemand est la langue principale : les autres ne s'affichent que sur choix du client. */
function initialLanguage(): Language {
    let stored: string | null = null;
    try {
        stored = localStorage.getItem(STORAGE_KEY);
    } catch {
        // Stockage refusé : on garde l'allemand.
    }
    const lang = stored && stored in languages ? (stored as Language) : 'de';
    setApiLocale(lang);
    return lang;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState(initialLanguage);

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    const value = useMemo<Translation>(
        () => ({
            lang,
            t: texts[lang],
            price: (cents) => formatCents(cents, lang),
            dateTime: (iso) => formatDateTime(iso, lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' }),
            setLang: (next) => {
                // Avant le rendu : les requêtes relancées partent déjà dans la nouvelle langue.
                setApiLocale(next);
                try {
                    localStorage.setItem(STORAGE_KEY, next);
                } catch {
                    // Le choix vaut alors pour cette visite.
                }
                setLangState(next);
            },
        }),
        [lang],
    );

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useTexts(): Translation {
    const value = useContext(LanguageContext);
    if (!value) throw new Error('useTexts doit être utilisé dans LanguageProvider');
    return value;
}
