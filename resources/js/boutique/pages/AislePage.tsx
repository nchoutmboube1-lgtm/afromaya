import type { CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getCategories } from '../api';
import { ALL, aislePath } from '../components/AisleMenu';
import { Notice } from '../components/Notice';
import { ProductImage } from '../components/ProductImage';
import { ProductTile } from '../components/ProductTile';
import { useTexts } from '../i18n';
import { toneAt } from '../selection';
import type { Sort } from '../types';
import { useLoad } from '../useLoad';
import { usePageTitle } from '../usePageTitle';
import { useProducts } from '../useProducts';

const FRONT_SIZE = 5;
const longestWord = (text: string) => Math.max(...text.split(/[\s-]+/).map((word) => word.length));

/** Un rayon, tout le magasin ou les résultats d'une recherche. */
export function AislePage() {
    const { t, lang } = useTexts();
    const [params, setParams] = useSearchParams();
    const q = params.get('q') ?? '';
    const aisle = params.get('regal') ?? ALL;
    const sort = (params.get('sort') ?? '') as Sort;

    const categories = useLoad(`categories|${lang}`, getCategories);
    const list = useProducts(lang, aisle === ALL ? '' : aisle, q, sort);
    const position = categories.data?.findIndex((c) => c.slug === aisle) ?? -1;
    const title = q ? t.home.results(q) : (categories.data?.[position]?.name ?? t.home.all);
    usePageTitle(title);

    const firstLoad = list.status === 'loading' && list.products.length === 0;
    const entries = [{ slug: ALL, name: t.home.all }, ...(categories.data ?? [])];

    return (
        <>
            <div className={`banner tone-${toneAt(position + 1)}`}>
                <div className="wrap">
                    <h1 style={{ '--letters': Math.max(longestWord(title), 6) } as CSSProperties}>{title}</h1>
                </div>
                <div className="banner-front" key={`${aisle}|${q}`}>
                    {list.products.slice(0, FRONT_SIZE).map((product, i) => (
                        <span key={product.slug} style={{ '--i': i } as CSSProperties}>
                            <ProductImage product={product} eager />
                        </span>
                    ))}
                </div>
            </div>
            <div className="wrap">
                <div className="shelf-bar">
                    <nav className="aisles" aria-label={t.home.aisles}>
                        {entries.map(({ slug, name }) => (
                            <Link
                                key={slug}
                                to={aislePath(slug)}
                                className="pill"
                                aria-current={!q && slug === aisle ? 'page' : undefined}
                            >
                                {name}
                            </Link>
                        ))}
                    </nav>
                    <select
                        className="pill"
                        aria-label={t.home.sort}
                        value={sort}
                        onChange={(event) => {
                            const next = new URLSearchParams(params);
                            if (event.target.value) next.set('sort', event.target.value);
                            else next.delete('sort');
                            setParams(next, { replace: true });
                        }}
                    >
                        <option value="">{t.home.sortName}</option>
                        <option value="price_asc">{t.home.sortUp}</option>
                        <option value="price_desc">{t.home.sortDown}</option>
                    </select>
                </div>
                {list.status === 'error' && (
                    <Notice action={t.retry} onAction={list.retry}>
                        {t.home.loadError}
                    </Notice>
                )}
                {list.status === 'ready' && list.products.length === 0 && (
                    <Notice action={t.home.showAll} onAction={() => setParams({ regal: ALL })}>
                        {t.home.noResults}
                    </Notice>
                )}
                <div className="shelf" aria-busy={list.status === 'loading'}>
                    {firstLoad
                        ? Array.from({ length: 8 }, (_, i) => <div key={i} className="tile tile-loading" />)
                        : list.products.map((product, i) => (
                              <ProductTile key={product.slug} product={product} index={i} />
                          ))}
                </div>
                {list.hasMore && list.status !== 'error' && (
                    <button
                        type="button"
                        className="button more"
                        disabled={list.status === 'loading'}
                        onClick={list.loadMore}
                    >
                        {list.status === 'loading' ? t.home.loading : t.home.more}
                    </button>
                )}
            </div>
        </>
    );
}
