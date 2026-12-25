"use client";

import { Banknote, Building2, Minus, NotebookPen, Percent, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useMemo, useState } from "react";
import { useT } from "@/components/i18n-provider";
import { BAR_BUTTON } from "@/components/pos/bar";
import { CategoryGrid } from "@/components/pos/category-grid";
import { clearDraft, draftKey, useHydratedDraft, useIsClient, useSaveDraft } from "@/components/pos/draft";
import { CalculatorButton, FloatingKeypad } from "@/components/pos/floating-keypad";
import { applyKey, Keypad } from "@/components/pos/keypad";
import { ModeToggle } from "@/components/pos/mode-toggle";
import { ProductTile } from "@/components/pos/product-tile";
import { Sheet } from "@/components/pos/sheet";
import { FormMessage } from "@/components/ui/action-form";
import { Button, buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { formatMoney, isMoneyInput, toCents, toMoneyInput } from "@/server/money";
import { createSend } from "@/server/modules/send/actions";
import { calculateSend } from "@/server/pricing";

type Row = {
  productId: string;
  name: string;
  category: string;
  categorySort: number;
  photoPath: string | null;
  basePrice: number;
  agreedPrice: number;
  atHotel: number;
};
/** One wash line: always a base product (same catalog as linen). */
type ItemRow = {
  key: string;
  productId: string | null;
  name: string;
  category: string;
  categorySort: number;
  photoPath: string | null;
  withUs: number;
  lastPrice: number | null;
};

type Selected = { kind: "product" | "item"; id: string } | null;

type SendDraft = {
  qty: Record<string, number>;
  extra: Record<string, string>;
  itemQty: Record<string, number>;
  itemPrice: Record<string, string>;
  whole: string;
  reason: string;
  payment: string;
  method: "CASH" | "BANK" | "POS" | "EMPLOYEE";
  note: string;
};
type PadMode = "qty" | "extra" | "price";
type TileMode = "linen" | "wash";

const METHODS = ["CASH", "BANK", "POS", "EMPLOYEE"] as const;
const METHOD_TEXT: Record<(typeof METHODS)[number], string> = {
  CASH: "Cash",
  BANK: "Bank",
  POS: "POS (card)",
  EMPLOYEE: "Employee",
};

function cents(value: string) {
  return value && isMoneyInput(value) ? toCents(value) : 0;
}

export function SendPos({
  hotel,
  rows,
  extraRows,
  itemRows,
  due,
}: {
  hotel: { id: string; name: string };
  rows: Row[];
  extraRows: Row[];
  itemRows: ItemRow[];
  due: number;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(createSend, undefined);

  const storageKey = draftKey("send", hotel.id);
  const [restored, setRestored] = useState(false);

  const [tileMode, setTileMode] = useState<TileMode>(rows.length > 0 || extraRows.length > 0 ? "linen" : "wash");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [itemQty, setItemQty] = useState<Record<string, number>>({});
  const [itemPrice, setItemPrice] = useState<Record<string, string>>({});
  const dealIds = useMemo(() => new Set(rows.map((r) => r.productId)), [rows]);
  const usualWash = useMemo(
    () => itemRows.filter((r) => (r.productId && dealIds.has(r.productId)) || r.withUs > 0),
    [itemRows, dealIds],
  );
  const [showAll, setShowAll] = useState(rows.length === 0 && usualWash.length === 0);
  const linenRows = showAll
    ? [...rows, ...extraRows]
    : rows.length > 0
      ? [...rows, ...extraRows.filter((r) => (qty[r.productId] ?? 0) > 0)]
      : extraRows;
  const washRows = useMemo(() => {
    if (showAll || usualWash.length === 0) return itemRows;
    return itemRows.filter((r) => usualWash.some((u) => u.key === r.key) || (itemQty[r.key] ?? 0) > 0);
  }, [showAll, usualWash, itemRows, itemQty]);
  const [warning, setWarning] = useState("");
  const [selected, setSelected] = useState<Selected>(null);
  const [padMode, setPadMode] = useState<PadMode>("qty");
  const [padOpen, setPadOpen] = useState(false);
  const [buffer, setBuffer] = useState("");
  const [sheet, setSheet] = useState<"discount" | "payment" | "note" | null>(null);

  const priceText = (r: ItemRow) => itemPrice[r.key] ?? (r.lastPrice !== null ? toMoneyInput(r.lastPrice) : "");
  const [whole, setWhole] = useState("");
  const [reason, setReason] = useState("");
  const [payment, setPayment] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [note, setNote] = useState("");
  const storedDraft = useHydratedDraft<SendDraft>(storageKey);
  const clientReady = useIsClient();
  const [draftApplied, setDraftApplied] = useState(false);
  if (clientReady && !draftApplied) {
    setDraftApplied(true);
    if (storedDraft) {
      setQty(storedDraft.qty ?? {});
      setExtra(storedDraft.extra ?? {});
      setItemQty(storedDraft.itemQty ?? {});
      setItemPrice(storedDraft.itemPrice ?? {});
      setWhole(storedDraft.whole ?? "");
      setReason(storedDraft.reason ?? "");
      setPayment(storedDraft.payment ?? "");
      setMethod(storedDraft.method ?? "CASH");
      setNote(storedDraft.note ?? "");
      setRestored(true);
      const needsAll =
        extraRows.some((r) => (storedDraft.qty?.[r.productId] ?? 0) > 0) ||
        itemRows.some(
          (r) => (storedDraft.itemQty?.[r.key] ?? 0) > 0 && !(r.productId && dealIds.has(r.productId)) && r.withUs === 0,
        );
      if (needsAll) setShowAll(true);
    }
  }
  const draftsReady = clientReady && draftApplied;

  const totals = useMemo(
    () =>
      calculateSend(
        linenRows.map((r) => ({
          basePrice: r.basePrice,
          agreedPrice: r.agreedPrice,
          extraPerPiece: cents(extra[r.productId] ?? ""),
          quantity: qty[r.productId] ?? 0,
        })),
        cents(whole),
        itemRows.map((r) => ({
          price: cents(itemPrice[r.key] ?? (r.lastPrice !== null ? toMoneyInput(r.lastPrice) : "")),
          quantity: itemQty[r.key] ?? 0,
        })),
      ),
    [linenRows, itemRows, qty, extra, itemQty, itemPrice, whole],
  );

  const productLines = linenRows.map((r, i) => ({ row: r, line: totals.lines[i] })).filter((x) => x.line.quantity > 0);
  const itemLines = itemRows
    .map((r, i) => ({ row: r, line: totals.itemLines[i] }))
    .filter((x) => x.line.quantity > 0);
  const pieces = productLines.reduce((s, x) => s + x.line.quantity, 0) + itemLines.reduce((s, x) => s + x.line.quantity, 0);
  const hasExtra = totals.extraDiscountTotal > 0;
  const paid = cents(payment);

  useSaveDraft(
    storageKey,
    { qty, extra, itemQty, itemPrice, whole, reason, payment, method, note } satisfies SendDraft,
    pieces > 0 && !pending,
    state,
    draftsReady,
  );

  function select(next: Selected, mode: PadMode = "qty") {
    setSelected(next);
    setBuffer("");
    setPadMode(mode);
    setWarning("");
    if (next) setPadOpen(true);
  }

  function setCount(target: Selected, value: number) {
    if (!target) return;
    const n = Math.max(0, Math.min(99999, value));
    if (target.kind === "product") setQty((q) => ({ ...q, [target.id]: n }));
    else setItemQty((q) => ({ ...q, [target.id]: n }));
  }

  function countOf(target: Selected) {
    if (!target) return 0;
    return target.kind === "product" ? qty[target.id] ?? 0 : itemQty[target.id] ?? 0;
  }

  function tapProduct(id: string) {
    const target = { kind: "product" as const, id };
    setCount(target, countOf(target) + 1);
    select(target);
  }

  function tapItem(row: ItemRow) {
    const target = { kind: "item" as const, id: row.key };
    setCount(target, countOf(target) + 1);
    select(target, isMoneyInput(priceText(row) || "x") ? "qty" : "price");
  }

  function onKey(key: string) {
    if (!selected) return;
    if (padMode === "price" && selected.kind === "item") {
      const next = applyKey(buffer, key, true);
      setBuffer(next);
      setItemPrice((p) => ({ ...p, [selected.id]: next }));
      return;
    }
    if (padMode === "extra" && selected.kind === "product") {
      const next = applyKey(buffer, key, true);
      setBuffer(next);
      setExtra((e) => ({ ...e, [selected.id]: next }));
      return;
    }
    const next = applyKey(buffer, key, false);
    setBuffer(next);
    setCount(selected, Number(next || 0));
  }

  function removeSelected() {
    if (!selected) return;
    setCount(selected, 0);
    if (selected.kind === "product") setExtra((e) => ({ ...e, [selected.id]: "" }));
    select(null);
  }

  function clearAll() {
    if (pieces > 0 && !window.confirm(t("Clear the whole list?"))) return;
    setQty({});
    setExtra({});
    setItemQty({});
    setItemPrice({});
    setWhole("");
    setReason("");
    setPayment("");
    setNote("");
    setRestored(false);
    select(null);
    clearDraft(storageKey);
  }

  function confirmSend() {
    if (hasExtra && !reason.trim()) {
      setSheet("discount");
      return;
    }
    const noPrice = itemLines.find(({ row }) => !isMoneyInput(priceText(row) || "x"));
    if (noPrice) {
      setTileMode("wash");
      select({ kind: "item", id: noPrice.row.key }, "price");
      setWarning(t("Type the washing price for {item}", { item: noPrice.row.name }));
      return;
    }
    const formData = new FormData();
    formData.set("hotelId", hotel.id);
    formData.set(
      "lines",
      JSON.stringify(linenRows.map((r) => ({ productId: r.productId, quantity: qty[r.productId] ?? 0, extraPerPiece: extra[r.productId] ?? "" }))),
    );
    formData.set(
      "items",
      JSON.stringify(
        itemLines.map(({ row, line }) => ({
          productId: row.productId,
          name: row.name,
          quantity: line.quantity,
          price: priceText(row),
        })),
      ),
    );
    formData.set("wholeDiscount", whole);
    formData.set("discountReason", reason);
    formData.set("paymentAmount", payment);
    formData.set("paymentMethod", method);
    formData.set("note", note);
    clearDraft(storageKey);
    startTransition(() => action(formData));
  }

  const selectedName =
    selected?.kind === "product"
      ? linenRows.find((r) => r.productId === selected.id)?.name
      : itemRows.find((r) => r.key === selected?.id)?.name;

  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="flex flex-wrap items-center gap-3">
        <ModeToggle mode="send" hotelId={hotel.id} hotelName={hotel.name} />
        {restored && pieces > 0 && (
          <div className="ml-auto flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 py-1 pl-4 pr-1 text-sm text-amber-900">
            <span className="font-medium">{t("Unfinished list restored")}</span>
            <Button size="sm" variant="secondary" onClick={clearAll}>
              {t("Start over")}
            </Button>
          </div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(240px,320px)_1fr]">
        <section className="order-2 flex flex-col rounded-3xl border border-(--line) bg-white md:order-1" aria-label={t("Send list")}>
          <div className="flex items-center justify-between border-b border-(--line) px-4 py-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-(--muted)">{t("Send to")}</p>
              <p className="text-lg font-semibold">{hotel.name}</p>
            </div>
            <span className="whitespace-nowrap rounded-full bg-(--paper) px-3 py-1 text-sm font-semibold">
              {t("{count} pcs", { count: pieces })}
            </span>
          </div>

          <ul className="max-h-[42vh] min-h-40 flex-1 divide-y divide-(--line) overflow-y-auto">
            {productLines.length === 0 && itemLines.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-(--muted)">{t("Tap a product to add it.")}</li>
            )}
            {productLines.map(({ row, line }) => {
              const isSel = selected?.kind === "product" && selected.id === row.productId;
              return (
                <li key={row.productId}>
                  <button
                    type="button"
                    onClick={() => select({ kind: "product", id: row.productId })}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${isSel ? "bg-(--teal-soft)" : "hover:bg-(--paper)"}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{row.name}</span>
                      <span className="block text-sm text-(--muted) tabular-nums">
                        {line.quantity} × {formatMoney(line.finalUnitPrice)}
                        {line.appliedExtra > 0 && (
                          <span className="ml-2 text-amber-700">
                            ({t("extra")} −{formatMoney(line.appliedExtra)})
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatMoney(line.lineTotal)}</span>
                  </button>
                </li>
              );
            })}
            {itemLines.map(({ row, line }) => {
              const isSel = selected?.kind === "item" && selected.id === row.key;
              const hasPrice = isMoneyInput(priceText(row) || "x");
              return (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => select({ kind: "item", id: row.key }, hasPrice ? "qty" : "price")}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${isSel ? "bg-(--teal-soft)" : "hover:bg-(--paper)"}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{row.name}</span>
                      <span className="block text-sm text-(--muted) tabular-nums">
                        {t("Wash")} · {line.quantity} ×{" "}
                        {hasPrice ? formatMoney(line.price) : <span className="font-semibold text-red-600">{t("price?")}</span>}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatMoney(line.lineTotal)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="space-y-1.5 border-t border-(--line) px-4 py-3 text-sm">
            <Line label={t("Subtotal")} value={formatMoney(totals.subtotal)} />
            {totals.wholeDiscount > 0 && <Line label={t("Extra discount (whole)")} value={`−${formatMoney(totals.wholeDiscount)}`} />}
            <Line label={t("Total charge")} value={formatMoney(totals.total)} strong />
            <Line label={t("Current due")} value={formatMoney(due)} muted />
            {paid > 0 && <Line label={t("Payment now")} value={`−${formatMoney(paid)}`} muted />}
            <Line label={t("Due after this send")} value={formatMoney(due + totals.total - paid)} strong />
          </div>
        </section>

        <section className="order-1 min-w-0 space-y-3 md:order-2">
          <div className="flex flex-wrap gap-2" role="tablist">
            {linenRows.length > 0 && (
              <TabButton active={tileMode === "linen"} onClick={() => setTileMode("linen")}>
                {t("Your linen")}
              </TabButton>
            )}
            <TabButton active={tileMode === "wash"} onClick={() => setTileMode("wash")}>
              {t("Wash")}
            </TabButton>
            {(extraRows.length > 0 || itemRows.length > usualWash.length) && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className={`min-h-12 rounded-xl border-2 px-3 text-sm font-semibold ${
                  showAll ? "border-(--teal) bg-(--teal-soft) text-(--ink)" : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
                }`}
              >
                {showAll ? t("Show hotel products") : t("Show all products")}
              </button>
            )}
          </div>

          {tileMode === "wash" ? (
            washRows.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-(--line) bg-white p-8 text-center text-(--muted)">
                {t("No products yet. Add products under Catalog.")}
              </p>
            ) : (
              <CategoryGrid
                items={washRows}
                renderItem={(r) => (
                  <ProductTile
                    key={r.key}
                    name={r.name}
                    price={isMoneyInput(priceText(r) || "x") ? formatMoney(cents(priceText(r))) : undefined}
                    info={t("With us: {count}", { count: r.withUs })}
                    photoPath={r.photoPath}
                    count={itemQty[r.key] ?? 0}
                    selected={selected?.kind === "item" && selected.id === r.key}
                    onTap={() => tapItem(r)}
                  />
                )}
              />
            )
          ) : (
            <CategoryGrid
              items={linenRows}
              renderItem={(r) => (
                <ProductTile
                  key={r.productId}
                  name={r.name}
                  price={formatMoney(r.agreedPrice)}
                  info={t("At hotel: {count}", { count: r.atHotel })}
                  photoPath={r.photoPath}
                  count={qty[r.productId] ?? 0}
                  selected={selected?.kind === "product" && selected.id === r.productId}
                  onTap={() => tapProduct(r.productId)}
                />
              )}
            />
          )}
        </section>
      </div>

      <FloatingKeypad open={padOpen} onClose={() => setPadOpen(false)}>
        <div className="space-y-3">
          <p className="min-h-10 text-sm leading-snug text-(--muted)">
            {selected ? (
              <>
                {t("Selected")}: <span className="font-semibold text-(--ink)">{selectedName}</span>
              </>
            ) : (
              t("Tap a line or tile, then type the quantity.")
            )}
          </p>
          {selected && (
            <div className="grid grid-cols-2 gap-2">
              <TabButton
                active={padMode === "qty"}
                onClick={() => {
                  setPadMode("qty");
                  setBuffer("");
                }}
              >
                {t("Quantity")}
              </TabButton>
              {selected.kind === "product" ? (
                <TabButton
                  active={padMode === "extra"}
                  onClick={() => {
                    setPadMode("extra");
                    setBuffer("");
                  }}
                >
                  {t("Extra disc. / pc")}
                </TabButton>
              ) : (
                <TabButton
                  active={padMode === "price"}
                  onClick={() => {
                    setPadMode("price");
                    setBuffer("");
                  }}
                >
                  {t("Washing price / pc")}
                </TabButton>
              )}
            </div>
          )}
          {warning && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{warning}</p>}
          <div className="grid grid-cols-3 gap-2">
            <Button size="lg" variant="secondary" className="px-0" disabled={!selected} onClick={() => setCount(selected, countOf(selected) - 1)} aria-label={t("One less")}>
              <Minus className="size-5" aria-hidden />
            </Button>
            <Button size="lg" variant="secondary" className="px-0" disabled={!selected} onClick={() => setCount(selected, countOf(selected) + 1)} aria-label={t("One more")}>
              <Plus className="size-5" aria-hidden />
            </Button>
            <Button size="lg" variant="secondary" className="px-0" disabled={!selected} onClick={removeSelected} aria-label={t("Remove")}>
              <Trash2 className="size-5" aria-hidden />
            </Button>
          </div>
          <FormMessage state={state} />
        </div>
        <Keypad onKey={onKey} allowDecimal={padMode !== "qty"} disabled={!selected} />
      </FloatingKeypad>

      <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-(--line) bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:w-[95%] lg:px-0">
          <Link href="/admin/send" className={`${buttonClass("secondary", "lg")} ${BAR_BUTTON}`}>
            <Building2 className="size-5" aria-hidden />
            {t("Hotel")}
          </Link>
          <Button size="lg" variant="secondary" className={BAR_BUTTON} onClick={() => setSheet("discount")}>
            <Percent className="size-5" aria-hidden />
            {t("Discount")}
            {hasExtra && <span className="size-2 rounded-full bg-amber-500" aria-hidden />}
          </Button>
          <Button size="lg" variant="secondary" className={BAR_BUTTON} onClick={() => setSheet("payment")}>
            <Banknote className="size-5" aria-hidden />
            {t("Payment")}
            {paid > 0 && <span className="tabular-nums">{formatMoney(paid)}</span>}
          </Button>
          <Button size="lg" variant="secondary" className={BAR_BUTTON} onClick={() => setSheet("note")}>
            <NotebookPen className="size-5" aria-hidden />
            {t("Note")}
          </Button>
          <CalculatorButton open={padOpen} onClick={() => setPadOpen((v) => !v)} />
          <div className="ml-auto flex gap-2">
            <Button size="lg" variant="danger" className={BAR_BUTTON} onClick={clearAll} disabled={pending}>
              <X className="size-5" aria-hidden />
              {t("Cancel")}
            </Button>
            <Button size="lg" onClick={confirmSend} disabled={pending || pieces === 0} className="min-w-48">
              {pending ? t("Saving...") : `${t("Confirm")} · ${formatMoney(totals.total)}`}
            </Button>
          </div>
        </div>
      </div>

      <Sheet open={sheet === "discount"} title="Extra discount" onClose={() => setSheet(null)}>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t("Extra discount on the whole send (€)")}</span>
          <input className={inputClass} inputMode="decimal" placeholder="0" value={whole} onChange={(e) => setWhole(e.target.value)} />
        </label>
        <p className="text-sm text-(--muted)">{t("For a discount on one product, select it and use \"Extra disc. / pc\" on the number pad.")}</p>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            {t("Reason for extra discount")} {hasExtra && <span className="text-red-600">*</span>}
          </span>
          <input className={inputClass} placeholder={t("Festival offer")} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {hasExtra && !reason.trim() && <p className="text-sm text-red-600">{t("Give a reason for the extra discount")}</p>}
      </Sheet>

      <Sheet open={sheet === "payment"} title="Payment now" onClose={() => setSheet(null)}>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t("Amount received (€)")}</span>
          <input className={`${inputClass} h-14 text-xl`} inputMode="decimal" placeholder="0" value={payment} onChange={(e) => setPayment(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              aria-pressed={method === m}
              className={`h-14 rounded-xl border-2 font-semibold ${method === m ? "border-(--teal) bg-(--teal) text-white" : "border-(--line) bg-white"}`}
            >
              {t(METHOD_TEXT[m])}
            </button>
          ))}
        </div>
        <Button variant="secondary" onClick={() => setPayment((totals.total / 100).toFixed(2))}>
          {t("Paid in full")} ({formatMoney(totals.total)})
        </Button>
      </Sheet>

      <Sheet open={sheet === "note"} title="Note" onClose={() => setSheet(null)}>
        <textarea className={`${inputClass} h-32 py-3`} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Optional note on the receipt")} />
      </Sheet>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`min-h-12 rounded-xl border-2 px-3 text-sm font-semibold leading-tight transition ${
        active ? "border-(--ink) bg-(--ink) text-white" : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
      }`}
    >
      {children}
    </button>
  );
}

function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${muted ? "text-(--muted)" : ""} ${strong ? "text-base font-semibold" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
