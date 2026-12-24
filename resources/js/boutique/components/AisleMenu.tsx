import { Link } from 'react-router-dom';
import { getCategories } from '../api';
import { useTexts } from '../i18n';
import { useLoad } from '../useLoad';
import { Notice } from './Notice';
import { Search } from './Search';

export const aislePath = (slug: string) => `/?${new URLSearchParams({ regal: slug })}`;
/** Valeur de `regal` qui montre tout le magasin. */
export const ALL = 'alles';

/** Tous les rayons en très grand, avec la recherche au-dessus. */
export function AisleMenu({ onNavigate }: { onNavigate: () => void }) {
    const { t, lang } = useTexts();
    const { data, error, retry } = useLoad(`categories|${lang}`, getCategories);

    return (
        <>
            <Search onSearch={onNavigate} />
            {Boolean(error) && (
                <Notice action={t.retry} onAction={retry}>
                    {t.home.loadError}
                </Notice>
            )}
            <nav aria-label={t.home.aisles}>
                <ul className="menu-aisles">
                    {data?.map((category) => (
                        <li key={category.slug}>
                            <Link to={aislePath(category.slug)} onClick={onNavigate}>
                                {category.name}
                                {'\u00a0'}
                                <small>{category.products_count}</small>
                            </Link>
                        </li>
                    ))}
                    <li>
                        <Link to={aislePath(ALL)} onClick={onNavigate}>
                            {t.home.all}
                        </Link>
                    </li>
                </ul>
            </nav>
            <Link to="/bestellung" className="menu-track" onClick={onNavigate}>
                {t.nav.track}
            </Link>
        </>
    );
}
