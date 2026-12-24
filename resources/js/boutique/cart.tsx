import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { OrderItem, Product } from './types';

const STORAGE_KEY = 'boutique.panier';

export interface CartLine {
    product: Product;
    quantity: number;
}

interface Cart {
    lines: CartLine[];
    count: number;
    subtotal: number;
    quantityOf: (slug: string) => number;
    setQuantity: (product: Product, quantity: number) => void;
    /** Remplace noms, prix et stock par ceux que le serveur vient de renvoyer. */
    refresh: (products: Product[]) => void;
    clear: () => void;
}

const CartContext = createContext<Cart | null>(null);

function readStored(): CartLine[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
        if (!Array.isArray(stored)) return [];
        return stored.filter(
            (line): line is CartLine =>
                typeof line?.product?.slug === 'string' &&
                typeof line.product.price_cents === 'number' &&
                typeof line.product.max_quantity === 'number' &&
                Number.isInteger(line.quantity) &&
                line.quantity > 0,
        );
    } catch {
        return [];
    }
}

export const toItems = (lines: CartLine[]): OrderItem[] =>
    lines.map((line) => ({ product_slug: line.product.slug, quantity: line.quantity }));

export function CartProvider({ children }: { children: ReactNode }) {
    const [lines, setLines] = useState(readStored);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
        } catch {
            // Navigation privée ou stockage plein : le panier vit le temps de la page.
        }
    }, [lines]);

    const setQuantity = useCallback((product: Product, quantity: number) => {
        setLines((current) => {
            if (quantity <= 0) return current.filter((line) => line.product.slug !== product.slug);
            if (current.some((line) => line.product.slug === product.slug)) {
                // Le produit du ticket est à jour, celui de la page peut dater d'avant un changement de langue.
                return current.map((line) => (line.product.slug === product.slug ? { ...line, quantity } : line));
            }
            return [...current, { product, quantity }];
        });
    }, []);

    const refresh = useCallback((products: Product[]) => {
        const bySlug = new Map(products.map((product) => [product.slug, product]));
        setLines((current) =>
            current.map((line) => ({ ...line, product: bySlug.get(line.product.slug) ?? line.product })),
        );
    }, []);

    const clear = useCallback(() => setLines([]), []);

    const value = useMemo<Cart>(
        () => ({
            lines,
            count: lines.reduce((sum, line) => sum + line.quantity, 0),
            subtotal: lines.reduce((sum, line) => sum + (line.product.price_cents ?? 0) * line.quantity, 0),
            quantityOf: (slug) => lines.find((line) => line.product.slug === slug)?.quantity ?? 0,
            setQuantity,
            refresh,
            clear,
        }),
        [lines, setQuantity, refresh, clear],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): Cart {
    const cart = useContext(CartContext);
    if (!cart) throw new Error('useCart doit être utilisé dans CartProvider');
    return cart;
}
