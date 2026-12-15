<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SessionTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_admin_signs_in_with_email_and_password(): void
    {
        $this->seed();

        $credentials = [
            'email' => 'admin@example.test',
            'password' => 'SellRoomDemo2026!',
        ];

        $this->postJson('/api/login', $credentials)->assertOk()
            ->assertJsonPath('data.role', 'admin')->assertJsonMissingPath('two_factor_required');
        $this->getJson('/api/admin/dashboard')->assertOk();
        $this->postJson('/api/logout')->assertNoContent();

        $admin = User::query()->where('email', $credentials['email'])->sole();
        $admin->update(['password' => 'updated-admin-password']);
        $this->seed();

        $this->assertDatabaseCount('users', 2);
        $this->postJson('/api/login', [...$credentials, 'password' => 'updated-admin-password'])
            ->assertOk()->assertJsonPath('data.id', $admin->id);
    }

    public function test_registration_signs_in_staff_and_cannot_grant_admin_access(): void
    {
        $payload = [
            'name' => 'Student Tester',
            'email' => 'Student@Example.Test',
            'password' => 'local-example-password',
            'password_confirmation' => 'local-example-password',
        ];

        $this->postJson('/api/register', [...$payload, 'role' => 'admin', 'is_active' => true])
            ->assertUnprocessable()->assertJsonValidationErrors(['role', 'is_active']);
        $this->postJson('/api/register', [...$payload, 'password_confirmation' => 'different'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->assertDatabaseEmpty('users');

        $this->postJson('/api/register', $payload)->assertCreated()
            ->assertJsonPath('data.email', 'student@example.test')
            ->assertJsonPath('data.role', 'staff')
            ->assertJsonMissingPath('data.password');
        $this->getJson('/api/me')->assertOk()->assertJsonPath('data.role', 'staff');
        $this->getJson('/api/admin/reports')->assertForbidden();
        $this->postJson('/api/logout')->assertNoContent();

        $this->postJson('/api/register', $payload)->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseCount('users', 1);
    }

    public function test_staff_can_sign_in_and_out_and_inactive_users_are_denied(): void
    {
        $staff = User::factory()->create();

        $this->get('/api/csrf-cookie')->assertNoContent()->assertCookie('XSRF-TOKEN');
        $this->postJson('/api/login', ['email' => $staff->email, 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => strtoupper($staff->email), 'password' => 'password'])
            ->assertOk()->assertJsonPath('data.role', 'staff')->assertJsonMissingPath('data.password');
        $this->getJson('/api/me')->assertOk()->assertJsonPath('data.id', $staff->id);
        $this->postJson('/api/logout')->assertNoContent();
        $this->getJson('/api/me')->assertUnauthorized();

        $staff->forceFill(['is_active' => false])->save();
        $this->postJson('/api/login', ['email' => $staff->email, 'password' => 'password'])->assertUnprocessable();
    }

    public function test_an_existing_admin_with_a_legacy_setup_key_can_sign_in_with_password(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        DB::table('users')->where('id', $admin->id)->update(['two_factor_secret' => encrypt('legacy-setup-key')]);

        $this->getJson('/api/admin/products')->assertUnauthorized();
        $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertOk()->assertJsonPath('data.role', 'admin')->assertJsonMissingPath('two_factor_required')
            ->assertJsonMissingPath('data.two_factor_secret');
        $this->getJson('/api/admin/products')->assertOk();
    }
}
