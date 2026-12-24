export type Role = 'admin' | 'manager' | 'catalog' | 'preparer'
export type Locale = 'de' | 'fr' | 'en'
export type Period = 'day' | 'week' | 'month'
export type Localized = Record<Locale, string>

export type OrderStatus =
  | 'pending_payment' | 'received' | 'preparing' | 'prepared' | 'ready' | 'collected'
  | 'handed_over' | 'on_the_way' | 'delivered' | 'delivery_failed' | 'cancelled'

/** The signed-in person. */
export interface Me { name: string; email: string; role: Role; locale: Locale }
export interface User { id: number; name: string; email: string; role: Role; active: boolean; locale: Locale }

export interface SalesStats {
  buckets: { key: string; current_cents: number; previous_cents: number }[]
  goal_cents: number | null
  by_category: { name: Localized | null; total_cents: number }[]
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
  collection_at: string | null
  /** Whether the courier has been ordered. Null for a pickup in the shop. */
  booked: boolean | null
  placed_at: string
}

export interface OrderDetail extends OrderRow {
  phone: string | null
  payment_status?: 'pending' | 'paid' | 'failed' | 'refunded'
  note: string | null
  address: { street: string; postal_code: string; city: string } | null
  items: { name: string; format: string | null; sku: string | null; quantity: number; storage: Storage | null; image_url: string | null }[]
  timeline: { status: OrderStatus; at: string; note: string | null }[]
  delivery: { tracking_number: string | null; tracking_url: string | null; label_url: string | null } | null
  delivery_proof: { type: string | null; url: string; signer_name: string | null; age_verified: boolean | null } | null
  feedback: { rating: number; issue: string | null; comment: string | null } | null
  /** What the API lets this person do next. */
  next_statuses: OrderStatus[]
}

export interface Page<T> { data: T[]; meta: { current_page: number; last_page: number; total: number; status_counts?: Partial<Record<OrderStatus, number>> } }

export interface SlotSummary { handed_over: number; delivered: number; failed: number; waiting: number }
export interface DeliveriesToday {
  morning: SlotSummary
  evening: SlotSummary
  proofs: { number: string; customer_name: string; at: string; type: string | null; url: string }[]
}

export type Storage = 'ambient' | 'fresh' | 'frozen'
export interface ProductImage { id: number; url: string; thumbnail_url: string }
export interface Product {
  id: number
  sku: string | null
  name: Localized
  description: Localized
  ingredients: Localized
  allergens: Localized
  storage_instructions: Localized
  format: string | null
  /** Net contents, from which the shop shows the price per kilo or litre. */
  content_amount: number | null
  content_unit: 'g' | 'ml' | null
  deposit_cents: number | null
  alcohol_percent: number | null
  producer: string | null
  origin: string | null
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
  /** Without a minimum age, such a product is held back from sale. */
  contains_alcohol: boolean
  /** Off when the shop has none left, for products whose stock is not counted. */
  available: boolean
  published: boolean
  images: ProductImage[]
}
export type ProductInput = Omit<Product, 'id' | 'images'>
export type ProductIssue = 'no_price' | 'out_of_stock' | 'no_category' | 'no_weight' | 'no_translation' | 'no_min_age'
export type ProductIssues = Record<ProductIssue, number>

export interface Category { id: number; slug: string; name: Localized; image_url: string | null; position: number; products_count: number }

export interface Withdrawal {
  id: number
  order_id: number | null
  order_number: string
  name: string
  email: string
  comment: string | null
  created_at: string
}
