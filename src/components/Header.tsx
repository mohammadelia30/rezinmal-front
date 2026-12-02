"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { CartLink } from "@/components/CartLink";
import { SiteSearch } from "@/components/SiteSearch";
import { Container } from "@/components/Container";
import { MenuIcon, UserIcon } from "@/components/icons";
import { navLinks } from "@/data/home";

type NavItem = {
  label: string;
  href: string;
};

type HeaderProps = {
  links?: readonly NavItem[];
};

export function Header({ links = navLinks }: HeaderProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-[60] bg-[#f6f1e7]/95 backdrop-blur-sm md:bg-background/95">
      {/* Mobile — Figma 25:93 */}
      <div className="md:hidden">
        <div
          className="grid h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3"
          dir="ltr"
        >
          <button
            type="button"
            className="relative z-10 rounded-lg p-1.5 text-[#33203c] transition hover:bg-brand-mist"
            aria-label={open ? "بستن منو" : "باز کردن منو"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <MenuIcon className="h-6 w-6" />
          </button>

          <BrandLogo
            className="mx-auto min-w-0 justify-center gap-1.5 overflow-hidden"
            imageClassName="h-7 w-7 shrink-0 rounded-full object-cover"
            textClassName="truncate text-base font-bold text-brand"
            size={28}
          />

          <div className="relative z-10 flex items-center gap-1 text-[#33203c]">
            <Link
              href="/search"
              aria-label="جست‌وجو"
              className="inline-flex size-10 items-center justify-center rounded-lg"
              onClick={() => setOpen(false)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden
                className="size-5"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </Link>
            <CartLink mobile />
            <Link
              href="/dashboard"
              aria-label="حساب کاربری"
              className="inline-flex size-10 items-center justify-center rounded-lg"
            >
              <Image
                src="/images/figma/icon-user-mobile.svg"
                alt=""
                width={17}
                height={17}
                className="size-[17px]"
              />
            </Link>
          </div>
        </div>

        {open ? (
          <nav
            className="border-t border-brand-soft/40 bg-[#f6f1e7] px-4 py-3"
            aria-label="منوی موبایل"
            dir="rtl"
          >
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={`${link.href}-${link.label}-m`}>
                  <Link
                    href={link.href}
                    className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#4a3a50] transition hover:bg-brand-mist hover:text-brand"
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      {/* Desktop */}
      <Container className="relative hidden h-16 items-center justify-between md:flex md:h-20">
        <BrandLogo className="relative z-10" />

        <nav
          className="absolute inset-x-0 flex items-center justify-center gap-4 px-24 lg:gap-8 xl:gap-10"
          aria-label="منوی اصلی"
        >
          {links.map((link) => (
            <Link
              key={`${link.href}-${link.label}`}
              href={link.href}
              className="whitespace-nowrap text-sm text-[#4a3a50] transition-colors hover:text-brand lg:text-base"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="relative z-10 flex items-center gap-3 text-foreground">
          <SiteSearch className="w-44 xl:w-56" />
          <CartLink />
          <Link
            href="/dashboard"
            aria-label="حساب کاربری"
            className="rounded-lg p-2 transition hover:bg-brand-mist hover:text-brand"
          >
            <UserIcon className="h-5 w-5" />
          </Link>
        </div>
      </Container>
    </header>
  );
}
