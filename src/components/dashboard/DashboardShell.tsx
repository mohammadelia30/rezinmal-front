"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Container } from "@/components/Container";
import { Header } from "@/components/Header";
import {
  clearUserSession,
  formatPhoneDisplay,
  getUserDisplayName,
  readUserSession,
  type UserSession,
} from "@/lib/auth-flow";

const navItems = [
  { href: "/dashboard", label: "خلاصه", exact: true },
  { href: "/dashboard/orders", label: "سفارش‌ها", exact: false },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها", exact: false },
  { href: "/dashboard/addresses", label: "آدرس‌ها", exact: false },
  { href: "/dashboard/inbox", label: "پیام‌ها", exact: false },
  { href: "/dashboard/profile", label: "پروفایل", exact: false },
] as const;

export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserSession | null>(null);

  useEffect(() => {
    const session = readUserSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    setUser(session);
  }, [router]);

  const handleLogout = () => {
    clearUserSession();
    router.push("/login");
  };

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f1e7] text-sm text-muted">
        در حال بارگذاری...
      </div>
    );
  }

  const displayName = getUserDisplayName(user);

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f1e7]">
      <Header />

      <main className="flex-1 pb-6 pt-4 sm:py-8">
        <Container>
          <div className="mb-4 flex items-start justify-between gap-3 sm:mb-8 sm:items-end">
            <div className="min-w-0 text-right">
              <p className="text-xs text-muted sm:text-sm">حساب کاربری</p>
              <h1 className="mt-0.5 truncate text-xl font-bold text-foreground sm:mt-1 sm:text-3xl">
                سلام، {displayName}
              </h1>
              <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm" dir="ltr">
                {formatPhoneDisplay(user.phone)}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 rounded-xl border border-[#e6dcc2] bg-white px-3 py-2 text-xs font-medium text-[#8a3a3a] transition hover:bg-[#fff5f5] sm:px-4 sm:text-sm"
            >
              خروج
            </button>
          </div>

          <div className="grid gap-4 sm:gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
            <aside className="rounded-2xl bg-white p-2 shadow-[0_4px_20px_rgba(78,42,84,0.06)] sm:p-3">
              <nav aria-label="منوی داشبورد">
                <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-2">
                  {navItems.map((item) => {
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);

                    return (
                      <li key={item.href} className="min-w-0">
                        <Link
                          href={item.href}
                          className={`flex min-h-11 items-center justify-center rounded-xl px-2 py-2.5 text-center text-xs font-medium transition sm:min-h-0 sm:justify-start sm:px-4 sm:py-3 sm:text-sm lg:text-right ${
                            active
                              ? "bg-brand text-white"
                              : "text-[#4a3a50] hover:bg-brand-mist hover:text-brand"
                          }`}
                        >
                          <span className="line-clamp-1">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </aside>

            <section className="min-w-0">{children}</section>
          </div>
        </Container>
      </main>
    </div>
  );
}
