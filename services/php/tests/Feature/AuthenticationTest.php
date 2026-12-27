<?php

namespace Tests\Feature;

use App\Mail\VerificationCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as ProviderUser;
use Mockery;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_shared_login_restores_admin_destinations_only_for_active_admins(): void
    {
        $credentials = ['identifier' => 'operator', 'password' => 'Badminton123'];
        $user = User::factory()->create(['username' => 'operator', 'role' => 'seller', 'password' => $credentials['password']]);
        $intended = ['intended' => '/admin/orders?source=direct#results'];
        $this->postJson('/api/auth/login', $credentials + $intended)
            ->assertOk()->assertJsonPath('data.redirect', '/seller/dashboard');
        $this->postJson('/api/auth/logout')->assertOk();
        $user->update(['role' => 'customer']);
        $this->postJson('/api/auth/login', $credentials + $intended)
            ->assertOk()->assertJsonPath('data.redirect', '/');
        $this->postJson('/api/auth/logout')->assertOk();
        $user->update(['role' => 'admin', 'status' => 'inactive']);
        $this->postJson('/api/auth/login', $credentials)->assertForbidden();
        $user->update(['status' => 'active']);
        $this->postJson('/api/auth/login', $credentials + $intended)
            ->assertOk()->assertJsonPath('data.redirect', $intended['intended']);
        $this->getJson('/api/auth/session')->assertJsonPath('data.user.role', 'admin');
        $this->postJson('/api/auth/logout')->assertOk();
        $this->getJson('/api/auth/session')->assertJsonPath('data.user', null);
        $this->postJson('/api/auth/login', $credentials + ['intended' => '/admin/login'])
            ->assertOk()->assertJsonPath('data.redirect', '/admin/dashboard');
    }

    public function test_registration_limits_attempts_and_resends_before_allowing_login(): void
    {
        Mail::fake();

        $registration = [
            'name' => 'Nguyễn Văn Bình',
            'email' => '  BINH@example.com  ',
            'username' => '  BINH.01 ',
            'phone' => '+84901234567',
            'password' => 'Badminton123',
            'password_confirmation' => 'Badminton123',
            'terms' => true,
        ];

        $this->postJson('/api/auth/register', $registration)
            ->assertOk()->assertJsonPath('data.email', 'binh@example.com');
        $user = User::where('email', 'binh@example.com')->firstOrFail();
        $original = $this->lastCode('registration');
        Mail::sent(VerificationCodeMail::class)->last()->assertSeeInHtml('Badminton');
        $this->assertTrue(Hash::check($original, $user->verification_code));
        $this->assertSame('customer', $user->role->value);
        $this->assertNull($user->email_verified_at);
        $this->postJson('/api/auth/login', ['identifier' => ' Binh.01 ', 'password' => 'Badminton123'])
            ->assertConflict()->assertJsonPath('data.verificationRequired', true);
        $this->postJson('/api/auth/registration/resend')->assertTooManyRequests();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/registration/verify', ['code' => '000000'])->assertUnprocessable();
        }

        $this->assertNull($user->fresh()->verification_code);
        $this->postJson('/api/auth/registration/verify', ['code' => $original])->assertUnprocessable();
        $this->travel(61)->seconds();

        // Re-registering the same pending identity starts a fresh challenge with the new details.
        $registration['name'] = 'Nguyễn Văn An';
        $this->postJson('/api/auth/register', $registration)->assertOk();
        $this->postJson('/api/auth/registration/verify', ['code' => $this->lastCode('registration')])
            ->assertOk()->assertJsonPath('data.email', 'binh@example.com');
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertSame('Nguyễn Văn An', $user->fresh()->name);
        $this->assertNull($user->fresh()->verification_code);

        $this->postJson('/api/auth/register', $registration)->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/auth/login', ['identifier' => ' BINH.01 ', 'password' => 'Badminton123', 'remember' => true])
            ->assertOk()->assertJsonPath('data.redirect', '/')->assertCookie(Auth::guard()->getRecallerName());
        $rememberToken = $user->fresh()->remember_token;
        $this->assertNotNull($rememberToken);
        $this->getJson('/api/auth/session')->assertJsonPath('data.user.email', 'binh@example.com');
        $sessionId = session()->getId();
        $csrfToken = session()->token();
        $this->postJson('/api/auth/logout')->assertOk();
        $this->assertGuest();
        $this->assertNotSame($sessionId, session()->getId());
        $this->assertNotSame($csrfToken, session()->token());
        $this->assertNotSame($rememberToken, $user->fresh()->remember_token);
        $this->getJson('/api/auth/session')->assertJsonPath('data.user', null);
    }

    public function test_login_checks_status_limits_failures_and_validates_intended_destinations(): void
    {
        $user = User::factory()->create([
            'username' => 'Seller.Example',
            'email' => 'seller@example.com',
            'password' => 'Badminton123',
            'role' => 'seller',
        ]);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/login', ['identifier' => 'Seller.Example ', 'password' => 'Invalid111'])
                ->assertUnprocessable()->assertJsonValidationErrors('identifier');
        }
        $this->postJson('/api/auth/login', ['identifier' => 'seller.example', 'password' => 'Badminton123'])
            ->assertTooManyRequests();
        $this->travel(15)->minutes();

        $this->postJson('/api/auth/login', [
            'identifier' => 'seller.example', 'password' => 'Badminton123', 'intended' => '//external.example/',
        ])->assertJsonPath('data.redirect', '/seller/dashboard');
        $this->postJson('/api/auth/logout')->assertOk();

        foreach (['inactive', 'banned'] as $status) {
            $user->update(['status' => $status]);
            $this->postJson('/api/auth/login', ['identifier' => $user->email, 'password' => 'Badminton123'])->assertForbidden();
        }
        $user->update(['status' => 'active']);
        $this->postJson('/api/auth/login', [
            'identifier' => $user->email, 'password' => 'Badminton123', 'intended' => '/seller/orders?active=1',
        ])->assertJsonPath('data.redirect', '/seller/orders?active=1');
        $this->postJson('/api/auth/logout')->assertOk();
        $user->delete();
        $this->postJson('/api/auth/login', ['identifier' => $user->email, 'password' => 'Badminton123'])->assertUnprocessable();
    }

    public function test_password_reset_requires_a_fresh_one_time_grant_and_revokes_sessions(): void
    {
        Mail::fake();
        $user = User::factory()->create(['remember_token' => 'old-token']);
        $newPassword = ['password' => 'Shuttlecock2026', 'password_confirmation' => 'Shuttlecock2026'];
        DB::table('sessions')->insert([
            'id' => 'existing-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->timestamp,
        ]);

        $this->postJson('/api/auth/password/reset', $newPassword)->assertConflict();
        $known = $this->postJson('/api/auth/password/email', ['email' => $user->email])->assertOk();
        $this->postJson('/api/auth/password/email', ['email' => $user->email])->assertTooManyRequests();
        $code = $this->lastCode('recovery');
        $this->assertTrue(Hash::check($code, DB::table('password_reset_tokens')->value('token')));

        $this->travel(10)->minutes();
        $this->postJson('/api/auth/password/verify', ['code' => $code])->assertUnprocessable();
        $unknown = $this->postJson('/api/auth/password/email', ['email' => 'unknown@example.com'])->assertOk();
        $this->assertSame($known->json('message'), $unknown->json('message'));
        Mail::assertSentCount(1);

        $this->postJson('/api/auth/password/email', ['email' => $user->email])->assertOk();
        $code = $this->lastCode('recovery');
        $this->postJson('/api/auth/password/verify', ['code' => $code])->assertOk();
        $this->postJson('/api/auth/password/verify', ['code' => $code])->assertUnprocessable();
        $this->postJson('/api/auth/password/reset', $newPassword)->assertOk();
        $this->postJson('/api/auth/password/reset', $newPassword)->assertConflict();

        $this->assertTrue(Hash::check($newPassword['password'], $user->fresh()->password));
        $this->assertNotSame('old-token', $user->fresh()->remember_token);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
    }

    public function test_socialite_tracks_state_and_handles_cancellation(): void
    {
        $this->configureOAuth();
        $redirect = $this->get('/auth/google/redirect')->assertRedirect();
        parse_str(parse_url($redirect->headers->get('Location'), PHP_URL_QUERY), $query);
        $this->assertNotEmpty($query['state']);
        $this->assertSame('code', $query['response_type']);
        $this->assertSame('http://localhost:8000/auth/google/callback', $query['redirect_uri']);
        $redirect->assertSessionHas('state', $query['state']);
        $this->get('/auth/google/callback?error=access_denied&state='.$query['state'])
            ->assertRedirect('http://localhost:5173/login?error=cancelled&provider=google');
        $this->get('/api/auth/social/google/redirect')->assertRedirect();
        $this->get('/auth/google/callback?code=unused&state=invalid')
            ->assertRedirect('http://localhost:5173/login?error=state&provider=google');
        $this->get('/auth/unknown/redirect')->assertNotFound();
    }

    public function test_google_links_an_authoritative_email_and_removes_an_unverified_password(): void
    {
        $this->configureOAuth();
        $user = User::factory()->create(['email' => 'buyer@gmail.com', 'email_verified_at' => null]);
        $identity = (new ProviderUser)->setRaw(['email_verified' => true])->map([
            'id' => 'google-buyer-id', 'email' => $user->email, 'name' => 'Buyer',
            'avatar' => 'https://example.com/buyer.png',
        ]);
        $this->mockIdentity('google', $identity);

        $this->withSession(['auth.oauth_provider' => 'google'])->get('/auth/google/callback')
            ->assertRedirect('http://localhost:5173/?oauth_status=success');
        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->fresh()->password);
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider_id' => 'google-buyer-id']);
    }

    public function test_facebook_handles_missing_email_and_requires_mailbox_verification_before_linking(): void
    {
        Mail::fake();
        $this->configureOAuth();
        $identity = (new ProviderUser)->setRaw([])->map(['id' => 'facebook-buyer-id', 'name' => 'Buyer', 'email' => null]);
        $this->mockIdentity('facebook', $identity);
        $this->withSession(['auth.oauth_provider' => 'facebook'])->get('/auth/facebook/callback')
            ->assertRedirect('http://localhost:5173/login?error=email&provider=facebook');

        $identity->email = 'buyer@example.com';
        $this->withSession(['auth.oauth_provider' => 'facebook'])->get('/auth/facebook/callback')
            ->assertRedirect('http://localhost:5173/verify-social');
        $this->assertGuest();
        $this->assertDatabaseMissing('social_accounts', ['provider_id' => 'facebook-buyer-id']);
        $this->postJson('/api/auth/social/verify', ['code' => $this->lastCode('social')])
            ->assertOk()->assertJsonPath('data.redirect', '/?oauth_status=success');
        $user = User::where('email', 'buyer@example.com')->firstOrFail();
        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->password);
        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider_id' => 'facebook-buyer-id']);
    }

    public function test_linked_identity_refreshes_provider_details_and_respects_user_status(): void
    {
        $this->configureOAuth();
        $user = User::factory()->create(['email' => 'buyer@example.com']);
        $user->socialAccounts()->create([
            'provider' => 'facebook', 'provider_id' => 'buyer', 'provider_email' => $user->email,
        ]);
        $identity = (new ProviderUser)->setRaw([])->map([
            'id' => 'buyer', 'email' => 'NEW@example.com ', 'avatar' => 'https://example.com/avatar.png', 'name' => 'Buyer',
        ]);
        $this->mockIdentity('facebook', $identity);

        foreach (['banned', 'inactive'] as $status) {
            $user->update(['status' => $status]);
            $this->withSession(['auth.oauth_provider' => 'facebook'])->get('/auth/facebook/callback')
                ->assertRedirect('http://localhost:5173/login?error='.$status.'&provider=facebook');
            $this->assertGuest();
        }

        $user->delete();
        $this->withSession(['auth.oauth_provider' => 'facebook'])->get('/auth/facebook/callback')
            ->assertRedirect('http://localhost:5173/login?error=account&provider=facebook');
        $this->assertGuest();

        $user->restore();
        $user->update(['status' => 'active']);
        $this->withSession([
            'auth.oauth_provider' => 'facebook',
            'url.intended' => '/profile?view=details#contact',
        ])->get('/auth/facebook/callback')
            ->assertRedirect('http://localhost:5173/profile?view=details&oauth_status=success#contact');
        $this->assertAuthenticatedAs($user);
        $this->assertSame('buyer@example.com', $user->fresh()->email);
        $this->assertDatabaseHas('social_accounts', [
            'user_id' => $user->id,
            'provider_id' => 'buyer',
            'provider_email' => 'new@example.com',
            'provider_avatar' => 'https://example.com/avatar.png',
        ]);
    }

    private function lastCode(string $purpose): string
    {
        $mail = Mail::sent(VerificationCodeMail::class)->last();
        $this->assertInstanceOf(VerificationCodeMail::class, $mail);
        $this->assertSame($purpose, $mail->purpose);

        return $mail->code;
    }

    private function configureOAuth(): void
    {
        config([
            'app.frontend_url' => 'http://localhost:5173',
            'services.google' => ['client_id' => 'test', 'client_secret' => 'test', 'redirect' => 'http://localhost:8000/auth/google/callback'],
            'services.facebook' => ['client_id' => 'test', 'client_secret' => 'test', 'redirect' => 'http://localhost:8000/auth/facebook/callback'],
        ]);
    }

    private function mockIdentity(string $provider, ProviderUser $identity): void
    {
        $driver = Mockery::mock();
        if ($provider === 'facebook') {
            $driver->shouldReceive('fields')->with(['id', 'name', 'email', 'picture.width(1920)'])->andReturnSelf();
        }
        $driver->shouldReceive('user')->andReturn($identity);
        Socialite::shouldReceive('driver')->with($provider)->andReturn($driver);
    }
}
