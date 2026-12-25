<?php

use App\Http\Controllers\admin\AdminDashboardController;
use App\Http\Controllers\admin\AdminInventoryController;
use App\Http\Controllers\admin\AdminProductController;
use App\Http\Controllers\admin\AdminProductImportController;
use App\Http\Controllers\admin\AdminReportController;
use App\Http\Controllers\admin\AdminStockReceiptController;
use App\Http\Controllers\admin\AdminTransactionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InventoryController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\TransactionController;
use App\Http\Middleware\EnsureActiveUser;
use App\Models\Product;
use Illuminate\Broadcasting\BroadcastController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::prefix('api')->group(function () {
    Route::get('csrf-cookie', fn () => response()->noContent()->header('Cache-Control', 'no-store'));
    Route::post('register', [SessionController::class, 'register'])->middleware('throttle:sell-room-register')->block();
    Route::post('login', [SessionController::class, 'store'])->middleware('throttle:sell-room-login')->block();

    Route::middleware('auth')->group(function () {
        Route::post('logout', [SessionController::class, 'destroy'])->block();

        Route::middleware(EnsureActiveUser::class)->group(function () {
            Route::get('me', [SessionController::class, 'show']);
            Route::patch('profile', [ProfileController::class, 'update']);
            Route::patch('profile/account', [ProfileController::class, 'updateAccount'])->middleware('throttle:5,1');
            Route::get('profile/photo', [ProfileController::class, 'photo'])->name('profile.photo');
            Route::post('profile/photo', [ProfileController::class, 'uploadPhoto'])->middleware('throttle:10,1');
            Route::delete('profile/photo', [ProfileController::class, 'removePhoto']);

            if (config('broadcasting.default') === 'reverb') {
                Route::post('broadcasting/auth', [BroadcastController::class, 'authenticate']);
            }

            Route::can('viewAny', Product::class)->group(function () {
                Route::get('dashboard', [DashboardController::class, 'show']);
                Route::get('inventory', [InventoryController::class, 'index']);
                Route::get('inventory/availability', [InventoryController::class, 'availability']);
                Route::get('reorder', [InventoryController::class, 'reorder']);
                Route::post('sales', [SaleController::class, 'store']);
                Route::get('sales/{reference}', [SaleController::class, 'show'])->name('sales.show');
                Route::get('transactions', [TransactionController::class, 'index']);
            });

            Route::prefix('admin')->can('manage', Product::class)->group(function () {
                Route::get('dashboard', [AdminDashboardController::class, 'show']);
                Route::get('inventory', [AdminInventoryController::class, 'index']);
                Route::get('products', [AdminProductController::class, 'index']);
                Route::post('products', [AdminProductController::class, 'store']);
                Route::post('products/import', [AdminProductImportController::class, 'store']);
                Route::get('products/import-template', [AdminProductImportController::class, 'template']);
                Route::patch('products/{product}', [AdminProductController::class, 'update']);
                Route::delete('products/{product}', [AdminProductController::class, 'archive']);
                Route::post('stock-in', [AdminStockReceiptController::class, 'store']);
                Route::get('transactions', [AdminTransactionController::class, 'index']);
                Route::get('reports', [AdminReportController::class, 'show']);
                Route::get('reports/period', [AdminReportController::class, 'period']);
                Route::get('reports/purchases', [AdminReportController::class, 'purchases']);
                Route::get('reports/export', [AdminReportController::class, 'export']);
            });
        });
    });
});
