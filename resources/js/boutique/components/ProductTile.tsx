import { Link } from 'react-router-dom';
import { useTexts } from '../i18n';
import { tileTone } from '../selection';
import type { Product } from '../types';
import { AddToCart } from './AddToCart';
import { ProductImage } from './ProductImage';

export function ProductTile({ product, index }: { product: Product; index: number }) {
    const { t, price } = useTexts();
    const details = [
        product.format,
        product.unit_price_label,
        product.min_age !== null && t.product.fromAge(product.min_age),
        product.deposit_cents !== null && t.product.deposit(price(product.deposit_cents)),
    ].filter(Boolean);

    return (
        <article className={`tile tone-${tileTone(index)} ${product.in_stock ? '' : 'is-out'}`} data-fly-area="">
            <Link to={`/produkte/${product.slug}`} className="tile-link">
                <ProductImage product={product} />
                <h3>{product.name}</h3>
            </Link>
            {details.length > 0 && <p>{details.join(', ')}</p>}
            <div className="tile-action">
                {product.price_cents !== null && (
                    <span className="price">
                        <b>{price(product.price_cents)}</b>
                        {product.regular_price_cents !== null && (
                            <small>{t.product.instead(price(product.regular_price_cents))}</small>
                        )}
                    </span>
                )}
                <AddToCart product={product} label={t.product.add} />
            </div>
        </article>
    );
}
