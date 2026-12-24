import { Link } from 'react-router-dom';
import { getAllProducts, getCategories } from '../api';
import { ALL, aislePath } from '../components/AisleMenu';
import { Hero } from '../components/Hero';
import { MealBuilder } from '../components/MealBuilder';
import { Notice } from '../components/Notice';
import { ProductImage } from '../components/ProductImage';
import { ProductTile } from '../components/ProductTile';
import { useTexts } from '../i18n';
import { aisleFronts, canBuy, discoveries, pick, toneAt } from '../selection';
import { shop } from '../shop';
import type { Category, Product } from '../types';
import { useLoad } from '../useLoad';

const FRONT_SIZE = 3;
const DISCOVERIES = 8;

function AisleWall({ categories, products }: { categories: Category[]; products: Product[] }) {
    const { t } = useTexts();
    return (
        <section className="wrap">
            <h2 className="section-title">{t.home.aislesTitle}</h2>
            <div className="aisle-wall">
                {categories.map((category, i) => {
                    const chosen = pick(products, aisleFronts[category.slug] ?? []);
                    const rest = products.filter((p) => p.category?.slug === category.slug && !chosen.includes(p));
                    return (
                        <Link key={category.slug} to={aislePath(category.slug)} className={`aisle tone-${toneAt(i)}`}>
                            <h3>{category.name}</h3>
                            <span className="aisle-front">
                                {[...chosen, ...rest].slice(0, FRONT_SIZE).map((product) => (
                                    <ProductImage key={product.slug} product={product} />
                                ))}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}

/** Accueil : la vitrine du magasin. */
export function Showcase() {
    const { t, lang } = useTexts();
    const categories = useLoad(`categories|${lang}`, getCategories);
    const catalogue = useLoad(`catalogue|${lang}`, getAllProducts);
    const products = catalogue.data;

    if (catalogue.error || categories.error) {
        return (
            <div className="wrap plain-page">
                <h1>{t.home.title}</h1>
                <Notice
                    action={t.retry}
                    onAction={() => {
                        catalogue.retry();
                        categories.retry();
                    }}
                >
                    {t.home.loadError}
                </Notice>
            </div>
        );
    }
    if (!products) return <div className="hero tone-brown" aria-busy="true" />;

    const offers = products.filter((product) => product.regular_price_cents !== null && canBuy(product));
    const picks = pick(products, discoveries).filter((product) => canBuy(product) && !offers.includes(product));

    return (
        <>
            <Hero products={products} />
            <div className="zigzag" />
            {categories.data && <AisleWall categories={categories.data} products={products} />}
            <section className="wrap">
                <div className="section-title">
                    <h2>{t.home.discover}</h2>
                    <Link to={aislePath(ALL)} className="button">
                        {t.home.showAll}
                    </Link>
                </div>
                <div className="shelf">
                    {[...offers, ...picks].slice(0, DISCOVERIES).map((product, i) => (
                        <ProductTile key={product.slug} product={product} index={i} />
                    ))}
                </div>
            </section>
            <MealBuilder products={products} />
            <section className="services">
                <div className="tone-brown">
                    <h2>{t.home.store}</h2>
                    <p>
                        {shop.street}, {shop.city}
                        <br />
                        {t.footer.hours}
                    </p>
                    <a href={shop.map} target="_blank" rel="noreferrer">
                        {t.footer.map}
                    </a>
                </div>
                <div className="tone-gold">
                    <h2>{t.home.deliveryTitle}</h2>
                    <p>{t.home.delivery}</p>
                </div>
                <div className="tone-olive">
                    <h2>{t.home.paymentTitle}</h2>
                    <p>{t.home.payment}</p>
                </div>
            </section>
        </>
    );
}
