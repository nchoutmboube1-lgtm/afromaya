import { Link } from 'react-router-dom';
import { useTexts } from '../i18n';
import type { Texts } from '../i18n/de';
import { usePageTitle } from '../usePageTitle';

/** Les textes légaux doivent être fournis par la boutique avant la mise en ligne. */
export function LegalPage({ page }: { page: Exclude<keyof Texts['legal'], 'missing'> }) {
    const { t } = useTexts();
    usePageTitle(t.legal[page]);
    return (
        <div className="wrap text-page">
            <h1>{t.legal[page]}</h1>
            <p>{t.legal.missing}</p>
        </div>
    );
}

export function NotFoundPage() {
    const { t } = useTexts();
    usePageTitle(t.notFound);
    return (
        <div className="wrap text-page">
            <h1>{t.notFound}</h1>
            <Link to="/" className="button">
                {t.toShop}
            </Link>
        </div>
    );
}
