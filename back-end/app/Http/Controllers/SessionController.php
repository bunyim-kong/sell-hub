<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterAccountRequest;
use App\Http\Resources\AccountResource;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function register(RegisterAccountRequest $request): JsonResponse
    {
        abort_if($request->user() !== null, 409, 'You are already signed in.');

        try {
            $user = User::create($request->validated());
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => __('validation.unique', ['attribute' => 'email'])]);
        }

        Auth::guard('web')->login($user);

        return $this->show($request)->setStatusCode(201);
    }

    public function store(Request $request): JsonResponse
    {
        abort_if($request->user() !== null, 409, 'You are already signed in.');

        $credentials = $request->validate([
            'email' => ['required', 'email', 'max:254'],
            'password' => ['required', 'string', 'max:255'],
        ]);
        $credentials['email'] = strtolower($credentials['email']);
        $credentials['is_active'] = true;
        if (! Auth::guard('web')->attempt($credentials)) {
            throw ValidationException::withMessages(['email' => 'The sign-in details are incorrect.']);
        }

        return $this->show($request);
    }

    public function show(Request $request): JsonResponse
    {
        return AccountResource::make($request->user())->response()->setStatusCode(200)->header('Cache-Control', 'no-store');
    }

    public function destroy(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
