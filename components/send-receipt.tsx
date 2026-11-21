import { Badge } from "@/components/ui/layout";
import { ReceiptPaper, ReceiptRow, ReceiptSection, ReceiptTotals } from "@/components/receipt";
import { formatDateTime } from "@/server/dates";
import { getT } from "@/server/i18n";
import { METHOD_LABEL } from "@/server/labels";
import { formatMoney } from "@/server/money";
import type { SendWithDetails } from "@/server/modules/send/queries";
import { getCompany } from "@/server/modules/settings/company";

export async function SendReceipt({ send }: { send: SendWithDetails }) {
  const t = await getT();
  const company = await getCompany();
  const payments = send.ledgerEntries.filter((e) => e.type === "PAYMENT" && e.status === "ACTIVE");
  const agreedDiscount = send.lines.reduce(
    (sum, l) => sum + (l.basePriceSnapshot - l.agreedPriceSnapshot) * l.quantity,
    0,
  );
  const extraDiscount =
    send.lines.reduce((sum, l) => sum + l.extraDiscountPerPiece * l.quantity, 0) + send.wholeDiscount;

  return (
    <ReceiptPaper>
      <p className="text-center text-base font-bold">{company["company.name"] || "an-nafi"}</p>
      {company["company.phone"] && <p className="text-center">{company["company.phone"]}</p>}
      <p className="mt-2 text-center text-lg font-bold">
        {t("Receipt")} #{send.id.slice(-8).toUpperCase()}
      </p>
      <p className="text-center">{formatDateTime(send.createdAt)}</p>
      {send.status === "VOIDED" && (
        <p className="mt-1 text-center">
          <Badge tone="bad">Voided</Badge>
        </p>
      )}

      <ReceiptSection>
        <p className="font-semibold">{send.hotel.name}</p>
        {send.hotel.location && <p className="text-(--muted)">{send.hotel.location}</p>}
      </ReceiptSection>

      {send.lines.length > 0 && (
        <ReceiptSection title={t("Your linen")}>
          {send.lines.map((l) => (
            <div key={l.id} className="py-0.5">
              <div className="flex justify-between gap-2">
                <span className="font-semibold">{l.product.name}</span>
                <span className="tabular-nums">{formatMoney(l.lineTotal)}</span>
              </div>
              <p className="text-xs text-(--muted)">
                {l.quantity} × {formatMoney(l.finalUnitPrice)}
                {l.extraDiscountPerPiece > 0 && ` · ${t("extra")} −${formatMoney(l.extraDiscountPerPiece)}`}
              </p>
            </div>
          ))}
        </ReceiptSection>
      )}

      {send.itemLines.length > 0 && (
        <ReceiptSection title={t("Wash")}>
          {send.itemLines.map((l) => (
            <div key={l.id} className="py-0.5">
              <div className="flex justify-between gap-2">
                <span className="font-semibold">{l.itemName}</span>
                <span className="tabular-nums">{formatMoney(l.lineTotal)}</span>
              </div>
              <p className="text-xs text-(--muted)">
                {l.quantity} × {formatMoney(l.unitPriceSnapshot)}
              </p>
            </div>
          ))}
        </ReceiptSection>
      )}

      <ReceiptTotals>
        <ReceiptRow label={t("Subtotal")} value={formatMoney(send.subtotal)} />
        {send.wholeDiscount > 0 && (
          <ReceiptRow label={t("Extra discount (whole)")} value={`−${formatMoney(send.wholeDiscount)}`} />
        )}
        <ReceiptRow label={t("Total charged")} value={formatMoney(send.total)} strong />
        {payments.map((p) => (
          <ReceiptRow
            key={p.id}
            label={`${t("Paid now")} (${t(METHOD_LABEL[p.method ?? "CASH"])})`}
            value={formatMoney(p.amount)}
          />
        ))}
        {agreedDiscount > 0 && (
          <ReceiptRow label={t("Saved by agreed deal")} value={formatMoney(agreedDiscount)} muted />
        )}
        {extraDiscount > 0 && (
          <ReceiptRow label={t("Extra discount given")} value={formatMoney(extraDiscount)} muted />
        )}
      </ReceiptTotals>

      {(send.discountReason || send.note || send.voidReason) && (
        <ReceiptSection>
          {send.discountReason && <p>{t("Discount reason")}: {send.discountReason}</p>}
          {send.note && <p>{t("Note")}: {send.note}</p>}
          {send.voidReason && <p className="text-red-700">{t("Void reason")}: {send.voidReason}</p>}
        </ReceiptSection>
      )}
    </ReceiptPaper>
  );
}
