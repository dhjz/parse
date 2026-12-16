"use client";
import { useAuth } from "@/components/AuthProvider";

export default function AuthButton() {
  const { authenticated, openLogin, logout } = useAuth();

  if (authenticated) {
    return (
      <button
        type="button"
        onClick={() => {
          void logout();
        }}
        title="点击退出登录"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-medium bg-glass-2 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-glass-3">
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          strokeWidth={1.8}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-7.5A2.25 2.25 0 003.75 5.25v13.5A2.25 2.25 0 006 21h7.5a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12"
          />
        </svg>
        <span>退出登录</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openLogin}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-medium bg-glass-2 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-glass-3">
      <svg
        className="h-3.5 w-3.5"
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
      <span>登录</span>
    </button>
  );
}
