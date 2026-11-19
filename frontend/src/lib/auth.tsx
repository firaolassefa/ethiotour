"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import type { Role } from "@/types";

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  name: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  setAccessToken: (token: string | null) => void;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  accessToken: null,
  login: async () => {},
  logout: async () => {},
  setUser: () => {},
  setAccessToken: () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

// In-memory access token (avoids XSS from localStorage)
let _accessToken: string | null = null;

export function getAccessToken(): string | null {
  return _accessToken;
}

export function setTokens(accessToken: string, role: Role | string): void {
  _accessToken = accessToken;
  if (typeof document !== "undefined") {
    document.cookie = `userRole=${role}; path=/; SameSite=Lax`;
  }
}

export function clearTokens(): void {
  _accessToken = null;
  if (typeof document !== "undefined") {
    document.cookie = "userRole=; path=/; max-age=0";
  }
}

let refreshPromise: Promise<{
  accessToken: string;
  user: {
    id: string;
    role: string;
    email: string;
    tourist?: { name: string };
    serviceProvider?: { businessName: string };
  };
}> | null = null;
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = import("axios")
      .then(({ default: axios }) => {
        const apiBase =
          process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
        return axios
          .post(
            `${apiBase}/api/v1/auth/refresh`,
            {},
            { withCredentials: true, timeout: 8000 },
          )
          .then(
            (res) =>
              res.data.data as {
                accessToken: string;
                user: {
                  id: string;
                  role: string;
                  email: string;
                  tourist?: { name: string };
                  serviceProvider?: { businessName: string };
                };
              },
          );
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);

  const setAccessToken = useCallback((token: string | null) => {
    _accessToken = token;
    setAccessTokenState(token);
  }, []);

  useEffect(() => {
    // Guard against React 18 StrictMode double-invocation in development.
    // Without this, the first call succeeds and rotates the refresh token;
    // the second call immediately fires with the now-deleted token → 401.
    let cancelled = false;

    const restore = async () => {
      try {
        const { accessToken: token, user: u } = await refreshSession();
        if (cancelled) return;
        setTokens(token, u.role);
        setAccessToken(token);
        setUser({
          id: u.id,
          role: u.role as Role,
          email: u.email,
          name: u.tourist?.name ?? u.serviceProvider?.businessName ?? u.email,
        });
      } catch {
        // No valid refresh token or the API is unavailable. Never leave a stale
        // in-memory token behind; the page guard will redirect to public login.
        clearTokens();
        setAccessToken(null);
        setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void restore();

    return () => {
      cancelled = true;
    };
  }, [setAccessToken]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { default: axios } = await import("axios");
      const API_BASE =
        process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
      const res = await axios.post(
        `${API_BASE}/api/v1/auth/login`,
        { email, password },
        { withCredentials: true },
      );
      const { accessToken: token, user: u } = res.data.data as {
        accessToken: string;
        user: {
          id: string;
          role: string;
          email: string;
          tourist?: { name: string };
          serviceProvider?: { businessName: string };
        };
      };
      setTokens(token, u.role);
      setAccessToken(token);
      setUser({
        id: u.id,
        role: u.role as Role,
        email: u.email,
        name: u.tourist?.name ?? u.serviceProvider?.businessName ?? u.email,
      });
    },
    [setAccessToken],
  );

  const logout = useCallback(async () => {
    try {
      const { default: axios } = await import("axios");
      const API_BASE =
        process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
      await axios.post(
        `${API_BASE}/api/v1/auth/logout`,
        {},
        { withCredentials: true },
      );
    } catch {
      // ignore
    } finally {
      clearTokens();
      setAccessToken(null);
      setUser(null);
    }
  }, [setAccessToken]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        accessToken,
        login,
        logout,
        setUser,
        setAccessToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
