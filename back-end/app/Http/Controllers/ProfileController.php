<?php

namespace App\Http\Controllers;

use App\Http\Resources\AccountResource;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ProfileController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $preferences = $request->validate([
            'theme' => ['required', 'in:light,dark'],
            'locale' => ['required', 'in:en,km'],
            'palette' => ['sometimes', 'required', 'string', Rule::in([
                'sell-room', 'monochrome', 'midnight-violet', 'grape', 'indigo', 'blue',
                'tonle-sap-blue', 'mekong-teal', 'emerald', 'cardamom-green', 'olive',
                'duck-yellow', 'saffron', 'tangerine', 'angkor-sandstone', 'red',
                'lotus-pink', 'slate', 'stone',
            ])],
        ]);

        $user = $request->user();
        $user->forceFill($preferences)->saveOrFail();

        return AccountResource::make($user->refresh())->response()->header('Cache-Control', 'no-store');
    }

    public function updateAccount(Request $request): JsonResponse
    {
        if (is_string($email = $request->input('email'))) {
            $request->merge(['email' => strtolower($email)]);
        }

        $userId = $request->user()->id;
        $changes = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:254', Rule::unique(User::class)->ignore($userId)],
            'password' => ['sometimes', 'bail', 'required', 'string', 'confirmed', 'different:current_password', Password::min(12), 'regex:/\A[^\x00]{1,72}\z/'],
            'current_password' => ['required_with:email,password', 'string', 'max:255'],
        ], [
            'current_password.required_with' => 'Enter your current password.',
            'password.different' => 'Choose a different password.',
            'password.regex' => 'Choose a password up to 72 bytes with no null characters.',
        ]);

        try {
            $user = DB::transaction(function () use ($userId, $changes): User {
                $user = User::query()->lockForUpdate()->findOrFail($userId);
                if (isset($changes['email']) || isset($changes['password'])) {
                    if (! Hash::check($changes['current_password'], $user->getAuthPassword())) {
                        throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
                    }
                }

                $user->fill(array_intersect_key($changes, array_flip(['name', 'email'])));
                if ($user->isDirty('email')) {
                    $user->email_verified_at = null;
                }
                if (isset($changes['password'])) {
                    $user->password = Hash::make($changes['password']);
                    $user->setRememberToken(Str::random(60));
                }
                $user->saveOrFail();

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => __('validation.unique', ['attribute' => 'email'])]);
        }

        return AccountResource::make($user)->response()->header('Cache-Control', 'no-store');
    }

    public function photo(Request $request): BinaryFileResponse
    {
        $path = $request->user()->profile_photo_path;
        $disk = Storage::disk('local');
        abort_if($path === null || ! $disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function uploadPhoto(Request $request): JsonResponse
    {
        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=4096,max_height=4096'],
        ]);

        $path = $request->file('photo')->store('profile-photos', 'local');
        abort_if($path === false, 500);

        try {
            $user = $this->replacePhoto($request->user(), $path);
        } catch (Throwable $error) {
            Storage::disk('local')->delete($path);

            throw $error;
        }

        return AccountResource::make($user)->response()->header('Cache-Control', 'no-store');
    }

    public function removePhoto(Request $request): JsonResponse
    {
        $user = $this->replacePhoto($request->user(), null);

        return AccountResource::make($user)->response()->header('Cache-Control', 'no-store');
    }

    private function replacePhoto(User $user, ?string $path): User
    {
        [$user, $previousPath] = DB::transaction(function () use ($user, $path): array {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            $previousPath = $user->profile_photo_path;
            $user->forceFill(['profile_photo_path' => $path])->saveOrFail();

            return [$user, $previousPath];
        });

        if ($previousPath !== null) {
            Storage::disk('local')->delete($previousPath);
        }

        return $user;
    }
}
