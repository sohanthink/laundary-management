import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { ReceiptPaper, ReceiptRow, ReceiptSection } from "@/components/receipt";
import { buttonClass } from "@/components/ui/button";
import { formatDate, startOfLocalDay, todayIso } from "@/server/dates";
import { getT } from "@/server/i18n";
import { METHOD_LABEL } from "@/server/labels";
import { formatMoney } from "@/server/money";
import { getDaySummary } from "@/server/modules/reports/today";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Today") };
}

function shiftDay(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export default async function TodayPage({ searchParams }: PageProps<"/admin/today">) {
  const t = await getT();
  const { date: dateParam } = await searchParams;
  const today = todayIso();
  const date = typeof dateParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const s = await getDaySummary(date);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link href={`/admin/today?date=${shiftDay(date, -1)}`} className={buttonClass("secondary", "lg")} aria-label={t("Previous day")}>
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
        <Link href="/admin/today" className={buttonClass(date === today ? "dark" : "secondary", "lg")}>
          {t("Today")}
        </Link>
        <Link
          href={`/admin/today?date=${shiftDay(date, 1)}`}
          aria-disabled={date >= today}
          className={`${buttonClass("secondary", "lg")} ${date >= today ? "pointer-events-none opacity-40" : ""}`}
          aria-label={t("Next day")}
        >
          <ChevronRight className="size-6" aria-hidden />
        </Link>
        <form className="flex items-center gap-2">
          <input type="date" name="date" defaultValue={date} max={today} className="h-14 rounded-xl border border-(--line) bg-white px-3" />
          <button type="submit" className={buttonClass("secondary", "lg")}>
            {t("Show")}
          </button>
        </form>
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>

      <ReceiptPaper>
        <p className="text-center text-base font-bold">an-nafi</p>
        <p className="mb-3 text-center">
          {t("Daily summary")} {formatDate(startOfLocalDay(date))}
        </p>

        <ReceiptSection title={t("Sent")}>
          <ReceiptRow label={t("Sends")} value={s.sends.count} />
          <ReceiptRow label={t("Your pieces")} value={s.sends.pieces} />
          <ReceiptRow label={t("Their items washed")} value={s.sends.theirItems} />
          <ReceiptRow label={t("Total charged")} value={formatMoney(s.sends.charged)} strong />
        </ReceiptSection>

        <ReceiptSection title={t("Collected")}>
          <ReceiptRow label={t("Used, returned")} value={s.collected.returned} />
          <ReceiptRow label={t("Rejected")} value={s.collected.rejected} />
          <ReceiptRow label={t("Their items picked up")} value={s.collected.theirItems} />
          <ReceiptRow
            label={t("Credit for rejected")}
            value={s.collected.credits ? `-${formatMoney(s.collected.credits)}` : formatMoney(0)}
          />
        </ReceiptSection>

        <ReceiptSection title={t("Counter (walk-in)")}>
          <ReceiptRow label={t("Orders")} value={s.counter.orders} />
          <ReceiptRow label={t("Pieces")} value={s.counter.pieces} />
          <ReceiptRow label={t("Total")} value={formatMoney(s.counter.total)} strong />
        </ReceiptSection>

        <ReceiptSection title={t("Payments (hotels + counter)")}>
          {s.payments.byMethod.length === 0 && <ReceiptRow label={t("None")} value={formatMoney(0)} />}
          {s.payments.byMethod.map(([method, amount]) => (
            <ReceiptRow key={method} label={t(METHOD_LABEL[method])} value={formatMoney(amount)} />
          ))}
          <ReceiptRow label={t("Total received")} value={formatMoney(s.payments.total)} strong />
        </ReceiptSection>

        <ReceiptSection title={t("Expenses")}>
          <ReceiptRow label={t("Total")} value={formatMoney(s.expenses)} />
        </ReceiptSection>

        <div className="mt-2 border-t-2 border-dashed border-(--ink) pt-2">
          <ReceiptRow label={t("Net (received - expenses)")} value={formatMoney(s.net)} strong />
        </div>

        {s.hotels.length > 0 && (
          <ReceiptSection title={t("By hotel")}>
            {s.hotels.map((h) => (
              <div key={h.name} className="py-0.5">
                <p className="font-semibold">{h.name}</p>
                <ReceiptRow label={`  ${t("Charged")} (${h.pieces} ${t("pcs")})`} value={formatMoney(h.charged)} />
                {h.paid > 0 && <ReceiptRow label={`  ${t("Received")}`} value={formatMoney(h.paid)} />}
              </div>
            ))}
          </ReceiptSection>
        )}
      </ReceiptPaper>
    </div>
  );
}
