<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'Badminton123';
    private const NEW_PASSWORD = 'Shuttlecock2026';

    private function signIn(): User
    {
        $user = User::factory()->admin()->create([
            'name' => 'Trần Quản Trị',
            'email' => 'admin@example.com',
            'phone' => '0901234567',
            'password' => self::PASSWORD,
        ]);
        $this->postJson('/api/auth/login', ['identifier' => $user->email, 'password' => self::PASSWORD])
            ->assertOk();

        return $user;
    }

    public function test_admin_updates_own_profile_and_session_returns_updated_contact_data(): void
    {
        $user = $this->signIn();

        $this->postJson('/api/auth/profile', [
            'name' => '  Trần Quản Trị 2  ',
            'phone' => '+84987654321',
        ])->assertOk()->assertJsonPath('data.name', 'Trần Quản Trị 2')
            ->assertJsonPath('data.email', 'admin@example.com')
            ->assertJsonPath('data.phone', '+84987654321');

        $this->assertSame('Trần Quản Trị 2', $user->fresh()->name);
        $this->getJson('/api/auth/session')->assertJsonPath('data.user.name', 'Trần Quản Trị 2');
    }

    public function test_profile_update_rejects_invalid_fields_and_email_changes(): void
    {
        $this->signIn();

        $this->postJson('/api/auth/profile', [
            'name' => 'A',
            'email' => 'not-an-email',
            'phone' => '12345',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'phone']);

        $this->postJson('/api/auth/profile', [
            'name' => 'Quản Trị',
            'email' => 'another@example.com',
            'phone' => '0901234567',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->postJson('/api/auth/profile', ['name' => 'Quản Trị'])->assertUnprocessable();
    }

    public function test_profile_requires_an_authenticated_session(): void
    {
        $this->postJson('/api/auth/profile', [
            'name' => 'Khách', 'email' => 'guest@example.com', 'phone' => '0901234567',
        ])->assertUnauthorized();
    }

    public function test_change_password_verifies_current_and_keeps_current_session_alive(): void
    {
        $user = $this->signIn();
        DB::table('sessions')->insert([
            'id' => 'other-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->timestamp,
        ]);

        $this->postJson('/api/auth/profile/password', [
            'current_password' => 'WrongPass123',
            'password' => self::NEW_PASSWORD,
            'password_confirmation' => self::NEW_PASSWORD,
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->postJson('/api/auth/profile/password', [
            'current_password' => self::PASSWORD,
            'password' => self::PASSWORD,
            'password_confirmation' => self::PASSWORD,
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/profile/password', [
            'current_password' => self::PASSWORD,
            'password' => 'short',
            'password_confirmation' => 'short',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/profile/password', [
            'current_password' => self::PASSWORD,
            'password' => self::NEW_PASSWORD,
            'password_confirmation' => 'Different123',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/profile/password', [
            'current_password' => self::PASSWORD,
            'password' => self::NEW_PASSWORD,
            'password_confirmation' => self::NEW_PASSWORD,
        ])->assertOk();

        $this->assertTrue(Hash::check(self::NEW_PASSWORD, $user->fresh()->password));
        $this->assertDatabaseMissing('sessions', ['id' => 'other-session']);
        $this->getJson('/api/auth/session')->assertJsonPath('data.user.email', 'admin@example.com');
    }

    public function test_avatar_upload_stores_file_and_replaces_previous_local_avatar(): void
    {
        Storage::fake('public');
        $user = $this->signIn();
        $this->assertNull($user->avatar);

        $this->postJson('/api/auth/profile/avatar')->assertUnprocessable();
        $this->postJson('/api/auth/profile/avatar', [
            'avatar' => UploadedFile::fake()->create('avatar.gif', 10, 'image/gif'),
        ])->assertUnprocessable();
        $this->postJson('/api/auth/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar.png', 64, 64)->size(3000),
        ])->assertUnprocessable();

        $this->postJson('/api/auth/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar.png', 64, 64),
        ])->assertOk()->assertJsonPath('data.avatar', fn (string $avatar) => str_contains($avatar, '/storage/avatars/'));

        $user->refresh();
        $this->assertNotNull($user->avatar);
        Storage::disk('public')->assertExists('avatars/'.basename((string) parse_url((string) $user->avatar, PHP_URL_PATH)));

        $this->postJson('/api/auth/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('replacement.jpg', 64, 64),
        ])->assertOk();

        $paths = collect(Storage::disk('public')->allFiles('avatars'));
        $this->assertSame(1, $paths->count(), 'Old local avatar should be deleted when replaced.');

        $this->deleteJson('/api/auth/profile/avatar')->assertOk()->assertJsonPath('data.avatar', null);
        $this->assertNull($user->fresh()->avatar);
        Storage::disk('public')->assertDirectoryEmpty('avatars');
    }

    public function test_avatar_is_kept_for_remote_urls_and_removed_only_for_local_files(): void
    {
        Storage::fake('public');
        $user = $this->signIn();
        $user->forceFill(['avatar' => 'https://example.com/avatar.png'])->save();

        $this->deleteJson('/api/auth/profile/avatar')->assertOk()->assertJsonPath('data.avatar', null);
        $this->assertNull($user->fresh()->avatar);
    }
}
