<?php

use App\Http\Controllers\SimulatedPaymentController;
use Illuminate\Support\Facades\Route;

Route::controller(SimulatedPaymentController::class)->prefix('paiement-test')->middleware('signed')->group(function (): void {
    Route::get('{order}', 'show')->name('payment.simulated');
    Route::post('{order}', 'store');
});

Route::view('/admin/{path?}', 'admin')->where('path', '.*')->name('admin');

Route::view('/{path?}', 'boutique')->where('path', '(?!(?:api|admin|storage|build|sanctum|up)(?:/|$)).*')->name('boutique');
