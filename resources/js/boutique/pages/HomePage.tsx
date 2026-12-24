import { Link, useSearchParams } from 'react-router-dom';
import { getCategories } from '../api';
import { useCart } from '../cart';
import { Notice } from '../components/Notice';
import { ProductTile } from '../components/ProductTile';
import { Ticket } from '../components/Ticket';
import { useTexts } from '../i18n';
import type { Category } from '../types';
import { useLoad } from '../useLoad';
import { usePageTitle } from '../usePageTitle';
import { useProducts } from '../useProducts';

function Aisles({ categories, current }: { categories: Category[]; current: string }) {
    const { t } = useTexts();
    const total = categories.reduce((sum, category) => sum + category.products_count, 0);
    const entries = [{ slug: '', name: t.home.all, products_count: total, image_url: null }, ...categories];

    return (
        <nav className="aisles" aria-label={t.home.aisles}>
            {entries.map((category) => (
                <Link
                    key={category.slug}
                    to={category.slug ? `/?${new URLSearchParams({ regal: category.slug })}` : '/'}
                    aria-current={category.slug === current ? 'page' : undefined}
                >
                    {category.image_url && <img src={category.image_url} alt="" width="32" height="32" loading="lazy" />}
                    <span>{category.name}</span>
                    <span>{category.products_count}</span>
                </Link>
            ))}
        </nav>
    );
}

export function HomePage() {
    const { t, lang, price } = useTexts();
    const { count, subtotal } = useCart();
    const [params, setParams] = useSearchParams();
    const category = params.get('regal') ?? '';
    const q = params.get('q') ?? '';

    const categories = useLoad(`categories|${lang}`, getCategories);
    const list = useProducts(lang, category, q);
    const categoryName = categories.data?.find((c) => c.slug === category)?.name;
    const title = q ? t.home.results(q) : (categoryName ?? t.home.title);
    usePageTitle(q || category ? title : undefined);

    const firstLoad = list.status === 'loading' && list.products.length === 0;

    return (
        <>
            <div className="wrap store">
                <div className="aisles-slot">
                    {categories.data && <Aisles categories={categories.data} current={q ? '-' : category} />}
                </div>
                <div>
                    <h1>{title}</h1>
                    {list.status === 'error' && (
                        <Notice action={t.retry} onAction={list.retry}>
                            {t.home.loadError}
                        </Notice>
                    )}
                    {list.status === 'ready' && list.products.length === 0 && (
                        <Notice action={t.home.showAll} onAction={() => setParams({})}>
                            {t.home.noResults}
                        </Notice>
                    )}
                    <div className="shelf" aria-busy={list.status === 'loading'}>
                        {firstLoad
                            ? Array.from({ length: 8 }, (_, i) => <div key={i} className="tile tile-loading" />)
                            : list.products.map((product) => <ProductTile key={product.slug} product={product} />)}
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
                <aside className="ticket-column">
                    <Ticket>
                        <Link to="/kasse" className="button wide">
                            {t.ticket.checkout}
                        </Link>
                    </Ticket>
                </aside>
            </div>
            {count > 0 && (
                <div className="ticket-bar">
                    <span>
                        {t.ticket.items(count)}, <b>{price(subtotal)}</b>
                    </span>
                    <Link to="/warenkorb" className="button">
                        {t.nav.cart}
                    </Link>
                </div>
            )}
        </>
    );
}
