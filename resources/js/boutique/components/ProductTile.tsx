import { Link } from 'react-router-dom';
import { useTexts } from '../i18n';
import type { Product } from '../types';
import { AddToCart } from './AddToCart';
import { ProductImage } from './ProductImage';

export function ProductTile({ product }: { product: Product }) {
    const { t, price } = useTexts();
    return (
        <article className={`tile ${product.in_stock ? '' : 'is-out'}`}>
            <Link to={`/produkte/${product.slug}`} className="tile-link">
                <ProductImage product={product} />
                <h2>{product.name}</h2>
            </Link>
            <p>
                {product.format}
                {product.min_age !== null && ` (${product.min_age}+)`}
                {product.deposit_cents !== null && (
                    <>
                        <br />
                        {t.product.deposit(price(product.deposit_cents))}
                    </>
                )}
            </p>
            <div className="tile-action">
                <AddToCart product={product} label={t.product.add} />
            </div>
            <div className="shelf-price">
                <b>{product.price_cents === null ? '–' : price(product.price_cents)}</b>
                <span>
                    {product.regular_price_cents !== null && (
                        <>
                            {t.product.instead(price(product.regular_price_cents))}
                            <br />
                        </>
                    )}
                    {product.unit_price_label}
                </span>
            </div>
        </article>
    );
}
