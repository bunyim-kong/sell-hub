<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_routes_require_an_authenticated_session(): void
    {
        $this->patchJson('/api/profile', [])->assertUnauthorized();
        $this->getJson('/api/profile/photo')->assertUnauthorized();
        $this->postJson('/api/profile/photo', [])->assertUnauthorized();
        $this->deleteJson('/api/profile/photo')->assertUnauthorized();
    }

    public function test_preferences_are_saved_for_the_current_account(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $this->actingAs($user)->getJson('/api/me')
            ->assertOk()->assertJsonPath('data.theme', 'light')->assertJsonPath('data.locale', 'en')
            ->assertJsonPath('data.palette', 'sell-room');
        $this->patchJson('/api/profile', ['theme' => 'blue', 'locale' => 'es', 'palette' => 'unknown'])
            ->assertUnprocessable()->assertJsonValidationErrors(['theme', 'locale', 'palette']);
        $this->patchJson('/api/profile', ['theme' => 'dark', 'locale' => 'km', 'palette' => 'mekong-teal', 'role' => 'admin', 'id' => $otherUser->id])
            ->assertOk()->assertJsonPath('data.id', $user->id)->assertJsonPath('data.role', 'staff')
            ->assertJsonPath('data.theme', 'dark')->assertJsonPath('data.locale', 'km')
            ->assertJsonPath('data.palette', 'mekong-teal');

        $this->patchJson('/api/profile', ['theme' => 'light', 'locale' => 'km'])->assertOk();
        $this->getJson('/api/me')->assertOk()->assertJsonPath('data.palette', 'mekong-teal');

        $this->assertDatabaseHas('users', ['id' => $user->id, 'theme' => 'light', 'locale' => 'km', 'palette' => 'mekong-teal']);
        $this->assertDatabaseHas('users', ['id' => $otherUser->id, 'theme' => 'light', 'locale' => 'en', 'palette' => 'sell-room']);
    }

    public function test_photo_can_be_uploaded_replaced_and_removed_only_for_the_current_account(): void
    {
        Storage::fake('local');
        $user = User::factory()->create(['role' => 'admin']);

        $this->actingAs($user)->postJson('/api/profile/photo', [
            'photo' => UploadedFile::fake()->createWithContent('avatar.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'),
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');

        $this->postJson('/api/profile/photo', ['photo' => UploadedFile::fake()->image('profile.jpg')])
            ->assertOk()->assertJsonMissingPath('data.profile_photo_path');
        $previousPath = $user->refresh()->profile_photo_path;
        Storage::disk('local')->assertExists($previousPath);

        $replacement = $this->postJson('/api/profile/photo', ['photo' => UploadedFile::fake()->image('updated.png')])
            ->assertOk();
        $path = $user->refresh()->profile_photo_path;
        Storage::disk('local')->assertMissing($previousPath);
        Storage::disk('local')->assertExists($path);

        $url = $replacement->json('data.photo_url');
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->actingAs(User::factory()->create())->getJson($url)->assertNotFound();
        $this->actingAs($user)->deleteJson('/api/profile/photo')->assertOk()->assertJsonPath('data.photo_url', null);
        Storage::disk('local')->assertMissing($path);
        $this->getJson($url)->assertNotFound();
    }
}
