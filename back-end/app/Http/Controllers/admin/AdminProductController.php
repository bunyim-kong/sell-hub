<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Http\Requests\SaveProductRequest;
use App\Models\Activity;
use App\Models\Product;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminProductController extends Controller
{
    public function index(ProductIndexRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $products = Product::query()->filterInventory($filters)
            ->when(isset($filters['catalog']), fn ($query) => $query->where('is_active', $filters['catalog'] === 'active'))
            ->orderBy('name')->orderBy('id')->paginate(25)->withQueryString();

        return response()->json($products);
    }

    public function store(SaveProductRequest $request): JsonResponse
    {
        try {
            $product = DB::transaction(function () use ($request): Product {
                $product = Product::create($request->validated());
                Activity::record('product.created', $product, $request->user(), $product->only($product->getFillable()));

                return $product->refresh();
            }, 5);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['code' => __('validation.unique', ['attribute' => 'code'])]);
        }

        return response()->json(['data' => $product], 201);
    }

    public function update(SaveProductRequest $request, Product $product): JsonResponse
    {
        try {
            $product = DB::transaction(function () use ($request, $product): Product {
                $locked = Product::query()->lockForUpdate()->findOrFail($product->getKey());
                abort_unless($locked->is_active, 409, 'This product is archived.');
                $locked->fill($request->validated());
                $fields = array_keys($locked->getDirty());

                if ($fields !== []) {
                    $before = array_intersect_key($locked->getOriginal(), array_flip($fields));
                    $locked->save();
                    Activity::record('product.updated', $locked, $request->user(), [
                        'before' => $before,
                        'after' => $locked->only($fields),
                    ]);
                }

                return $locked;
            }, 5);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['code' => __('validation.unique', ['attribute' => 'code'])]);
        }

        return response()->json(['data' => $product]);
    }

    public function archive(Request $request, Product $product): Response
    {
        DB::transaction(function () use ($request, $product): void {
            $locked = Product::query()->lockForUpdate()->findOrFail($product->getKey());

            if ($locked->is_active) {
                $locked->is_active = false;
                $locked->save();
                Activity::record('product.archived', $locked, $request->user());
            }
        }, 5);

        return response()->noContent();
    }
}
