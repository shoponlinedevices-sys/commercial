import { API_BASE_URL } from './api-config';
import { AUTH_SESSION_EXPIRES_AT_KEY, authService } from '../services/auth.service';

class ApiClient {
  private accessToken: string | null = null;
  private isRefreshing = false;
  private refreshPromise: Promise<string | null> | null = null;

  setAccessToken(token: string) {
    this.accessToken = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', token);
    }
  }

  getAccessToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('access_token') || this.accessToken;
    }
    return this.accessToken;
  }

  clearTokens() {
    this.accessToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('auth_session_expires_at');
      localStorage.removeItem('user');
    }
  }

  private getHeaders(includeContentType = true): HeadersInit {
    const headers: HeadersInit = {};

    if (includeContentType) {
      headers['Content-Type'] = 'application/json';
    }

    const token = this.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (typeof window === 'undefined') return null;

    if (this.isSessionExpired()) {
      this.clearTokens();
      window.location.href = '/login';
      return null;
    }

    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) return null;

    try {
      const response = await authService.refreshToken(refreshToken);
      return response.access_token;
    } catch (error) {
      console.error('Failed to refresh token:', error);
      this.clearTokens();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      return null;
    }
  }

  private isSessionExpired(): boolean {
    const expiresAt = localStorage.getItem(AUTH_SESSION_EXPIRES_AT_KEY);
    if (expiresAt === null) return true;

    const expiryTime = Number(expiresAt);
    return !Number.isFinite(expiryTime) || Date.now() >= expiryTime;
  }

  async request<T>(
    endpoint: string,
    options: RequestInit = {},
    customBaseUrl?: string
  ): Promise<T> {
    const baseUrl = customBaseUrl || API_BASE_URL;
    const url = `${baseUrl}${endpoint}`;
    const config: RequestInit = {
      ...options,
      cache: options.cache || 'no-store',
      headers: {
        ...this.getHeaders(options.body !== undefined),
        ...options.headers,
      },
    };

    if (
      typeof window !== 'undefined' &&
      this.getAccessToken() &&
      !['/auth/login', '/auth/register'].includes(endpoint) &&
      this.isSessionExpired()
    ) {
      this.clearTokens();
      window.location.href = '/login';
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const response = await fetch(url, config);
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;

    if (response.status === 401 && endpoint === '/auth/login') {
      throw new Error('Tài khoản đăng nhập chưa đúng, vui lòng kiểm tra lại');
    }

    if (response.status === 401) {
      if (!this.isRefreshing) {
        this.isRefreshing = true;
        this.refreshPromise = this.refreshAccessToken();
      }

      const newToken = await this.refreshPromise;
      this.isRefreshing = false;
      this.refreshPromise = null;

      if (newToken) {
        this.setAccessToken(newToken);
        config.headers = {
          ...this.getHeaders(options.body !== undefined),
          ...options.headers,
        };
        const retryResponse = await fetch(url, config);
        const retryText = await retryResponse.text();
        const retryData = retryText ? JSON.parse(retryText) : null;

        if (!retryResponse.ok) {
          throw new Error(retryData?.message || `Yêu cầu không thành công (mã ${retryResponse.status})`);
        }

        return retryData as T;
      } else {
        throw new Error('Xác thực không thành công');
      }
    }

    if (!response.ok) {
      throw new Error(data?.message || `Yêu cầu không thành công (mã ${response.status})`);
    }

    return data as T;
  }

  async get<T>(endpoint: string, customBaseUrl?: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' }, customBaseUrl);
  }

  async post<T>(endpoint: string, body: any, customBaseUrl?: string): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    }, customBaseUrl);
  }

  async put<T>(endpoint: string, body: any, customBaseUrl?: string): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    }, customBaseUrl);
  }

  async delete<T>(endpoint: string, customBaseUrl?: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' }, customBaseUrl);
  }
}

export const apiClient = new ApiClient();
