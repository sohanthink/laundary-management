"use client";

import { useT } from "@/components/i18n-provider";

/** Instant placeholder while a shop screen loads. Matches the till layout. */
export function AdminLoading() {
  const t = useT();
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <p className="sr-only">{t("Loading")}</p>
      <div className="h-10 w-56 animate-pulse rounded-2xl bg-white/80" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="min-h-32 animate-pulse rounded-2xl border-2 border-(--line) bg-white" />
        ))}
      </div>
    </div>
  );
}
