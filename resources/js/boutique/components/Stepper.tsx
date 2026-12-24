import { MAX_QUANTITY, useCart } from '../cart';
import { useTexts } from '../i18n';
import type { Product } from '../types';
import { Icon } from './Icon';

export function Stepper({ product }: { product: Product }) {
    const { t } = useTexts();
    const { quantityOf, setQuantity } = useCart();
    const quantity = quantityOf(product.slug);

    return (
        <div className="stepper">
            <button
                type="button"
                onClick={() => setQuantity(product, quantity - 1)}
                aria-label={t.product.less(product.name)}
            >
                <Icon name="minus" />
            </button>
            <b aria-live="polite">{quantity}</b>
            <button
                type="button"
                disabled={quantity >= MAX_QUANTITY || !product.in_stock}
                onClick={() => setQuantity(product, quantity + 1)}
                aria-label={t.product.more(product.name)}
            >
                <Icon name="plus" />
            </button>
        </div>
    );
}
