import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useCart } from '../cart';
import { languages, useTexts, type Language } from '../i18n';
import { shop } from '../shop';
import { useFreshCart } from '../useFreshCart';
import { AisleMenu } from './AisleMenu';
import { Drawer } from './Drawer';
import { Icon } from './Icon';
import { Search } from './Search';
import { Ticket } from './Ticket';

function LanguagePicker() {
    const { lang, setLang, t } = useTexts();

    return (
        <div className="languages" role="group" aria-label={t.nav.language}>
            {(Object.keys(languages) as Language[]).map((code) => (
                <button
                    key={code}
                    type="button"
                    lang={code}
                    aria-pressed={code === lang}
                    aria-label={languages[code]}
                    onClick={() => setLang(code)}
                >
                    {code.toUpperCase()}
                </button>
            ))}
        </div>
    );
}

export function Layout() {
    const { t } = useTexts();
    const { count, lines } = useCart();
    const { pathname, search } = useLocation();
    const [panel, setPanel] = useState<'menu' | 'cart' | null>(null);
    const aisle = new URLSearchParams(search).get('regal');
    const close = () => setPanel(null);
    useFreshCart();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname, aisle]);
    // Le retour du navigateur change la page sous le panneau.
    useEffect(close, [pathname, search]);

    return (
        <div className="shop">
            <a href="#content" className="skip-link">
                {t.nav.skip}
            </a>
            <header className="site-header">
                <div className="header-start">
                    <button type="button" className="pill" aria-haspopup="dialog" onClick={() => setPanel('menu')}>
                        {t.home.aisles}
                    </button>
                    <Search live />
                </div>
                <Link to="/" className="pill brand">
                    <img src={shop.medallion} alt="" width="48" height="48" />
                    <span>{shop.name}</span>
                </Link>
                <div className="header-end">
                    <LanguagePicker />
                    <button
                        type="button"
                        id="cart-button"
                        className="pill cart-button"
                        aria-haspopup="dialog"
                        aria-label={`${t.nav.cart}, ${t.ticket.items(count)}`}
                        onClick={() => setPanel('cart')}
                    >
                        <Icon name="bag" />
                        <span key={count}>{count}</span>
                    </button>
                </div>
            </header>
            <Drawer side="left" label={t.home.aisles} open={panel === 'menu'} onClose={close}>
                <AisleMenu onNavigate={close} />
            </Drawer>
            <Drawer side="right" label={t.ticket.title} open={panel === 'cart'} onClose={close}>
                <Ticket>
                    <Link to="/kasse" className="button wide" onClick={close}>
                        {t.ticket.checkout}
                    </Link>
                </Ticket>
                {lines.length > 0 && (
                    <Link to="/warenkorb" className="drawer-link" onClick={close}>
                        {t.nav.cartPage}
                    </Link>
                )}
            </Drawer>
            <main id="content" tabIndex={-1}>
                <Outlet />
            </main>
            <footer className="site-footer">
                <div className="zigzag" />
                <div className="wrap">
                    <img src={shop.logo} alt={`${t.footer.logo} ${shop.name}`} width="110" height="144" loading="lazy" />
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
                            <br />
                            <Link to="/bestellung">{t.nav.track}</Link>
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
                <p className="footer-name" aria-hidden="true">
                    {shop.name}
                </p>
            </footer>
        </div>
    );
}
