<?php

namespace App\Http\Controllers;

use App\Http\Resources\AccountResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ProfileController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $preferences = $request->validate([
            'theme' => ['required', 'in:light,dark'],
            'locale' => ['required', 'in:en,km'],
        ]);

        $user = $request->user();
        $user->forceFill($preferences)->saveOrFail();

        return AccountResource::make($user->refresh())->response()->header('Cache-Control', 'no-store');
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
