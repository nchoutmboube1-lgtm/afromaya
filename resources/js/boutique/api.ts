import type {
    Category,
    FeedbackInput,
    OrderInput,
    OrderReceipt,
    OrderTracking,
    Product,
    ProductDetail,
    ProductPage,
    Quote,
    QuoteInput,
    WithdrawalInput,
} from './types';

const BASE = '/api/v1';

let language = 'de';

/** Langue des noms, descriptions et messages renvoyés par l'API. */
export const setApiLanguage = (next: string) => {
    language = next;
};

export class ApiError extends Error {
    constructor(
        public status: number,
        /** Messages de validation renvoyés par Laravel, par champ. */
        public fields: Record<string, string[]> = {},
    ) {
        super(`Erreur ${status}`);
    }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(BASE + path, {
        ...init,
        headers: {
            Accept: 'application/json',
            'Accept-Language': language,
            ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
        throw new ApiError(response.status, body?.errors);
    }
    return body as T;
}

const post = <T>(path: string, data: unknown, signal?: AbortSignal) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(data), signal });

const unwrap = <T>(response: { data: T }) => response.data;

export const getCategories = (signal?: AbortSignal) =>
    request<{ data: Category[] }>('/categories', { signal }).then(unwrap);

export async function getProducts(
    filters: { category: string; q: string; page: number },
    signal?: AbortSignal,
): Promise<ProductPage> {
    const query = new URLSearchParams({ page: String(filters.page) });
    if (filters.category) query.set('category', filters.category);
    if (filters.q) query.set('q', filters.q);
    const response = await request<{
        data: Product[];
        meta?: { current_page: number; last_page: number };
    }>(`/products?${query}`, { signal });
    return {
        products: response.data,
        hasMore: response.meta ? response.meta.current_page < response.meta.last_page : false,
    };
}

export const getProduct = (slug: string, signal?: AbortSignal) =>
    request<{ data: ProductDetail }>(`/products/${encodeURIComponent(slug)}`, { signal }).then(unwrap);

export const getQuote = (cart: QuoteInput, signal?: AbortSignal) =>
    post<{ data: Quote }>('/cart/quote', cart, signal).then(unwrap);

export const createOrder = (order: OrderInput) =>
    post<{ data: OrderReceipt }>('/orders', order).then(unwrap);

export const getOrder = (number: string, token: string, signal?: AbortSignal) =>
    request<{ data: OrderTracking }>(
        `/orders/${encodeURIComponent(number)}?${new URLSearchParams({ token })}`,
        { signal },
    ).then(unwrap);

export const sendFeedback = (number: string, token: string, feedback: FeedbackInput) =>
    post<unknown>(`/orders/${encodeURIComponent(number)}/feedback`, { token, ...feedback });

export const withdraw = (withdrawal: WithdrawalInput) =>
    post<{ data: { received_at: string } }>('/withdrawals', withdrawal).then(unwrap);
