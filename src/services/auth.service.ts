import { supabase, isSupabaseConfigured, supabaseUrl, supabaseAnonKey } from '../lib/supabase';
import type { AuthUser, AuthResponse, SavedAddress } from '../types/auth';
import { validateEmail, evaluatePasswordStrength } from '../lib/auth-validators';

export type { AuthUser, SavedAddress };

export const authService = {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  },

  /**
   * Subscribe to authentication state changes across the application.
   */
  onAuthStateChange(callback: (event: string, user: AuthUser | null) => void): () => void {
    if (!isSupabaseConfigured()) {
      return () => {};
    }
    try {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        try {
          if (!session?.user) {
            callback(event, null);
            return;
          }
          // Map session.user synchronously to avoid calling supabase.auth.getUser() inside the auth lock
          const mapped = this.mapUser(session.user);
          callback(event, mapped);

          // Enrich customer profile asynchronously outside the auth lock
          setTimeout(async () => {
            try {
              const { data: customerRow } = await supabase
                .from('customers')
                .select('avatar_url, full_name, phone')
                .eq('auth_user_id', session.user.id)
                .maybeSingle();

              if (customerRow && (customerRow.avatar_url || customerRow.full_name || customerRow.phone)) {
                const enriched = { ...mapped, profile: mapped.profile ? { ...mapped.profile } : undefined };
                if (customerRow.avatar_url) {
                  enriched.avatar_url = customerRow.avatar_url;
                  if (enriched.profile) enriched.profile.avatar_url = customerRow.avatar_url;
                }
                if (customerRow.full_name && !enriched.name) enriched.name = customerRow.full_name;
                if (customerRow.phone && !enriched.phone) enriched.phone = customerRow.phone;
                callback(event, enriched);
              }
            } catch {
              // ignore non-critical profile enrichment errors
            }
          }, 0);
        } catch {
          callback(event, null);
        }
      });
      return () => {
        data?.subscription?.unsubscribe();
      };
    } catch (err) {
      console.warn('onAuthStateChange subscription warning:', err);
      return () => {};
    }
  },

  /**
   * Helper to normalize a Supabase user into our domain AuthUser type.
   */
  mapUser(rawUser: any): AuthUser {
    if (!rawUser) {
      return { id: '' };
    }
    const meta = rawUser.user_metadata || rawUser.profile || {};
    const avatar = meta.avatar_url || rawUser.avatar_url || null;
    const isVerified = Boolean(
      rawUser.email_confirmed_at ||
        rawUser.confirmed_at ||
        rawUser.emailVerified ||
        rawUser.email_verified
    );
    return {
      id: rawUser.id,
      email: rawUser.email,
      name: meta.name || meta.full_name || rawUser.name || (rawUser.email ? rawUser.email.split('@')[0] : 'Customer'),
      phone: meta.phone || rawUser.phone || '',
      role: rawUser.app_metadata?.role || rawUser.role || 'customer',
      emailVerified: isVerified,
      createdAt: rawUser.created_at || rawUser.createdAt,
      avatar_url: avatar,
      profile: {
        name: meta.name || meta.full_name,
        phone: meta.phone,
        avatar_url: avatar,
        addresses: Array.isArray(meta.addresses) ? meta.addresses : []
      },
      metadata: rawUser.user_metadata || rawUser.metadata || null
    };
  },

  /**
   * Retrieve the current authenticated customer or admin session.
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    if (!isSupabaseConfigured()) return null;
    try {
      const result = await Promise.race([
        supabase.auth.getUser(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000))
      ]);
      if (!result) return null;

      const { data, error } = result;
      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (
          msg.includes('refresh token') ||
          msg.includes('jwt') ||
          msg.includes('invalid claim') ||
          msg.includes('session_not_found') ||
          msg.includes('user from sub claim')
        ) {
          // Clear corrupted/expired local session so the user is not stuck in a broken state
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        }
        return null;
      }
      if (!data?.user?.id) return null;

      const mapped = this.mapUser(data.user);
      try {
        const { data: customerRow } = await supabase
          .from('customers')
          .select('avatar_url, full_name, phone')
          .eq('auth_user_id', data.user.id)
          .maybeSingle();

        if (customerRow) {
          if (customerRow.avatar_url) {
            mapped.avatar_url = customerRow.avatar_url;
            if (mapped.profile) mapped.profile.avatar_url = customerRow.avatar_url;
          }
          if (customerRow.full_name && !mapped.name) mapped.name = customerRow.full_name;
          if (customerRow.phone && !mapped.phone) mapped.phone = customerRow.phone;
        }
      } catch {
        // ignore database query failure, fallback to mapped
      }
      return mapped;
    } catch {
      return null;
    }
  },

  /**
   * Customer Registration with password strength validation and safe error handling.
   */
  async register(params: {
    email: string;
    password: string;
    name: string;
    phone?: string;
  }): Promise<AuthResponse> {
    if (!isSupabaseConfigured()) {
      return {
        user: null,
        error: new Error('Supabase backend is not configured. Please check your environment settings.')
      };
    }

    const cleanEmail = (params.email || '').trim().toLowerCase();
    const cleanName = (params.name || '').trim();
    const cleanPhone = (params.phone || '').trim();

    if (!cleanEmail || !validateEmail(cleanEmail)) {
      return {
        user: null,
        error: new Error('Please provide a valid email address.')
      };
    }

    if (!cleanName) {
      return {
        user: null,
        error: new Error('Please enter your full name.')
      };
    }

    const strength = evaluatePasswordStrength(params.password);
    if (!strength.isValid) {
      return {
        user: null,
        error: new Error(strength.feedback[0] || 'Password does not meet security requirements.')
      };
    }

    try {
      const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/account` : undefined;
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            name: cleanName,
            full_name: cleanName,
            phone: cleanPhone || undefined
          }
        }
      });

      if (error) {
        const msg = error.message || '';
        if (
          msg.toLowerCase().includes('already registered') ||
          msg.toLowerCase().includes('duplicate') ||
          msg.toLowerCase().includes('already exists')
        ) {
          return {
            user: null,
            error: new Error("You can't sign up — you already have an account with this email. Please sign in instead.")
          };
        }
        return {
          user: null,
          error: new Error(msg || 'Registration failed. Please check your details and try again.')
        };
      }

      const rawUser = data?.user;
      // Supabase returns an empty identities array when an already-registered email tries to sign up again
      if (rawUser && Array.isArray(rawUser.identities) && rawUser.identities.length === 0) {
        return {
          user: null,
          error: new Error("You can't sign up — you already have an account with this email. Please sign in instead.")
        };
      }

      const requiresVerification = Boolean(!data?.session && rawUser && !rawUser.email_confirmed_at);

      const user: AuthUser = rawUser?.id
        ? this.mapUser(rawUser)
        : {
            id: '',
            email: cleanEmail,
            name: cleanName,
            phone: cleanPhone,
            role: 'customer',
            emailVerified: false,
            profile: { name: cleanName, phone: cleanPhone, addresses: [] }
          };

      if (user.id && data?.session) {
        try {
          await supabase.from('customers').upsert(
            [
              {
                id: user.id,
                auth_user_id: user.id,
                full_name: cleanName,
                email: cleanEmail,
                phone: cleanPhone || null,
                updated_at: new Date().toISOString()
              }
            ],
            { onConflict: 'auth_user_id' }
          );
        } catch (custErr) {
          console.warn('Customer table sync note:', custErr);
        }
      }

      return {
        user,
        requiresVerification,
        message: requiresVerification
          ? "We've sent a verification link/code to your email address."
          : 'Welcome to TH3EE! Your account has been created.',
        error: null
      };
    } catch (err: any) {
      return {
        user: null,
        error: new Error(err?.message || 'Unexpected error during registration')
      };
    }
  },

  /**
   * Secure Sign In for both Customer and Admin.
   */
  async signIn(email: string, password: string): Promise<AuthResponse> {
    if (!isSupabaseConfigured()) {
      return {
        user: null,
        error: new Error('Supabase backend is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
      };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !validateEmail(cleanEmail)) {
      return {
        user: null,
        error: new Error('Please enter a valid email address.')
      };
    }

    if (!password) {
      return {
        user: null,
        error: new Error('Please enter your password.')
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        const status = (error as any).status || 400;

        if (msg.includes('email not confirmed') || msg.includes('verify')) {
          const unverifiedErr = new Error(
            'Your email address has not been verified yet. Please verify your email or enter the verification code.'
          );
          (unverifiedErr as any).isUnverified = true;
          return {
            user: null,
            requiresVerification: true,
            isUnverified: true,
            message: 'Your email address has not been verified yet.',
            error: unverifiedErr
          };
        }

        if (status >= 500 || msg.includes('network') || msg.includes('fetch')) {
          return {
            user: null,
            error: new Error('Unable to connect to authentication server. Please check your connection and try again.')
          };
        }

        if (status === 429) {
          return {
            user: null,
            error: new Error('Too many sign-in attempts. Please wait a few moments and try again.')
          };
        }

        return {
          user: null,
          error: new Error('Invalid email or password. Please try again.')
        };
      }

      if (!data?.user?.id) {
        return {
          user: null,
          error: new Error('Invalid email or password. Please try again.')
        };
      }

      return { user: this.mapUser(data.user), error: null };
    } catch (err: any) {
      return {
        user: null,
        error: new Error(err?.message || 'Authentication error. Please try again.')
      };
    }
  },

  /**
   * OAuth Social Sign In (Google)
   */
  async signInWithOAuth(provider: 'google' | 'github' | 'facebook' = 'google'): Promise<{ url?: string; error?: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase backend is not configured.') };
    }
    try {
      // Preflight check: prevent redirecting to a raw 400 JSON page if the provider is not enabled in Supabase
      try {
        const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseAnonKey }
        });
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          if (settings?.external && settings.external[provider] === false) {
            const label = provider.charAt(0).toUpperCase() + provider.slice(1);
            return {
              error: new Error(
                `${label} Sign-In is not enabled yet on the server. Please sign in or create an account using your Email & Password.`
              )
            };
          }
        }
      } catch {
        // Proceed if settings preflight cannot be reached
      }

      const redirectUrl = typeof window !== 'undefined' ? `${window.location.origin}/account` : undefined;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl
        }
      });
      if (error) {
        return { error: new Error(error.message || 'OAuth sign in failed') };
      }
      return { url: data?.url, error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to initiate social sign-in') };
    }
  },

  /**
   * Verify email address using OTP code sent by Supabase Auth.
   */
  async verifyEmail(email: string, otp: string): Promise<AuthResponse> {
    if (!isSupabaseConfigured()) {
      return { user: null, error: new Error('Supabase backend is not configured.') };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail || !validateEmail(cleanEmail)) {
      return { user: null, error: new Error('Please provide a valid email address.') };
    }

    if (!cleanOtp) {
      return { user: null, error: new Error('Please enter the 6-digit verification code.') };
    }

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanOtp,
        type: 'signup'
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        let userMessage = 'Invalid or expired verification code. Please check your code or request a new one.';
        if (msg.includes('expired')) {
          userMessage = 'This verification code has expired. Please request a new code.';
        } else if (msg.includes('already')) {
          userMessage = 'This email is already verified. You can now sign in.';
        }
        return { user: null, error: new Error(userMessage) };
      }

      const user = data?.user?.id ? this.mapUser(data.user) : await this.getCurrentUser();
      if (user?.id) {
        try {
          await supabase.from('customers').upsert(
            [
              {
                id: user.id,
                auth_user_id: user.id,
                full_name: user.name || 'Customer',
                email: user.email || cleanEmail,
                phone: user.phone || null,
                updated_at: new Date().toISOString()
              }
            ],
            { onConflict: 'auth_user_id' }
          );
        } catch (cSyncErr) {
          console.warn('Customer record sync on verify note:', cSyncErr);
        }
      }

      return {
        user,
        requiresVerification: false,
        message: 'Email verified successfully! Welcome to TH3EE.',
        error: null
      };
    } catch (err: any) {
      return {
        user: null,
        error: new Error(err?.message || 'Verification failed. Please try again.')
      };
    }
  },

  /**
   * Secure Sign Out.
   */
  async signOut(): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Sign out warning:', err);
      }
    }
  },

  /**
   * Password Reset Request: Safe flow that avoids account enumeration.
   */
  async sendPasswordResetEmail(email: string): Promise<{ success: boolean; message: string; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { success: false, message: '', error: new Error('Backend not configured.') };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !validateEmail(cleanEmail)) {
      return { success: false, message: '', error: new Error('Please enter a valid email address.') };
    }

    try {
      const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
      if (error) {
        console.warn('Password reset request error:', error.message);
      }
      return {
        success: true,
        message: 'If an account exists for this email address, password reset instructions have been sent.',
        error: null
      };
    } catch {
      return {
        success: true,
        message: 'If an account exists for this email address, password reset instructions have been sent.',
        error: null
      };
    }
  },

  /**
   * Complete password reset (supports active recovery session from link OR OTP token if provided).
   */
  async resetPassword(newPassword: string, otp?: string): Promise<{ success: boolean; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { success: false, error: new Error('Backend not configured.') };
    }

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      return {
        success: false,
        error: new Error(strength.feedback[0] || 'Password does not meet security requirements.')
      };
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session && otp && otp.trim()) {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          token_hash: otp.trim(),
          type: 'recovery'
        });
        if (otpErr) {
          return {
            success: false,
            error: new Error(otpErr.message || 'Invalid or expired recovery code.')
          };
        }
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return {
          success: false,
          error: new Error(error.message || 'Failed to reset password.')
        };
      }

      return { success: true, error: null };
    } catch (err: any) {
      return {
        success: false,
        error: new Error(err?.message || 'Failed to reset password.')
      };
    }
  },

  /**
   * Resend account verification email.
   */
  async resendVerificationEmail(email: string): Promise<{ success: boolean; message: string; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { success: false, message: '', error: new Error('Backend not configured.') };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !validateEmail(cleanEmail)) {
      return { success: false, message: '', error: new Error('Please provide a valid email address.') };
    }

    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: cleanEmail });
      if (error) {
        return {
          success: false,
          message: '',
          error: new Error(error.message || 'Unable to resend verification email.')
        };
      }
      return {
        success: true,
        message: 'Verification email has been sent. Please check your inbox.',
        error: null
      };
    } catch (err: any) {
      return {
        success: false,
        message: '',
        error: new Error(err?.message || 'Unable to resend verification email.')
      };
    }
  },

  /**
   * Verifies whether the authenticated user has explicit administrator privileges in public.admin_users.
   */
  async verifyAdminStatus(user: AuthUser | null): Promise<boolean> {
    if (!user || !user.id || !isSupabaseConfigured()) {
      return false;
    }

    try {
      const { data, error } = await supabase
        .from('admin_users')
        .select('role, is_active')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (error || !data) {
        return false;
      }

      return Boolean(data.role === 'admin' && data.is_active === true);
    } catch (err) {
      console.warn('Admin status verification failed:', err);
      return false;
    }
  },

  /**
   * Update customer profile in Supabase Auth metadata and public.customers table.
   */
  async updateProfile(updates: {
    name?: string;
    phone?: string;
    avatar_url?: string | null;
    addresses?: SavedAddress[];
  }): Promise<{ user: AuthUser | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { user: null, error: new Error('Backend not configured.') };
    }

    try {
      const currentUser = await this.getCurrentUser();
      if (!currentUser || !currentUser.id) {
        return { user: null, error: new Error('Authentication required.') };
      }

      const existingProfile = currentUser.profile || {};
      const newProfile: Record<string, unknown> = {
        ...existingProfile,
        ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
        ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
        ...(updates.avatar_url !== undefined ? { avatar_url: updates.avatar_url } : {}),
        ...(updates.addresses !== undefined ? { addresses: updates.addresses } : {})
      };

      const { error } = await supabase.auth.updateUser({ data: newProfile });
      if (error) {
        return { user: null, error: new Error(error.message || 'Failed to update profile.') };
      }

      try {
        await supabase.from('customers').upsert(
          [
            {
              id: currentUser.id,
              auth_user_id: currentUser.id,
              full_name: (newProfile.name as string) || currentUser.name || 'Customer',
              phone: (newProfile.phone as string) || currentUser.phone || null,
              avatar_url: (newProfile.avatar_url as string) || null,
              email: currentUser.email || null,
              updated_at: new Date().toISOString()
            }
          ],
          { onConflict: 'auth_user_id' }
        );
      } catch (cErr) {
        console.warn('Customers table sync note:', cErr);
      }

      const refreshed = await this.getCurrentUser();
      if (refreshed && newProfile.avatar_url !== undefined) {
        refreshed.avatar_url = (newProfile.avatar_url as string) || undefined;
        if (refreshed.profile) refreshed.profile.avatar_url = (newProfile.avatar_url as string) || undefined;
      }
      return { user: refreshed, error: null };
    } catch (err: any) {
      return { user: null, error: new Error(err?.message || 'Profile update failed.') };
    }
  },

  /**
   * Send 6-digit SMS OTP via Supabase Phone Auth for NEW customer signup only.
   * Pre-checks duplicate verified phone numbers and Supabase Phone provider status.
   */
  async sendSignupSmsOtp(phone: string, email?: string): Promise<{
    success: boolean;
    phoneE164?: string;
    cooldownSeconds?: number;
    retryAfterSeconds?: number;
    code?: string;
    error?: string;
  }> {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Backend is not configured.' };
    }
    try {
      // 1. Pre-check duplicate verified phone / email
      const checkRes = await fetch(`${supabaseUrl}/functions/v1/sms-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`
        },
        body: JSON.stringify({ action: 'check-phone', phone, email })
      });
      const checkData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok || !checkData?.success) {
        return {
          success: false,
          code: checkData?.code,
          error: checkData?.error || 'Unable to verify mobile number availability.'
        };
      }

      const phoneE164 = checkData.phoneE164 as string;

      // 2. Preflight check: verify Supabase Phone Auth SMS provider is enabled
      try {
        const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseAnonKey }
        });
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          if (settings?.external && settings.external.phone === false) {
            return {
              success: false,
              code: 'SMS_NOT_CONFIGURED',
              error:
                'SMS OTP is not activated yet on Supabase. Please configure your SMS provider (e.g. Twilio) in Supabase Phone Auth settings.'
            };
          }
        }
      } catch {
        // Continue to signInWithOtp if settings preflight cannot be reached
      }

      // 3. Dispatch 6-digit SMS OTP via Supabase Phone Auth
      const { error } = await supabase.auth.signInWithOtp({
        phone: phoneE164,
        options: {
          shouldCreateUser: true
        }
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('rate') || msg.includes('security') || msg.includes('60')) {
          return {
            success: false,
            code: 'RESEND_COOLDOWN',
            retryAfterSeconds: 60,
            error: error.message
          };
        }
        return {
          success: false,
          error: error.message || 'Failed to send SMS OTP.'
        };
      }

      return {
        success: true,
        phoneE164,
        cooldownSeconds: 60
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Unable to connect to SMS OTP service.' };
    }
  },

  /**
   * Verify 6-digit SMS OTP via Supabase Phone Auth, attach Email + Password + Name,
   * and sync verified phone number into public.customers.
   */
  async verifySignupSmsOtpAndComplete(params: {
    phone: string;
    otp: string;
    email: string;
    password: string;
    name: string;
  }): Promise<AuthResponse> {
    if (!isSupabaseConfigured()) {
      return { user: null, error: new Error('Backend is not configured.') };
    }
    const cleanOtp = (params.otp || '').replace(/\D/g, '').trim();
    const cleanEmail = (params.email || '').trim().toLowerCase();
    const cleanName = (params.name || '').trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      return { user: null, error: new Error('Please enter the 6-digit SMS OTP.') };
    }

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        phone: params.phone,
        token: cleanOtp,
        type: 'sms'
      });

      if (error || !data?.session || !data?.user) {
        return {
          user: null,
          error: new Error(error?.message || 'Invalid or expired SMS OTP. Please try again.')
        };
      }

      // Attach email, password, and customer metadata so email/password login also works
      const { data: updatedData, error: updateErr } = await supabase.auth.updateUser({
        email: cleanEmail,
        password: params.password,
        data: {
          name: cleanName,
          full_name: cleanName,
          phone: params.phone,
          phone_verified: true
        }
      });

      if (updateErr) {
        return {
          user: null,
          error: new Error(updateErr.message || 'Phone verified, but failed to save email/password.')
        };
      }

      // Sync verified phone record in public.customers via Edge Function
      try {
        await fetch(`${supabaseUrl}/functions/v1/sms-otp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${data.session.access_token}`
          },
          body: JSON.stringify({
            action: 'sync-verified-customer',
            phone: params.phone,
            email: cleanEmail,
            name: cleanName
          })
        });
      } catch {
        // Non-blocking sync fallback
      }

      const finalUser = updatedData?.user || data.user;
      return {
        user: this.mapUser(finalUser),
        error: null
      };
    } catch (err: any) {
      return {
        user: null,
        error: new Error(err?.message || 'Unexpected error verifying SMS OTP.')
      };
    }
  }
};

export default authService;
