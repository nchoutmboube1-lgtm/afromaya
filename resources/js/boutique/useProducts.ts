import { useCallback, useEffect, useState } from 'react';
import { getProducts } from './api';
import type { Product, Sort } from './types';

interface State {
    products: Product[];
    page: number;
    hasMore: boolean;
    status: 'loading' | 'ready' | 'error';
}

/** Produits d'un rayon ou d'une recherche, chargés page par page. */
export function useProducts(lang: string, category: string, q: string, sort: Sort) {
    const [state, setState] = useState<State>({ products: [], page: 0, hasMore: false, status: 'loading' });
    const [wanted, setWanted] = useState({ page: 1, attempt: 0 });
    const filters = `${lang}|${category}|${q}|${sort}`;
    const [loadedFilters, setLoadedFilters] = useState(filters);

    if (filters !== loadedFilters) {
        // Nouveau rayon : on repart à la première page, sans vider l'écran pendant le chargement.
        setLoadedFilters(filters);
        setWanted({ page: 1, attempt: 0 });
    }

    useEffect(() => {
        let current = true;
        setState((previous) => ({ ...previous, status: 'loading' }));
        getProducts({ category, q, sort, page: wanted.page }).then(
            (result) => {
                if (!current) return;
                setState((previous) => ({
                    products: wanted.page === 1 ? result.products : [...previous.products, ...result.products],
                    page: wanted.page,
                    hasMore: result.hasMore,
                    status: 'ready',
                }));
            },
            () => {
                if (!current) return;
                setState((previous) => ({
                    ...previous,
                    products: wanted.page === 1 ? [] : previous.products,
                    status: 'error',
                }));
            },
        );
        return () => {
            current = false;
        };
    }, [lang, category, q, sort, wanted]);

    const loadMore = useCallback(() => setWanted({ page: state.page + 1, attempt: 0 }), [state.page]);
    const retry = useCallback(() => setWanted((w) => ({ ...w, attempt: w.attempt + 1 })), []);
    return { ...state, loadMore, retry };
}
