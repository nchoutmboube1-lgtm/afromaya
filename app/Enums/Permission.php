<?php

namespace App\Enums;

enum Permission: string
{
    /** Sales figures, order totals and goals. */
    case ViewSales = 'sales.view';
    case ViewOrders = 'orders.view';
    /** Prepare parcels, book carriers and hand parcels over. */
    case PrepareOrders = 'orders.prepare';
    /** Cancel (and refund) orders. */
    case ManageOrders = 'orders.manage';
    case ManageCatalog = 'catalog.manage';
    case ManageUsers = 'users.manage';
}
