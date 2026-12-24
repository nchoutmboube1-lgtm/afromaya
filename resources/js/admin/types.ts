export type Role = 'admin' | 'manager' | 'catalog' | 'preparer'
export type Locale = 'de' | 'fr' | 'en'
export type Period = 'day' | 'week' | 'month'
export type Localized = Record<Locale, string>

export type OrderStatus =
  | 'pending_payment' | 'received' | 'preparing' | 'prepared' | 'ready' | 'collected'
  | 'handed_over' | 'on_the_way' | 'delivered' | 'delivery_failed' | 'cancelled'

export interface User { id: number; name: string; email: string; role: Role; active: boolean; locale: Locale }

export interface SalesStats {
  buckets: { key: string; current_cents: number; previous_cents: number }[]
  goal_cents: number
  by_category: { name: Localized; total_cents: number }[]
}

export interface OrderRow {
  number: string
  customer_name: string
  district: string | null
  /** Absent for the preparer role, which does not see amounts. */
  total_cents?: number
  status: OrderStatus
  items_count: number
  flags: ('frozen' | 'alcohol')[]
  pickup_slot: 'morning' | 'evening' | null
  carrier: 'uber_direct' | 'dhl' | 'pickup'
  placed_at: string
}

export interface OrderDetail extends OrderRow {
  phone: string | null
  address: { street: string; postal_code: string; city: string } | null
  items: { id: number; name: Localized; quantity: number; storage: Storage; min_age: number | null }[]
  timeline: { status: OrderStatus; at: string }[]
  delivery_proof: string | null
}

export interface Page<T> { data: T[]; meta: { current_page: number; last_page: number; total: number; status_counts?: Partial<Record<OrderStatus, number>> } }

export interface SlotSummary { handed_over: number; delivered: number; failed: number; waiting: number }
export interface DeliveriesToday {
  morning: SlotSummary
  evening: SlotSummary
  proofs: { number: string; customer_name: string; at: string; text: string }[]
}

export type Storage = 'ambient' | 'fresh' | 'frozen'
export interface ProductImage { id: number; url: string }
export interface Product {
  id: number
  sku: string | null
  name: Localized
  description: Localized
  category_id: number | null
  price_cents: number | null
  stock: number | null
  low_stock_threshold: number | null
  weight_g: number | null
  length_mm: number | null
  width_mm: number | null
  height_mm: number | null
  storage: Storage
  min_age: number | null
  published: boolean
  images: ProductImage[]
}
export type ProductInput = Omit<Product, 'id' | 'images'>
export type ProductIssue = 'no_price' | 'out_of_stock' | 'no_category' | 'no_weight' | 'no_translation'
export type ProductIssues = Record<ProductIssue, number>

export interface Category { id: number; name: Localized; image_url: string | null; position: number; products_count: number }
