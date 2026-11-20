import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { TIME_ZONE } from "@/server/dates";
import { getLocale, getT } from "@/server/i18n";
import { formatMoney } from "@/server/money";
import { getHomeStats, getMonthMoney } from "@/server/modules/dashboard/queries";

/** Compact money and piece cards for the owner. Kept off Daily so staff do not see them all day. */
export async function MoneySummary() {
  const [t, locale, stats, money] = await Promise.all([getT(), getLocale(), getHomeStats(), getMonthMoney()]);
  const monthName = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date());

  return (
    <div className="space-y-4">
      <section aria-labelledby="now" className="space-y-1.5">
        <h2 id="now" className="text-sm font-semibold text-(--ink)">
          {t("Now")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <MiniStat
            href="/admin/hotels"
            label={t("To collect")}
            value={formatMoney(stats.totalDue + stats.walkInDue)}
            lines={[
              [t("Hotels"), formatMoney(stats.totalDue)],
              [t("Walk-in"), formatMoney(stats.walkInDue)],
            ]}
            tone={stats.totalDue + stats.walkInDue > 0 ? "warn" : "good"}
          />
          <MiniStat
            href="/admin/tracking"
            label={t("Our pieces at hotels")}
            value={String(stats.atHotels)}
            lines={[[t("Hotel items with us"), String(stats.itemsWithUs)]]}
          />
          <MiniStat
            href="/admin/invoices?status=UNPAID&from=2000-01-01"
            label={t("Unpaid invoices")}
            value={String(stats.unpaidInvoices)}
            tone={stats.unpaidInvoices > 0 ? "warn" : "default"}
          />
        </div>
      </section>
      <section aria-labelledby="this-month" className="space-y-1.5">
        <h2 id="this-month" className="text-sm font-semibold capitalize text-(--ink)">
          {monthName}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <MiniStat
            href="/admin/overview"
            label={t("Earned")}
            value={formatMoney(money.revenue)}
            lines={[
              [t("Hotels"), formatMoney(money.hotelEarned)],
              [t("Walk-in"), formatMoney(money.walkInEarned)],
            ]}
          />
          <MiniStat href="/admin/expenses" label={t("Spent")} value={formatMoney(money.expenses)} tone="warn" />
          <MiniStat
            href="/admin/overview"
            label={money.estimatedProfit >= 0 ? t("Profit") : t("Loss")}
            value={formatMoney(Math.abs(money.estimatedProfit))}
            lines={[[t("Earned − Spent"), ""]]}
            tone={money.estimatedProfit >= 0 ? "good" : "bad"}
          />
        </div>
      </section>
    </div>
  );
}

function MiniStat({
  href,
  label,
  value,
  lines = [],
  tone = "default",
}: {
  href: string;
  label: string;
  value: string;
  lines?: [string, string][];
  tone?: "default" | "warn" | "good" | "bad";
}) {
  const color =
    tone === "warn" ? "text-amber-700" : tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-700" : "text-(--ink)";
  return (
    <Link
      href={href}
      className="group flex flex-wrap items-end justify-between gap-x-3 gap-y-1 rounded-2xl border-2 border-(--line) bg-white px-4 py-3 transition hover:border-(--teal) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--teal-soft) active:scale-[0.98]"
    >
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-sm font-semibold text-(--muted)">
          {label}
          <ChevronRight className="size-4 shrink-0 group-hover:text-(--teal)" aria-hidden />
        </span>
        <span className={`block whitespace-nowrap text-xl font-bold leading-tight tabular-nums xl:text-2xl ${color}`}>{value}</span>
      </span>
      {lines.length > 0 && (
        <span className="space-y-0.5 text-xs text-(--muted)">
          {lines.map(([name, amount]) => (
            <span key={name} className="flex justify-between gap-3">
              <span>{name}</span>
              <span className="whitespace-nowrap tabular-nums">{amount}</span>
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}
