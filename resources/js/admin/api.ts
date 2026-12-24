import type {
  Category, DeliveriesToday, Localized, OrderDetail, OrderRow, OrderStatus, Page, Period,
  Product, ProductInput, ProductIssue, ProductIssues, SalesStats, User,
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

export type UserInput = Pick<User, 'name' | 'email' | 'role' | 'active'>

export const api = {
  me: () => data<User>(request('GET', '/me')),
  login: async (email: string, password: string) => {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' })
    return data<User>(request('POST', '/login', { email, password }))
  },
  resetPassword: async (input: { token: string; email: string; password: string; password_confirmation: string }) => {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' })
    return request('POST', '/auth/password/reset', input, '/api/v1')
  },
  logout: () => request<null>('POST', '/logout'),

  sales: (period: Period) => data<SalesStats>(request('GET', `/stats/sales${query({ period })}`)),
  setGoal: (period: Period, goal_cents: number) => request('PUT', '/stats/goal', { period, goal_cents }),
  deliveries: () => data<DeliveriesToday>(request('GET', '/deliveries/today')),

  orders: (f: { status?: string; q?: string; page?: number }) => request<Page<OrderRow>>('GET', `/orders${query(f)}`),
  order: (number: string) => data<OrderDetail>(request('GET', `/orders/${number}`)),
  moveOrder: (number: string, to: OrderStatus) => request('POST', `/orders/${number}/transition`, { to }),

  products: (f: { q?: string; category_id?: string; issue?: ProductIssue | ''; page?: number }) =>
    request<Page<Product>>('GET', `/products${query(f)}`),
  product: (id: string) => data<Product>(request('GET', `/products/${id}`)),
  productIssues: () => data<ProductIssues>(request('GET', '/products/issues')),
  saveProduct: (id: number | null, input: ProductInput) =>
    data<Product>(id ? request('PUT', `/products/${id}`, input) : request('POST', '/products', input)),
  deleteProduct: (id: number) => request('DELETE', `/products/${id}`),
  addProductImage: (id: number, f: File) => data<Product>(request('POST', `/products/${id}/images`, file('image', f))),
  deleteProductImage: (id: number, image: number) => request('DELETE', `/products/${id}/images/${image}`),
  orderProductImages: (id: number, ids: number[]) => request('PUT', `/products/${id}/images/order`, { ids }),

  categories: () => data<Category[]>(request('GET', '/categories')),
  saveCategory: (id: number | null, name: Localized) =>
    data<Category>(id ? request('PUT', `/categories/${id}`, { name }) : request('POST', '/categories', { name })),
  setCategoryImage: (id: number, f: File) => data<Category>(request('POST', `/categories/${id}/image`, file('image', f))),
  orderCategories: (ids: number[]) => request('PUT', '/categories/order', { ids }),
  deleteCategory: (id: number) => request('DELETE', `/categories/${id}`),

  users: () => data<User[]>(request('GET', '/users')),
  saveUser: (id: number | null, input: UserInput) =>
    data<User>(id ? request('PUT', `/users/${id}`, input) : request('POST', '/users', input)),
}
