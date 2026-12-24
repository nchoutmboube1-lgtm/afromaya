<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\OrderTrackingController;
use App\Http\Controllers\Api\PasswordController;
use App\Http\Controllers\Api\WithdrawalController;
use App\Http\Controllers\Webhooks\StripeWebhookController;
use App\Http\Controllers\Webhooks\UberDirectWebhookController;
use Illuminate\Support\Facades\Route;

/*
| All paths start with /api/v1. The website, the dashboard and the Android app use the same API.
*/

Route::controller(CatalogController::class)->group(function (): void {
    Route::get('categories', 'categories');
    Route::get('products', 'index');
    Route::get('products/{slug}', 'show')->name('products.show');
});

Route::controller(CheckoutController::class)->group(function (): void {
    Route::get('delivery-options', 'deliveryOptions');
    Route::post('cart/quote', 'quote')->middleware('throttle:quote');
    Route::post('orders', 'store')->middleware('throttle:checkout');
});

Route::controller(OrderTrackingController::class)->middleware('throttle:tracking')->group(function (): void {
    Route::get('orders/{order}', 'show');
    Route::post('orders/{order}/feedback', 'feedback');
});

Route::post('withdrawals', [WithdrawalController::class, 'store'])->middleware('throttle:checkout');

Route::post('webhooks/stripe', StripeWebhookController::class);
Route::post('webhooks/uber-direct', UberDirectWebhookController::class);

Route::middleware('throttle:login')->group(function (): void {
    Route::post('auth/register', [AccountController::class, 'register']);
    Route::post('auth/login', [AccountController::class, 'login']);
    Route::post('auth/password/forgot', [PasswordController::class, 'forgot']);
    Route::post('auth/password/reset', [PasswordController::class, 'reset']);
    Route::post('admin/login', [AccountController::class, 'staffLogin']);
});

Route::middleware(['auth:sanctum', 'active'])->group(function (): void {
    Route::post('auth/logout', [AccountController::class, 'logout']);
    Route::get('account', [AccountController::class, 'me']);
    Route::get('account/orders', [AccountController::class, 'orders']);
});

Route::prefix('admin')->name('admin.')->middleware(['auth:sanctum', 'active:staff'])->group(function (): void {
    Route::post('logout', [AccountController::class, 'logout']);
    Route::get('me', [AccountController::class, 'me']);

    Route::middleware('can:sales.view')->controller(Admin\StatsController::class)->group(function (): void {
        Route::get('stats/sales', 'sales');
        Route::put('stats/goal', 'updateGoal');
    });

    Route::middleware('can:orders.view')->group(function (): void {
        Route::get('deliveries/today', [Admin\DeliveryController::class, 'today']);
        Route::get('orders', [Admin\OrderController::class, 'index']);
        Route::get('orders/{number}', [Admin\OrderController::class, 'show']);
        Route::get('orders/{number}/label', [Admin\OrderController::class, 'label'])->name('orders.label');
        Route::get('orders/{number}/proof', [Admin\OrderController::class, 'proof'])->name('orders.proof');
    });

    Route::middleware('can:orders.prepare')->controller(Admin\OrderController::class)->group(function (): void {
        Route::post('orders/{number}/transition', 'transition');
        Route::post('orders/{number}/delivery', 'book');
    });

    Route::get('withdrawals', [Admin\WithdrawalController::class, 'index'])->middleware('can:orders.manage');

    Route::middleware('can:catalog.manage')->group(function (): void {
        Route::get('products/issues', [Admin\ProductController::class, 'issues']);
        Route::apiResource('products', Admin\ProductController::class);
        Route::post('products/{product}/images', [Admin\ProductController::class, 'addImage']);
        Route::put('products/{product}/images/order', [Admin\ProductController::class, 'orderImages']);
        Route::delete('products/{product}/images/{image}', [Admin\ProductController::class, 'removeImage'])->scopeBindings();

        Route::put('categories/order', [Admin\CategoryController::class, 'order']);
        Route::apiResource('categories', Admin\CategoryController::class)->except('show');
        Route::post('categories/{category}/image', [Admin\CategoryController::class, 'image']);
    });

    Route::apiResource('users', Admin\UserController::class)->except('show')
        ->parameters(['users' => 'id'])->middleware('can:users.manage');
});
