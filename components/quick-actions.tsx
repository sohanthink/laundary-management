"use client";

import { Building2, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n-provider";

const ACTIONS: { href: string; label: string; icon: LucideIcon; color: string; match: (path: string) => boolean }[] = [
  {
    href: "/admin/send",
    label: "Hotel",
    icon: Building2,
    color: "bg-(--teal) hover:bg-(--teal-dark)",
    match: (path) => path === "/admin/send" || path.startsWith("/admin/send/") || path === "/admin/collect" || path.startsWith("/admin/collect/"),
  },
  {
    href: "/admin/counter",
    label: "Counter",
    icon: Store,
    color: "bg-(--walkin) hover:bg-(--walkin-dark)",
    match: (path) => path === "/admin/counter" || path.startsWith("/admin/counter/"),
  },
];

/** Hotel (send + collect) and Counter, always one tap away in the top bar. */
export function QuickActions() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav aria-label={t("Daily")} className="grid grid-cols-2 gap-2 max-md:order-last max-md:w-full md:flex">
      {ACTIONS.map(({ href, label, icon: Icon, color, match }) => {
        const current = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`inline-flex h-14 items-center justify-center gap-2 rounded-2xl px-5 text-lg font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--teal-soft) active:scale-[0.98] max-lg:min-w-18 max-lg:flex-col max-lg:gap-0.5 max-lg:px-3 max-lg:text-xs ${color} ${
              current ? "outline-3 outline-offset-2 outline-(--ink)" : ""
            }`}
          >
            <Icon className="size-6 max-lg:size-5" aria-hidden />
            {t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
