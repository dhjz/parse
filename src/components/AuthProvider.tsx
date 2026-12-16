"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface AuthContextValue {
  authenticated: boolean | null;
  requireLogin: () => Promise<boolean>;
  openLogin: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth 必须在 AuthProvider 内使用");
  return ctx;
}

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const pendingResolversRef = useRef<Array<(ok: boolean) => void>>([]);
  const sessionPromiseRef = useRef<Promise<boolean> | null>(null);

  const checkSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const data = await res.json();
      const ok = data?.data?.authenticated === true;
      setAuthenticated(ok);
      return ok;
    } catch {
      setAuthenticated(false);
      return false;
    }
  }, []);

  useEffect(() => {
    sessionPromiseRef.current = checkSession();
  }, [checkSession]);

  const openLogin = useCallback(() => {
    setError("");
    setShowLogin(true);
  }, []);

  const resolvePending = useCallback((ok: boolean) => {
    const resolvers = pendingResolversRef.current;
    pendingResolversRef.current = [];
    resolvers.forEach((resolve) => resolve(ok));
  }, []);

  const closeLogin = useCallback(() => {
    setShowLogin(false);
    setPassword("");
    setError("");
    resolvePending(false);
  }, [resolvePending]);

  const requireLogin = useCallback(async (): Promise<boolean> => {
    if (authenticated === true) return true;
    if (authenticated === null) {
      const checked = await (sessionPromiseRef.current ?? checkSession());
      if (checked) return true;
    }
    return new Promise<boolean>((resolve) => {
      pendingResolversRef.current.push(resolve);
      setError("");
      setShowLogin(true);
    });
  }, [authenticated, checkSession]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // 网络失败也清本地状态，避免界面卡在已登录
    }
    setAuthenticated(false);
  }, []);

  useEffect(() => {
    if (!showLogin) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLogin();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showLogin, closeLogin]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!password) {
      setError("请输入密码");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.code !== 200) {
        setError(data?.msg || "密码错误");
        return;
      }
      setAuthenticated(true);
      setShowLogin(false);
      setPassword("");
      resolvePending(true);
    } catch {
      setError("登录失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({ authenticated, requireLogin, openLogin, logout }),
    [authenticated, requireLogin, openLogin, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {showLogin && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={closeLogin}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-login-title"
            className="glass-card iridescent-border relative w-full max-w-sm p-6"
            onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={closeLogin}
              aria-label="关闭登录弹窗"
              className="absolute right-4 top-4 rounded-lg p-1 text-muted transition-colors hover:bg-glass-2 hover:text-primary">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>

            <div className="mb-1 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent/10 text-accent">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16.5 10.5V7.5a4.5 4.5 0 10-9 0v3m-1.5 0h12a1.5 1.5 0 011.5 1.5v6a1.5 1.5 0 01-1.5 1.5h-12A1.5 1.5 0 013 18v-6a1.5 1.5 0 011.5-1.5z"
                  />
                </svg>
              </span>
              <h2
                id="password-login-title"
                className="text-lg font-bold text-primary">
                密码登录
              </h2>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-secondary">
              输入访问密码登录后即可解析下载视频
            </p>

            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <input
                ref={inputRef}
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="请输入访问密码"
                autoComplete="current-password"
                className="w-full rounded-xl border border-border-medium bg-glass-2 px-3 py-2.5 text-sm text-primary outline-none transition-colors placeholder:text-muted focus:border-accent/60"
              />
              {error && (
                <p className="text-xs text-red-400" role="alert">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "登录中..." : "登录"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}
