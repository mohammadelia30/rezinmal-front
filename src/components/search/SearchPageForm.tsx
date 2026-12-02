"use client";

import { SiteSearch } from "@/components/SiteSearch";

/** کادر جست‌وجوی صفحهٔ /search؛ روی موبایل از هدر به این‌جا می‌آیند. */
export function SearchPageForm({ initialQuery = "" }: { initialQuery?: string }) {
  return (
    <div className="mt-4 md:mt-5">
      <SiteSearch key={initialQuery} autoFocus={!initialQuery} />
    </div>
  );
}
