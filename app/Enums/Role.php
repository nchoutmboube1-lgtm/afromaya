<?php

namespace App\Enums;

enum Role: string
{
    case Admin = 'admin';
    case Manager = 'manager';
    case Catalog = 'catalog';
    case Preparer = 'preparer';
    case Customer = 'customer';

    /**
     * @return list<Permission>
     */
    public function permissions(): array
    {
        return match ($this) {
            self::Admin => Permission::cases(),
            self::Manager => [
                Permission::ViewSales,
                Permission::ViewOrders,
                Permission::PrepareOrders,
                Permission::ManageOrders,
                Permission::ManageCatalog,
            ],
            self::Catalog => [Permission::ManageCatalog],
            self::Preparer => [Permission::ViewOrders, Permission::PrepareOrders],
            self::Customer => [],
        };
    }

    public function isStaff(): bool
    {
        return $this !== self::Customer;
    }

    /**
     * @return list<string>
     */
    public static function staffValues(): array
    {
        return array_values(array_map(
            fn (self $role): string => $role->value,
            array_filter(self::cases(), fn (self $role): bool => $role->isStaff()),
        ));
    }
}
