import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, getProduct } from '../api';
import { useCart } from '../cart';
import { AddToCart } from '../components/AddToCart';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { ProductImage } from '../components/ProductImage';
import { useTexts } from '../i18n';
import type { ProductDetail } from '../types';
import { useLoad } from '../useLoad';
import { usePageTitle } from '../usePageTitle';

function Gallery({ product }: { product: ProductDetail }) {
    const { t } = useTexts();
    const [shown, setShown] = useState(0);
    const image = product.images[shown];
    if (!image) return <ProductImage product={product} alt={product.name} />;

    return (
        <>
            <img key={image.url} src={image.url} alt={image.alt || product.name} />
            {product.images.length > 1 && (
                <div className="gallery">
                    {product.images.map((item, index) => (
                        <button
                            key={item.url}
                            type="button"
                            aria-pressed={index === shown}
                            aria-label={t.product.photo(index + 1)}
                            onClick={() => setShown(index)}
                        >
                            <img src={item.thumbnail_url} alt="" />
                        </button>
                    ))}
                </div>
            )}
        </>
    );
}

/** Informations obligatoires avant l'achat d'un aliment, quand la boutique les a saisies. */
function ProductFacts({ product }: { product: ProductDetail }) {
    const { t, lang } = useTexts();
    const labels = t.product.facts;
    const facts = [
        [labels.ingredients, product.ingredients],
        [labels.allergens, product.allergens],
        [labels.quantity, product.format],
        [labels.storage, product.storage_instructions],
        [labels.producer, product.producer],
        [labels.origin, product.origin],
        [
            labels.alcohol,
            product.alcohol_percent === null ? null : `${product.alcohol_percent.toLocaleString(lang)} % vol`,
        ],
    ].filter(([, value]) => value);
    if (facts.length === 0) return null;

    return (
        <section className="facts">
            <h2>{labels.title}</h2>
            <dl>
                {facts.map(([label, value]) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function ProductPage() {
    const { t, lang, price } = useTexts();
    const { slug = '' } = useParams();
    const { quantityOf } = useCart();
    const { data: product, error, retry } = useLoad(`${slug}|${lang}`, () => getProduct(slug));
    usePageTitle(product?.name);

    if (error) {
        const missing = error instanceof ApiError && error.status === 404;
        return (
            <div className="wrap">
                {missing ? (
                    <Notice>
                        {t.product.gone} <Link to="/">{t.home.showAll}</Link>
                    </Notice>
                ) : (
                    <Notice action={t.retry} onAction={retry}>
                        {t.product.loadError}
                    </Notice>
                )}
            </div>
        );
    }
    if (!product || product.slug !== slug) return <div className="wrap page-loading" aria-busy="true" />;

    return (
        <div className="wrap">
            <Link to="/" className="back">
                <Icon name="previous" />
                {t.product.back}
            </Link>
            <div className="product">
                <div className="product-stage">
                    <Gallery key={product.slug} product={product} />
                </div>
                <div>
                    <h1>{product.name}</h1>
                    {product.price_cents !== null && (
                        <div className="product-price">
                            <strong>{price(product.price_cents)}</strong>
                            <span>
                                {product.regular_price_cents !== null && (
                                    <>
                                        {t.product.instead(price(product.regular_price_cents))}
                                        <br />
                                    </>
                                )}
                                {[product.format, product.unit_price_label].filter(Boolean).join(', ')}
                                <br />
                                {t.product.tax}
                                {product.deposit_cents !== null && (
                                    <>
                                        <br />
                                        {t.product.deposit(price(product.deposit_cents))}
                                    </>
                                )}
                            </span>
                        </div>
                    )}
                    <div className="product-actions">
                        <AddToCart product={product} label={t.product.addLong} />
                        {quantityOf(product.slug) > 0 && (
                            <Link to="/warenkorb" className="button-outline">
                                {t.product.seeTicket}
                            </Link>
                        )}
                    </div>
                    {t.product.storage[product.storage] && (
                        <p className="product-note">{t.product.storage[product.storage]}</p>
                    )}
                    {product.min_age !== null && <p className="product-note">{t.product.age(product.min_age)}</p>}
                    {product.description && <p className="product-description">{product.description}</p>}
                </div>
            </div>
            <ProductFacts product={product} />
            {product.related.length > 0 && (
                <section className="related">
                    <h2>{t.product.related}</h2>
                    <div>
                        {product.related.slice(0, 3).map((item) => (
                            <Link key={item.slug} to={`/produkte/${item.slug}`}>
                                <ProductImage product={item} />
                                <span>
                                    <b>{item.name}</b>
                                    {[item.format, item.price_cents !== null && price(item.price_cents)]
                                        .filter(Boolean)
                                        .join(', ')}
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
