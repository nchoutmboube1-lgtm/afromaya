import type { OrderStatus, Storage } from '@shared/types';

export interface Category {
    slug: string;
    name: string;
    products_count: number;
    image_url: string | null;
}

export interface Product {
    slug: string;
    name: string;
    format: string | null;
    price_cents: number | null;
    /** Prix habituel, seulement pendant une promotion. */
    regular_price_cents: number | null;
    unit_price_label: string | null;
    in_stock: boolean;
    max_quantity: number;
    image_url: string | null;
    thumbnail_url: string | null;
    category: Pick<Category, 'slug' | 'name'> | null;
    min_age: number | null;
    /** Consigne (Pfand), en plus du prix. */
    deposit_cents: number | null;
    storage: Storage;
}

export interface ProductDetail extends Product {
    description: string | null;
    ingredients: string | null;
    allergens: string | null;
    storage_instructions: string | null;
    producer: string | null;
    origin: string | null;
    alcohol_percent: number | null;
    images: { url: string; thumbnail_url: string; alt: string }[];
    related: Product[];
}

export type Sort = '' | 'price_asc' | 'price_desc';

export interface ProductPage {
    products: Product[];
    hasMore: boolean;
}

export interface DeliveryOption {
    code: string;
    name: string;
    description: string | null;
    /** `null` tant que le prix dépend d'une adresse manquante. */
    price_cents: number | null;
    needs_address: boolean;
    available: boolean;
    reason: string | null;
    collection_at: string | null;
}

export interface OrderItem {
    product_slug: string;
    quantity: number;
}

export interface Address {
    street: string;
    postal_code: string;
    city: string;
}

export interface QuoteInput {
    items: OrderItem[];
    delivery_option: string | null;
    address: Address | null;
}

export interface Quote {
    items: { product: Product; quantity: number; total_cents: number }[];
    subtotal_cents: number;
    deposit_cents: number;
    delivery_cents: number | null;
    total_cents: number;
    min_age: number | null;
    delivery_options: DeliveryOption[];
    problems: { product_slug: string | null; message: string }[];
}

export interface OrderInput {
    items: OrderItem[];
    delivery_option: string;
    customer: { name: string; email: string; phone: string };
    address: Address | null;
    age_confirmed: boolean;
    /** Le serveur refuse (409) si le total a changé depuis l'affichage. */
    expected_total_cents: number;
    /** Identifiant unique de cette commande : un double envoi n'en crée pas deux. */
    client_reference: string;
}

export interface OrderReceipt {
    number: string;
    tracking_token: string;
    payment_url: string | null;
}

export interface OrderTracking {
    number: string;
    status: OrderStatus;
    is_pickup: boolean;
    total_cents: number;
    timeline: { status: OrderStatus; at: string }[];
    feedback_given: boolean;
    payment_url: string | null;
    carrier_tracking_url: string | null;
}

export interface FeedbackInput {
    rating: number;
    issue: 'problem' | null;
    comment: string;
}

export interface WithdrawalInput {
    name: string;
    order_number: string;
    email: string;
    comment: string | null;
}
