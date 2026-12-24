import type { Role } from './types'

export type Area = 'sales' | 'orders' | 'withdrawals' | 'preparation' | 'products' | 'categories' | 'team'

/** What each role sees. The API enforces the same rules; this only hides dead ends. */
const areas: Record<Role, Area[]> = {
  admin: ['sales', 'orders', 'withdrawals', 'preparation', 'products', 'categories', 'team'],
  manager: ['sales', 'orders', 'withdrawals', 'preparation', 'products', 'categories'],
  catalog: ['products', 'categories'],
  preparer: ['preparation'],
}

export const areasFor = (role: Role) => areas[role]
export const canSee = (role: Role, area: Area) => areas[role].includes(area)
export const homeFor = (role: Role) => `/${areas[role][0]}`
