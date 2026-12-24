import type {
  Category, DeliveriesToday, Localized, Me, OrderDetail, OrderRow, OrderStatus, Page, Period,
  Product, ProductInput, ProductIssue, ProductIssues, SalesStats, User, Withdrawal,
} from './types'

const BASE = '/api/v1/admin'

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string[]> = {}) {
    super(message)
  }
}

let onSignedOut: () => void = () => {}
export const whenSignedOut = (handler: () => void) => { onSignedOut = handler }

const csrfToken = () =>
  decodeURIComponent(document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.slice(11) ?? '')

async function request<T>(method: string, path: string, body?: unknown, base = BASE): Promise<T> {
  const isForm = body instanceof FormData
  const response = await fetch(base + path, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      // The API words its messages in this language.
      'Accept-Language': document.documentElement.lang,
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': csrfToken(),
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
  })
  const json = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && path !== '/login' && path !== '/me') onSignedOut()
    throw new ApiError(response.status, json?.message ?? '', json?.errors ?? {})
  }
  return json as T
}

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data)
const query = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}
const file = (name: string, f: File) => { const form = new FormData(); form.set(name, f); return form }

/** The API sends null for a missing translation, and forms need text. */
const localized = (value: Partial<Record<keyof Localized, string | null>> | null): Localized =>
  ({ de: value?.de ?? '', fr: value?.fr ?? '', en: value?.en ?? '' })
const toProduct = (p: Product): Product => ({
  ...p, name: localized(p.name), description: localized(p.description), ingredients: localized(p.ingredients),
  allergens: localized(p.allergens), storage_instructions: localized(p.storage_instructions),
})
const toCategory = (c: Category): Category => ({ ...c, name: localized(c.name) })
const toOrder = <T extends OrderRow>(o: T): T => ({ ...o, carrier: o.carrier ?? 'pickup' })
const toDetail = (o: OrderDetail): OrderDetail => ({
  ...toOrder(o), booked: Boolean(o.delivery?.tracking_number),
})
const pageOf = async <T>(p: Promise<Page<T>>, convert: (row: T) => T) => { const r = await p; return { ...r, data: r.data.map(convert) } }

export type AgeFilter = '' | 'none' | '16' | '18'
export type UserInput = Pick<User, 'name' | 'email' | 'role' | 'active'>

export const api = {
  me: () => data<Me>(request('GET', '/me')),
  login: async (email: string, password: string) => {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' })
    return data<Me>(request('POST', '/login', { email, password }))
  },
  resetPassword: async (input: { token: string; email: string; password: string; password_confirmation: string }) => {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' })
    return request('POST', '/auth/password/reset', input, '/api/v1')
  },
  forgotPassword: async (email: string) => {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' })
    return request('POST', '/auth/password/forgot', { email }, '/api/v1')
  },
  logout: () => request<null>('POST', '/logout'),

  sales: (period: Period) => data<SalesStats>(request('GET', `/stats/sales${query({ period })}`)),
  setGoal: (period: Period, goal_cents: number) => request('PUT', '/stats/goal', { period, goal_cents }),
  deliveries: () => data<DeliveriesToday>(request('GET', '/deliveries/today')),

  orders: (f: { status?: string; q?: string; page?: number }) => pageOf(request<Page<OrderRow>>('GET', `/orders${query(f)}`), toOrder),
  order: (number: string) => data<OrderDetail>(request('GET', `/orders/${number}`)).then(toDetail),
  moveOrder: (number: string, to: OrderStatus) => request('POST', `/orders/${number}/transition`, { to }),
  /** Orders the courier. This costs money once real carriers are connected. */
  bookDelivery: (number: string) => request('POST', `/orders/${number}/delivery`),
  withdrawals: async (page: number): Promise<Page<Withdrawal>> => {
    const { data: rows, current_page, last_page, total } = await request<{ data: Withdrawal[] } & Page<Withdrawal>['meta']>('GET', `/withdrawals${query({ page })}`)
    return { data: rows, meta: { current_page, last_page, total } }
  },

  products: (f: { q?: string; category_id?: string; issue?: ProductIssue | ''; min_age?: AgeFilter; page?: number }) =>
    pageOf(request<Page<Product>>('GET', `/products${query(f)}`), toProduct),
  product: (id: string) => data<Product>(request('GET', `/products/${id}`)).then(toProduct),
  productIssues: () => data<ProductIssues>(request('GET', '/products/issues')),
  saveProduct: (id: number | null, input: ProductInput) =>
    data<Product>(id ? request('PUT', `/products/${id}`, input) : request('POST', '/products', input)),
  deleteProduct: (id: number) => request('DELETE', `/products/${id}`),
  addProductImage: (id: number, f: File) => data<Product>(request('POST', `/products/${id}/images`, file('image', f))),
  deleteProductImage: (id: number, image: number) => request('DELETE', `/products/${id}/images/${image}`),
  orderProductImages: (id: number, ids: number[]) => request('PUT', `/products/${id}/images/order`, { ids }),

  categories: () => data<Category[]>(request('GET', '/categories')).then((rows) => rows.map(toCategory)),
  saveCategory: (id: number | null, name: Localized) =>
    data<Category>(id ? request('PUT', `/categories/${id}`, { name }) : request('POST', '/categories', { name })),
  setCategoryImage: (id: number, f: File) => data<Category>(request('POST', `/categories/${id}/image`, file('image', f))),
  orderCategories: (ids: number[]) => request('PUT', '/categories/order', { ids }),
  deleteCategory: (id: number) => request('DELETE', `/categories/${id}`),

  users: () => data<User[]>(request('GET', '/users')),
  saveUser: (id: number | null, input: UserInput) =>
    data<User>(id ? request('PUT', `/users/${id}`, input) : request('POST', '/users', input)),
}
