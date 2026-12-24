export type OrderStatus =
    | 'pending_payment'
    | 'received'
    | 'preparing'
    | 'prepared'
    | 'handed_over'
    | 'on_the_way'
    | 'delivered'
    | 'ready'
    | 'collected'
    | 'delivery_failed'
    | 'cancelled';

export type Storage = 'ambient' | 'fresh' | 'frozen';

export type Role = 'admin' | 'manager' | 'catalog' | 'preparer';

export type Permission = 'sales.view' | 'orders.view' | 'orders.prepare' | 'orders.manage' | 'catalog.manage' | 'users.manage';

export interface Paginated<T> {
    data: T[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
}
