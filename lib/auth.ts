import { COOKIE_AUTH, COOKIE_MARKER } from '@/lib/authMode';
import { UserRole, OnboardingStatus } from '@/types/user';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  isNewUser?: boolean;
  onboardingStatus?: OnboardingStatus;
  user: {
    id: string;
    name: string;
    email?: string;
    phoneNumber: string;
    role: UserRole | string;
    profilePicture?: string;
    emailVerified: boolean;
    phoneVerified: boolean;
    onboardingCompleted?: boolean;
    onboardingStatus?: OnboardingStatus;
    googleId?: string;
  };
}

export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
}

class AuthService {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

  async sendPhoneCode(phoneNumber: string): Promise<{ message: string }> {
    const response = await fetch(`${this.baseUrl}/auth/send-phone-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber }),
    });
    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Failed to send code');
    }
    return response.json();
  }

  async verifyPhoneCode(phoneNumber: string, verificationCode: string): Promise<{ message: string }> {
    const response = await fetch(`${this.baseUrl}/auth/verify-phone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber, verificationCode }),
    });
    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Invalid code');
    }
    return response.json();
  }

  async updateMyProfile(data: Partial<{ phoneNumber: string }>): Promise<any> {
    const token = this.getAccessToken();
    const response = await fetch(`${this.baseUrl}/users/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Failed to update profile');
    }
    return response.json();
  }

  async registerWithPhone(data: {
    name: string;
    phoneNumber: string;
    email?: string;
    role?: string;
  }): Promise<AuthTokens> {
    const response = await fetch(`${this.baseUrl}/auth/register/phone`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, deviceInfo: this.getDeviceInfo() }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Registration failed");
    }

    const tokens: AuthTokens = await response.json();
    this.storeTokens(tokens);
    return tokens;
  }

  async registerWithEmail(data: {
    name: string;
    email: string;
    password: string;
    phoneNumber?: string;
    role?: string;
  }): Promise<AuthTokens> {
    const response = await fetch(`${this.baseUrl}/auth/register/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, deviceInfo: this.getDeviceInfo() }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Registration failed");
    }

    const tokens: AuthTokens = await response.json();
    this.storeTokens(tokens);
    return tokens;
  }

  async loginWithPhone(phoneNumber: string, verificationCode: string): Promise<AuthTokens> {
    const response = await fetch(`${this.baseUrl}/auth/login/phone`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phoneNumber,
        verificationCode,
        deviceInfo: this.getDeviceInfo(),
      }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Login failed");
    }

    const tokens: AuthTokens = await response.json();
    this.storeTokens(tokens);
    return tokens;
  }

  async loginWithEmail(email: string, password: string): Promise<AuthTokens> {
    const response = await fetch(`${this.baseUrl}/auth/login/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        deviceInfo: this.getDeviceInfo(),
      }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Login failed");
    }

    const tokens: AuthTokens = await response.json();
    this.storeTokens(tokens);
    return tokens;
  }

  /**
   * Google sign-in with PKCE: we keep a secret (verifier) in this tab and send only its hash.
   * The server comes back with a one-time code, never tokens in the URL, and the code is
   * useless without the verifier, so a crafted callback link can't sign anyone in.
   */
  async loginWithGoogle(): Promise<void> {
    const b64url = (bytes: Uint8Array) =>
      btoa(String.fromCharCode(...Array.from(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = b64url(new Uint8Array(digest));
    sessionStorage.setItem('hh_oauth_verifier', verifier);
    window.location.href = `${this.baseUrl}/auth/google?state=${encodeURIComponent(`web:${challenge}`)}`;
  }

  async loginWithApple(): Promise<void> {
    window.location.href = `${this.baseUrl}/auth/apple`;
  }

  /**
   * Request password reset
   */
  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const response = await fetch(`${this.baseUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Failed to send password reset email");
    }

    return response.json();
  }

  /**
   * Validate reset token
   */
  async validateResetToken(token: string): Promise<{ valid: boolean; email?: string }> {
    const response = await fetch(`${this.baseUrl}/auth/validate-reset-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      return { valid: false };
    }

    return response.json();
  }

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const response = await fetch(`${this.baseUrl}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || "Failed to reset password");
    }

    return response.json();
  }


  async logout(): Promise<void> {
    const accessToken = this.getAccessToken();
    if (accessToken) {
      try {
        await fetch(`${this.baseUrl}/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
        });
      } catch (error) {
        console.error("Logout API call failed:", error);
      }
    }
    this.clearTokens();
  }

  async refreshToken(): Promise<AuthTokens | null> {
    // Cookie mode: the refresh cookie is sent automatically, nothing to put in the body
    const refreshToken = COOKIE_AUTH ? '' : this.getRefreshToken();
    if (!COOKIE_AUTH && !refreshToken) return null;

    try {
      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(COOKIE_AUTH ? {} : { refreshToken }),
      });

      if (!response.ok) {
        this.clearTokens();
        return null;
      }

      const tokens: AuthTokens = await response.json();
      this.storeTokens(tokens);
      return tokens;
    } catch (error) {
      this.clearTokens();
      return null;
    }
  }

  isTokenExpired(): boolean {
    const accessToken = this.getAccessToken();
    if (!accessToken) return true;
    // Cookie mode: the token isn't readable here; the API answers 401 when it has expired
    if (accessToken === COOKIE_MARKER) return false;

    try {
      // Decode JWT token to check expiration
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const currentTime = Date.now() / 1000;
      return payload.exp < currentTime;
    } catch (error) {
      console.error('Error decoding token:', error);
      return true;
    }
  }

  async ensureValidToken(): Promise<boolean> {
    if (!this.isLoggedIn()) return false;

    if (this.isTokenExpired()) {
      const newTokens = await this.refreshToken();
      return !!newTokens;
    }

    return true;
  }

  async verifyToken(): Promise<boolean> {
    const accessToken = this.getAccessToken();
    if (!accessToken) return false;

    // If expired, try refreshing first
    if (this.isTokenExpired()) {
      console.warn("Access token expired, attempting refresh...");
      const refreshed = await this.refreshToken();
      return !!refreshed;
    }

    try {
      const response = await fetch(`${this.baseUrl}/auth/verify-token`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (response.status === 401) {
        console.warn("Access token invalid, attempting refresh...");
        const refreshed = await this.refreshToken();
        return !!refreshed;
      }

      return response.ok;
    } catch (error) {
      console.error("Token verification failed:", error);
      return false;
    }
  }

  async getProfile() {
    const accessToken = this.getAccessToken();
    if (!accessToken) return null;

    try {
      const response = await fetch(`${this.baseUrl}/auth/profile`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) return null;
      const { user } = await response.json();
      return user;
    } catch (error) {
      return null;
    }
  }



  isValidPhoneNumber(phoneNumber: string): boolean {
    return /^\+[1-9]\d{1,14}$/.test(phoneNumber);
  }

  isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  formatPhoneNumber(phoneNumber: string): string {
    return phoneNumber.replace(/[^\d+]/g, '');
  }

  private storeTokens(tokens: AuthTokens): void {
    if (typeof window === "undefined") return;
    if (COOKIE_AUTH) {
      // The session lives in httpOnly cookies; keep only the marker (callers read it back)
      tokens.accessToken = COOKIE_MARKER;
      tokens.refreshToken = '';
      localStorage.setItem("accessToken", COOKIE_MARKER);
      localStorage.removeItem("refreshToken");
    } else {
      localStorage.setItem("accessToken", tokens.accessToken);
      localStorage.setItem("refreshToken", tokens.refreshToken);
    }

    // Normalise: backend may send _id or id depending on serialisation path
    const user = tokens.user as any;
    const normalisedUser = {
      ...user,
      id: user.id ?? user._id ?? '',
    };

    localStorage.setItem("user", JSON.stringify(normalisedUser));
  }

  getAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("accessToken");
  }

  private getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("refreshToken");
  }

  getStoredUser() {
    if (typeof window === "undefined") return null;
    const userStr = localStorage.getItem("user");
    if (!userStr) return null;
    const user = JSON.parse(userStr);
    // Normalise id on read so existing sessions are fixed immediately
    return { ...user, id: user.id ?? user._id ?? '' };
  }

  private clearTokens(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
  }

  private getDeviceInfo() {
    if (typeof window === "undefined") return {};
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      screen: { width: screen.width, height: screen.height },
      timestamp: new Date().toISOString(),
    };
  }

  isLoggedIn(): boolean {
    return !!this.getAccessToken();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Google Onboarding API
  // ══════════════════════════════════════════════════════════════════════════

  async getOnboardingStatus(): Promise<{
    onboardingStatus: OnboardingStatus;
    role: UserRole;
    phoneNumber: string | null;
    name: string;
    email: string | null;
    profilePicture: string | null;
  } | null> {
    const token = this.getAccessToken();
    if (!token) return null;

    try {
      const response = await fetch(`${this.baseUrl}/auth/onboarding/status`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return null;
      return response.json();
    } catch {
      return null;
    }
  }

  async selectOnboardingRole(role: string): Promise<{ onboardingStatus: string; role: string }> {
    const token = this.getAccessToken();
    const response = await fetch(`${this.baseUrl}/auth/onboarding/select-role`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Failed to select role');
    }

    return response.json();
  }

  async setOnboardingPhone(phoneNumber: string): Promise<{ onboardingStatus: string; phoneNumber: string }> {
    const token = this.getAccessToken();
    const response = await fetch(`${this.baseUrl}/auth/onboarding/set-phone`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ phoneNumber }),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Failed to set phone number');
    }

    return response.json();
  }

  async completeOnboarding(): Promise<AuthTokens> {
    const token = this.getAccessToken();
    const response = await fetch(`${this.baseUrl}/auth/onboarding/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.message || 'Failed to complete onboarding');
    }

    const tokens: AuthTokens = await response.json();
    this.storeTokens(tokens);
    return tokens;
  }
}

export const authService = new AuthService();