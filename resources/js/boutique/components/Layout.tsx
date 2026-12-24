import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getQuote } from '../api';
import { toItems, useCart } from '../cart';
import { languages, useTexts, type Language } from '../i18n';
import { shop } from '../shop';
import { Icon } from './Icon';

const SEARCH_DELAY_MS = 300;

function Search() {
    const { t } = useTexts();
    const [params] = useSearchParams();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const applied = pathname === '/' ? (params.get('q') ?? '') : '';
    const [text, setText] = useState(applied);
    const timer = useRef<number>(undefined);

    // Le bouton « tout afficher » ou « retour » change la recherche sans passer par le champ.
    useEffect(() => setText((current) => (current.trim() === applied ? current : applied)), [applied]);
    // Quitter la page annule une recherche encore en attente.
    useEffect(() => () => clearTimeout(timer.current), [pathname]);

    function apply(value: string) {
        clearTimeout(timer.current);
        const q = value.trim();
        if (q === applied) return;
        navigate(q ? `/?${new URLSearchParams({ q })}` : '/', { replace: pathname === '/' });
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        apply(text);
    }

    return (
        <form className="search" role="search" onSubmit={submit}>
            <Icon name="search" />
            <label htmlFor="search" className="visually-hidden">
                {t.nav.search}
            </label>
            <input
                id="search"
                type="search"
                value={text}
                placeholder={t.nav.searchHint}
                onChange={(event) => {
                    const { value } = event.target;
                    setText(value);
                    clearTimeout(timer.current);
                    timer.current = window.setTimeout(() => apply(value), SEARCH_DELAY_MS);
                }}
            />
        </form>
    );
}

function LanguagePicker() {
    const { lang, setLang, t } = useTexts();
    const { lines, refresh } = useCart();

    async function choose(next: Language) {
        setLang(next);
        if (lines.length === 0) return;
        try {
            const quote = await getQuote({ items: toItems(lines), delivery_option: null, address: null });
            refresh(quote.items.map((item) => item.product));
        } catch {
            // Les noms du ticket restent dans l'ancienne langue jusqu'à la caisse.
        }
    }

    return (
        <div className="languages" role="group" aria-label={t.nav.language}>
            {(Object.keys(languages) as Language[]).map((code) => (
                <button
                    key={code}
                    type="button"
                    lang={code}
                    aria-pressed={code === lang}
                    aria-label={languages[code]}
                    onClick={() => choose(code)}
                >
                    {code.toUpperCase()}
                </button>
            ))}
        </div>
    );
}

export function Layout() {
    const { t } = useTexts();
    const { count } = useCart();
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <div className="shop">
            <a href="#content" className="skip-link">
                {t.nav.skip}
            </a>
            <header className="site-header">
                <div className="wrap">
                    <Link to="/" className="brand">
                        <img src={shop.medallion} alt="" width="54" height="54" />
                        {shop.name}
                    </Link>
                    <Search />
                    <LanguagePicker />
                    <Link to="/bestellung" className="header-link">
                        {t.nav.track}
                    </Link>
                    <Link to="/warenkorb" className="cart-link" aria-label={`${t.nav.cart}, ${t.ticket.items(count)}`}>
                        <Icon name="bag" />
                        <span key={count}>{count}</span>
                    </Link>
                </div>
            </header>
            <main id="content" tabIndex={-1}>
                <Outlet />
            </main>
            <footer className="site-footer">
                <div className="wrap">
                    <img src={shop.logo} alt={`${t.footer.logo} ${shop.name}`} width="130" height="170" loading="lazy" />
                    <div>
                        <b>{shop.company}</b>
                        <p>
                            {shop.street}, {shop.city}
                            <br />
                            {t.footer.hours}
                            <br />
                            <a href={shop.map} target="_blank" rel="noreferrer">
                                {t.footer.map}
                            </a>
                        </p>
                    </div>
                    <div>
                        <b>{t.footer.contact}</b>
                        <p>
                            <a href={`tel:${shop.phone.replace(/\s/g, '')}`}>{shop.phone}</a>
                            <br />
                            <a href={`https://wa.me/${shop.whatsapp.replace(/\D/g, '')}`}>WhatsApp {shop.whatsapp}</a>
                            <br />
                            <a href={`mailto:${shop.email}`}>{shop.email}</a>
                        </p>
                    </div>
                    <nav aria-label={t.footer.legal}>
                        <Link to="/impressum">{t.legal.impressum}</Link>
                        <Link to="/agb">{t.legal.agb}</Link>
                        <Link to="/widerruf">{t.legal.widerruf}</Link>
                        <Link to="/datenschutz">{t.legal.datenschutz}</Link>
                        <Link to="/gewaehrleistung">{t.legal.gewaehrleistung}</Link>
                        <Link to="/widerrufen" className="button-outline">
                            {t.withdrawal.title}
                        </Link>
                    </nav>
                </div>
            </footer>
        </div>
    );
}
