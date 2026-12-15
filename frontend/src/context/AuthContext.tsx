import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { ApiError, api, errorMessage, setSessionExpiredHandler } from "../api/client";
import { flushAllSaves } from "../api/pendingSaves";
import type { User } from "../api/types";
import { ErrorState, Spinner } from "../components/ui";

interface Auth {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ask the server who we are. This also sets the CSRF cookie needed to log in.
  const loadUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUser(await api.me());
    } catch (e) {
      // 401 just means "not logged in"; anything else is a real problem.
      if (!(e instanceof ApiError && e.status === 401)) setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    void loadUser();
  }, [loadUser]);

  async function login(email: string, password: string) {
    setUser(await api.login(email, password));
  }

  async function register(name: string, email: string, password: string) {
    setUser(await api.register(name, email, password));
  }

  async function logout() {
    // Saving needs the session, so finish before ending it.
    if (!(await flushAllSaves())) {
      throw new ApiError(0, "You're still logged in, because your latest changes aren't saved yet.");
    }
    await api.logout();
    // A full page load clears all in-memory state before the next user logs in.
    window.location.assign("/login");
  }

  if (loading) return <Spinner label="Loading…" />;
  if (error) return <ErrorState message={error} onRetry={loadUser} />;
  return <AuthContext value={{ user, login, register, logout }}>{children}</AuthContext>;
}

/** Route guard: sends visitors to the login page, then back to where they were. */
export function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
