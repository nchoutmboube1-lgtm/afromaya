import { useCart } from '../cart';
import { flyToCart } from '../flyToCart';
import { useTexts } from '../i18n';
import type { Product } from '../types';
import { Stepper } from './Stepper';

/**
 * Bouton d'ajout, remplacé par le réglage de quantité une fois le produit sur le ticket.
 * La photo qui vole est `[data-fly]`, dans le bloc `[data-fly-area]` autour du bouton.
 */
export function AddToCart({ product, label }: { product: Product; label: string }) {
    const { t } = useTexts();
    const { quantityOf, setQuantity } = useCart();

    if (quantityOf(product.slug) > 0) return <Stepper product={product} />;
    if (product.price_cents === null) return <span className="unavailable">{t.product.noPrice}</span>;
    if (!product.in_stock) return <span className="unavailable">{t.product.outOfStock}</span>;
    return (
        <button
            type="button"
            className="button"
            onClick={(event) => {
                flyToCart(event.currentTarget.closest('[data-fly-area]')?.querySelector('[data-fly]'));
                setQuantity(product, 1);
            }}
            aria-label={t.product.addNamed(product.name)}
        >
            {label}
        </button>
    );
}
