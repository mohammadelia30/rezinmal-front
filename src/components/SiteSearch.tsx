"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * جست‌وجوی سراسری سایت.
 *
 * فرم با method=get و action=/search کار می‌کند حتی اگر JS هنوز
 * لود نشده باشد (مخصوصاً روی موبایل). با JS، همان مسیر با router
 * طی می‌شود تا حس SPA بماند.
 */
export function SiteSearch({
  className = "",
  autoFocus = false,
  onDone,
}: {
  className?: string;
  autoFocus?: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");

  // عمداً از useSearchParams استفاده نمی‌شود: این هوک هر صفحه‌ای را که
  // هدر دارد از حالت prerender ایستا خارج می‌کند و بیلد را می‌شکند.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("q");
    if (query) setValue(query);
  }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    const query = value.trim();
    if (!query) {
      event.preventDefault();
      return;
    }
    // با JS به همان آدرس می‌رویم؛ بدون JS مرورگر خود فرم را submit می‌کند
    event.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query)}`);
    onDone?.();
  };

  return (
    <form
      action="/search"
      method="get"
      role="search"
      onSubmit={submit}
      className={`relative ${className}`}
    >
      <input
        type="search"
        name="q"
        value={value}
        autoFocus={autoFocus}
        enterKeyHint="search"
        onChange={(event) => setValue(event.target.value)}
        placeholder="جست‌وجوی محصول..."
        aria-label="جست‌وجو در محصولات"
        className="min-h-11 w-full rounded-xl border border-[#e6dcc2] bg-white px-4 py-2 pe-12 text-right text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
      />
      <button
        type="submit"
        aria-label="جست‌وجو"
        className="absolute end-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:text-brand"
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
      </button>
    </form>
  );
}
