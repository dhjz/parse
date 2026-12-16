import Link from "next/link";
import AuthButton from "@/components/AuthButton";
import { siteConfig } from "@/config/site";

const NAV_LINKS = [
  { href: "https://www.shenzjd.com", label: "AI情报局" },
  { href: "https://panhub.shenzjd.com", label: "网盘搜索" },
  {
    href: "https://h5.lot-ml.com/ProductEn/Index/3d58b4cfe8b560c8",
    label: "流量卡",
  },
  { href: "https://tvbox.shenzjd.com/", label: "TVbox 接口" },
  { href: "https://navhub.shenzjd.com", label: "导航森林" },
  { href: "https://jietingche.shenzjd.com/", label: "停车月卡" },
  { href: "https://portfolio.shenzjd.com/products", label: "更多" },
];

export default function SiteHeader() {
  return (
    <header className="relative z-40 border-b border-border-subtle">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2">
        {/* 左上角密码登录按钮 */}
        <AuthButton />
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-lg px-2 py-1 text-base font-bold text-primary transition-colors hover:text-accent">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-mark.svg"
            alt=""
            className="h-7 w-7 rounded-lg"
          />
          <span className="whitespace-nowrap">{siteConfig.name}</span>
        </Link>
        <nav
          className="ml-auto hidden items-center gap-1 lg:flex"
          aria-label="站点导航">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm text-secondary transition-colors hover:bg-glass-2 hover:text-primary">
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
