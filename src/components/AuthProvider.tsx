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
  const [showPassword, setShowPassword] = useState(false);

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
    setShowPassword(false);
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
      setShowPassword(false);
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
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={closeLogin}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-login-title"
            className="relative w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b0b14] p-6 text-white shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={closeLogin}
              aria-label="关闭登录弹窗"
              className="absolute right-4 top-4 rounded-lg p-1 text-gray-400 transition-colors hover:bg-white/10 hover:text-white">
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
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent/15 text-accent">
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
                className="text-lg font-bold text-white">
                密码登录
              </h2>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-gray-300">
              输入访问密码登录后即可解析下载视频
            </p>

            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div className="relative">
                <input
                  ref={inputRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="请输入访问密码"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 pr-11 text-base tracking-wide text-white caret-white outline-none transition-colors placeholder:text-gray-400 focus:border-accent/70 focus:bg-white/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                  title={showPassword ? "隐藏密码" : "显示密码"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white">
                  {showPassword ? (
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth={1.8}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth={1.8}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </button>
              </div>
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
