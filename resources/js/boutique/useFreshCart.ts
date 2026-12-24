import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getQuote } from './api';
import { toItems, useCart } from './cart';
import { useTexts } from './i18n';

/**
 * Relit les produits du ticket à chaque changement de langue et à chaque nouveau produit :
 * un article ajouté depuis une liste pas encore traduite arrive sinon dans l'ancienne langue.
 */
export function useFreshCart() {
    const { lang } = useTexts();
    const { lines, refresh } = useCart();
    // La caisse calcule déjà les prix et met le ticket à jour elle-même.
    const atCheckout = useLocation().pathname === '/kasse';
    const slugs = lines.map((line) => line.product.slug).join(' ');

    useEffect(() => {
        if (!slugs || atCheckout) return;
        let current = true;
        getQuote({ items: toItems(lines), delivery_option: null, address: null }).then(
            (quote) => {
                if (current) refresh(quote.items.map((item) => item.product));
            },
            () => {
                // Le ticket garde ce qu'il a ; la caisse redemande les prix de toute façon.
            },
        );
        return () => {
            current = false;
        };
        // Les quantités ne changent ni les noms ni les prix unitaires.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lang, slugs, atCheckout, refresh]);
}
