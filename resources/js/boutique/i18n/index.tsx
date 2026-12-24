import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setApiLanguage } from '../api';
import { de, type Texts } from './de';
import { en } from './en';
import { fr } from './fr';

const STORAGE_KEY = 'boutique.langue';

export const languages = { de: 'Deutsch', fr: 'Français', en: 'English' } as const;
export type Language = keyof typeof languages;

const texts: Record<Language, Texts> = { de, fr, en };
const locales: Record<Language, string> = { de: 'de-DE', fr: 'fr-FR', en: 'en-IE' };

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
    setApiLanguage(lang);
    return lang;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState(initialLanguage);

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    const value = useMemo<Translation>(() => {
        const money = new Intl.NumberFormat(locales[lang], { style: 'currency', currency: 'EUR' });
        const moment = new Intl.DateTimeFormat(locales[lang], {
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Berlin',
        });
        return {
            lang,
            t: texts[lang],
            price: (cents) => money.format(cents / 100),
            dateTime: (iso) => moment.format(new Date(iso)),
            setLang: (next) => {
                // Avant le rendu : les requêtes relancées partent déjà dans la nouvelle langue.
                setApiLanguage(next);
                try {
                    localStorage.setItem(STORAGE_KEY, next);
                } catch {
                    // Le choix vaut alors pour cette visite.
                }
                setLangState(next);
            },
        };
    }, [lang]);

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useTexts(): Translation {
    const value = useContext(LanguageContext);
    if (!value) throw new Error('useTexts doit être utilisé dans LanguageProvider');
    return value;
}
