"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { findActive } from "@/components/admin-sections";
import { useT } from "@/components/i18n-provider";

/**
 * Goes one step up in the app. Hidden when that step is Daily HOME —
 * staff already have the HOME button for that.
 */
export function BackButton({ homeHref }: { homeHref: string }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onHome = pathname === homeHref;

  function parentHref(): string {
    // Office / Setup / System on HOME → Daily
    if (onHome) return homeHref;

    // Send / Collect for one hotel → hotel list
    if ((pathname === "/admin/send" || pathname === "/admin/collect") && searchParams.get("hotel")) {
      return pathname;
    }

    // Send / Collect hotel list, or Counter → Daily
    if (pathname === "/admin/send" || pathname === "/admin/collect" || pathname === "/admin/counter") {
      return homeHref;
    }

    const menu = homeHref === "/admin" ? findActive(pathname)?.section : undefined;
    return menu && menu !== "daily" ? `${homeHref}?s=${menu}` : homeHref;
  }

  const parent = parentHref();
  // No Back when the only useful step is HOME (Daily, or the Hotel/Counter entry screens).
  if (parent === homeHref) return null;

  function goBack() {
    // Same path with different query (e.g. /admin/send?hotel=… → /admin/send) needs an explicit URL.
    if (parent === pathname || parent.startsWith(`${pathname}?`)) {
      window.location.assign(parent);
      return;
    }
    router.push(parent);
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex h-14 items-center gap-2 rounded-2xl border-2 border-(--line) bg-white px-5 text-lg font-bold text-(--ink) transition hover:border-(--ink) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--teal-soft) active:scale-[0.98]"
    >
      <ArrowLeft className="size-6" aria-hidden />
      {t("Back")}
    </button>
  );
}
