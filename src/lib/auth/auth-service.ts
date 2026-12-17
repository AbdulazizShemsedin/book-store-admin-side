import { apiClient } from '@/lib/api/client';
import { AdminSigninRequestBody, AdminSigninResponseBody } from '@/types/api';
import { UserProfile } from '@/types/domain';

const TOKEN_KEY = 'tewba_access_token';
const REFRESH_TOKEN_KEY = 'tewba_refresh_token';
const USER_KEY = 'tewba_user_profile';
const SESSION_ACTIVE_KEY = 'tewba_session_active';

/**
 * Authentication service handling login, session persistence, and logout.
 */
class AuthService {
  /**
   * Performs admin sign in using email and password via POST /admin/api/signin.
   * Backend sets HttpOnly session cookie on success.
   */
  async signin(email: string, pin: string): Promise<UserProfile> {
    const response = await apiClient.post<AdminSigninResponseBody>(
      '/admin/api/signin',
      { email, password: pin } as AdminSigninRequestBody,
      { skipAuth: true }
    );

    this.clearLocalSession();
    if (response?.token) sessionStorage.setItem(TOKEN_KEY, response.token);
    try {
      return await this.profile();
    } catch (error) {
      this.clearLocalSession();
      throw error;
    }
  }

  async profile(signal?: AbortSignal): Promise<UserProfile> {
    const user = await apiClient.get<UserProfile>('/admin/api/profile', { signal, cache: 'no-store' });
    if (!user?.id || !user.email || !user.role) throw new Error('Unable to load your admin profile.');
    if (!signal?.aborted) {
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `tewba_session_active=true; path=/; max-age=86400; SameSite=Lax${secure}`;
    }
    return user;
  }

  /**
   * Performs sign out by invalidating backend session cookie via POST /admin/api/signout
   * and purging session storage.
   */
  async signout(): Promise<void> {
    try {
      await apiClient.post('/admin/api/signout', {});
    } catch {
      // In case of network error, proceed with local cleanup
    } finally {
      this.clearLocalSession();
    }
  }

  clearLocalSession(): void {
    if (typeof window === 'undefined') return;
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_ACTIVE_KEY);
    if (typeof document !== 'undefined') {
      document.cookie = `${SESSION_ACTIVE_KEY}=; path=/; max-age=0; SameSite=Lax`;
    }
  }
}

export const authService = new AuthService();
