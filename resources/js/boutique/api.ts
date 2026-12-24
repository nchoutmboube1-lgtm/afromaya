import { api } from '@shared/api';
import type { Paginated } from '@shared/types';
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

export { ApiError } from '@shared/api';

type Answer<T> = { data: T };
const unwrap = <T>(answer: Answer<T>) => answer.data;
const segment = encodeURIComponent;

export const getCategories = () => api.get<Answer<Category[]>>('/categories').then(unwrap);

export async function getProducts(filters: { category: string; q: string; page: number }): Promise<ProductPage> {
    const query = new URLSearchParams({ page: String(filters.page) });
    if (filters.category) query.set('category', filters.category);
    if (filters.q) query.set('q', filters.q);
    const { data, meta } = await api.get<Paginated<Product>>(`/products?${query}`);
    return { products: data, hasMore: meta.current_page < meta.last_page };
}

export const getProduct = (slug: string) => api.get<Answer<ProductDetail>>(`/products/${segment(slug)}`).then(unwrap);

export const getQuote = (cart: QuoteInput) => api.post<Answer<Quote>>('/cart/quote', cart).then(unwrap);

export const createOrder = (order: OrderInput) => api.post<Answer<OrderReceipt>>('/orders', order).then(unwrap);

export const getOrder = (number: string, token: string) =>
    api.get<Answer<OrderTracking>>(`/orders/${segment(number)}?${new URLSearchParams({ token })}`).then(unwrap);

export const sendFeedback = (number: string, token: string, feedback: FeedbackInput) =>
    api.post<unknown>(`/orders/${segment(number)}/feedback`, { token, ...feedback });

export const withdraw = (withdrawal: WithdrawalInput) =>
    api.post<Answer<{ received_at: string }>>('/withdrawals', withdrawal).then(unwrap);
