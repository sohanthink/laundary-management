"use client";

import { Building2, CheckCheck, Minus, NotebookPen, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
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
import type { ActionState } from "@/server/forms";
import { formatMoney, isMoneyInput, toCents, toMoneyInput } from "@/server/money";
import { collectFromHotel } from "@/server/modules/collect/actions";

type Row = { productId: string; name: string; category: string; categorySort: number; photoPath: string | null; atHotel: number; creditPrice: number };
/** Base-catalog product the hotel is handing over to wash. */
type ItemRow = { key: string; productId: string | null; name: string; category: string; categorySort: number; photoPath: string | null; withUs: number };

type Mode = "returned" | "rejected" | "items";

type CollectDraft = {
  returned: Record<string, number>;
  rejected: Record<string, number>;
  creditEdits: Record<string, string>;
  itemQty: Record<string, number>;
  note: string;
};
type Selected = { kind: Mode; id: string } | null;

export function CollectPos({
  hotel,
  rows,
  itemRows,
  usualProductIds,
  due,
}: {
  hotel: { id: string; name: string };
  rows: Row[];
  itemRows: ItemRow[];
  usualProductIds: string[];
  due: number;
}) {
  const t = useT();
  const storageKey = draftKey("collect", hotel.id);
  const [restored, setRestored] = useState(false);
  const [returned, setReturned] = useState<Record<string, number>>({});
  const [rejected, setRejected] = useState<Record<string, number>>({});
  const [creditEdits, setCreditEdits] = useState<Record<string, string>>({});
  const [itemQty, setItemQty] = useState<Record<string, number>>({});
  const usualIds = new Set(usualProductIds);
  const usualWash = itemRows.filter((r) => (r.productId && usualIds.has(r.productId)) || r.withUs > 0);
  const [showAll, setShowAll] = useState(usualWash.length === 0);
  const washRows =
    showAll || usualWash.length === 0
      ? itemRows
      : itemRows.filter((r) => usualWash.some((u) => u.key === r.key) || (itemQty[r.key] ?? 0) > 0);
  const [mode, setMode] = useState<Mode>(rows.length > 0 ? "returned" : "items");
  const [selected, setSelected] = useState<Selected>(null);
  const [padMode, setPadMode] = useState<"qty" | "credit">("qty");
  const [padOpen, setPadOpen] = useState(false);
  const [buffer, setBuffer] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const storedDraft = useHydratedDraft<CollectDraft>(storageKey);
  const clientReady = useIsClient();
  const [draftApplied, setDraftApplied] = useState(false);
  if (clientReady && !draftApplied) {
    setDraftApplied(true);
    if (storedDraft) {
      setReturned(storedDraft.returned ?? {});
      setRejected(storedDraft.rejected ?? {});
      setCreditEdits(storedDraft.creditEdits ?? {});
      setItemQty(storedDraft.itemQty ?? {});
      setNote(storedDraft.note ?? "");
      setRestored(true);
      const needsAll = itemRows.some(
        (r) => (storedDraft.itemQty?.[r.key] ?? 0) > 0 && !(r.productId && usualIds.has(r.productId)) && r.withUs === 0,
      );
      if (needsAll) setShowAll(true);
    }
  }
  const draftsReady = clientReady && draftApplied;

  function reset() {
    setReturned({});
    setRejected({});
    setCreditEdits({});
    setItemQty({});
    setNote("");
    setSelected(null);
    setBuffer("");
    setRestored(false);
    clearDraft(storageKey);
  }

  const [state, action, pending] = useActionState(async (prev: ActionState, formData: FormData) => {
    const result = await collectFromHotel(prev, formData);
    if (result?.ok) reset();
    return result;
  }, undefined);

  const creditText = (r: Row) => creditEdits[r.productId] ?? (r.creditPrice ? toMoneyInput(r.creditPrice) : "");
  const creditCents = (r: Row) => {
    const v = creditText(r);
    return v && isMoneyInput(v) ? toCents(v) : 0;
  };
  const left = (r: Row) => r.atHotel - (returned[r.productId] ?? 0) - (rejected[r.productId] ?? 0);

  const returnedLines = rows.filter((r) => (returned[r.productId] ?? 0) > 0);
  const rejectedLines = rows.filter((r) => (rejected[r.productId] ?? 0) > 0);
  const itemLines = itemRows.filter((r) => (itemQty[r.key] ?? 0) > 0);
  const totalCredit = rejectedLines.reduce((s, r) => s + creditCents(r) * (rejected[r.productId] ?? 0), 0);
  const backPieces =
    returnedLines.reduce((s, r) => s + (returned[r.productId] ?? 0), 0) +
    rejectedLines.reduce((s, r) => s + (rejected[r.productId] ?? 0), 0);
  const itemPieces = itemLines.reduce((s, r) => s + (itemQty[r.key] ?? 0), 0);

  useSaveDraft(
    storageKey,
    { returned, rejected, creditEdits, itemQty, note } satisfies CollectDraft,
    backPieces + itemPieces > 0 && !pending,
    state,
    draftsReady,
  );

  function countOf(target: Selected) {
    if (!target) return 0;
    if (target.kind === "returned") return returned[target.id] ?? 0;
    if (target.kind === "rejected") return rejected[target.id] ?? 0;
    return itemQty[target.id] ?? 0;
  }

  function setCount(target: Selected, value: number) {
    if (!target) return;
    let n = Math.max(0, Math.min(99999, value));
    const row = target.kind !== "items" ? rows.find((r) => r.productId === target.id) : undefined;
    if (target.kind === "returned") {
      if (row) n = Math.min(n, row.atHotel - (rejected[target.id] ?? 0));
      setReturned((q) => ({ ...q, [target.id]: n }));
    } else if (target.kind === "rejected") {
      if (row) {
        n = Math.min(n, row.atHotel);
        if (n + (returned[target.id] ?? 0) > row.atHotel) {
          setReturned((q) => ({ ...q, [target.id]: row.atHotel - n }));
        }
      }
      setRejected((q) => ({ ...q, [target.id]: n }));
    } else {
      setItemQty((q) => ({ ...q, [target.id]: n }));
    }
  }

  function select(next: Selected) {
    setSelected(next);
    setBuffer("");
    setPadMode("qty");
    if (next) setPadOpen(true);
  }

  function tap(id: string) {
    const target = { kind: mode, id };
    setCount(target, countOf(target) + 1);
    select(target);
  }

  function onKey(key: string) {
    if (!selected) return;
    if (padMode === "credit" && selected.kind === "rejected") {
      const next = applyKey(buffer, key, true);
      setBuffer(next);
      setCreditEdits((c) => ({ ...c, [selected.id]: next }));
      return;
    }
    const next = applyKey(buffer, key, false);
    setBuffer(next);
    setCount(selected, Number(next || 0));
  }

  function allBack() {
    setReturned(Object.fromEntries(rows.map((r) => [r.productId, r.atHotel - (rejected[r.productId] ?? 0)])));
    setMode("returned");
  }

  function confirmCollect() {
    const formData = new FormData();
    formData.set("hotelId", hotel.id);
    formData.set(
      "lines",
      JSON.stringify(
        rows.map((r) => ({
          productId: r.productId,
          returned: returned[r.productId] ?? 0,
          rejected: rejected[r.productId] ?? 0,
          creditPerPiece: creditText(r),
        })),
      ),
    );
    formData.set(
      "items",
      JSON.stringify(itemLines.map((r) => ({ productId: r.productId, name: r.name, quantity: itemQty[r.key] ?? 0 }))),
    );
    formData.set("note", note);
    startTransition(() => action(formData));
  }

  const modeTabs: { key: Mode; label: string; show: boolean }[] = [
    { key: "returned", label: "Used, returned", show: rows.length > 0 },
    { key: "rejected", label: "Rejected (not perfect)", show: rows.length > 0 },
    { key: "items", label: "Wash", show: true },
  ];

  const selectedName =
    selected?.kind === "items"
      ? itemRows.find((r) => r.key === selected.id)?.name
      : rows.find((r) => r.productId === selected?.id)?.name;

  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="flex flex-wrap items-center gap-3">
        <ModeToggle mode="collect" hotelId={hotel.id} hotelName={hotel.name} />
        {restored && backPieces + itemPieces > 0 && (
          <div className="ml-auto flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 py-1 pl-4 pr-1 text-sm text-amber-900">
            <span className="font-medium">{t("Unfinished list restored")}</span>
            <Button size="sm" variant="secondary" onClick={reset}>
              {t("Start over")}
            </Button>
          </div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(240px,320px)_1fr]">
        <section className="order-2 flex flex-col rounded-3xl border border-(--line) bg-white md:order-1" aria-label={t("Collect list")}>
          <div className="border-b border-(--line) px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-(--muted)">{t("Collect from")}</p>
            <p className="text-lg font-semibold">{hotel.name}</p>
          </div>
          <div className="max-h-[42vh] min-h-40 flex-1 overflow-y-auto">
            {backPieces + itemPieces === 0 && (
              <p className="px-4 py-10 text-center text-sm text-(--muted)">{t("Choose what is coming back, then tap the tiles.")}</p>
            )}
            <LineGroup title={t("Used, returned")} show={returnedLines.length > 0}>
              {returnedLines.map((r) => (
                <ListLine
                  key={r.productId}
                  active={selected?.kind === "returned" && selected.id === r.productId}
                  onClick={() => select({ kind: "returned", id: r.productId })}
                  name={r.name}
                  detail={`${returned[r.productId]} ${t("pcs")}`}
                />
              ))}
            </LineGroup>
            <LineGroup title={t("Rejected (credited)")} show={rejectedLines.length > 0}>
              {rejectedLines.map((r) => (
                <ListLine
                  key={r.productId}
                  active={selected?.kind === "rejected" && selected.id === r.productId}
                  onClick={() => select({ kind: "rejected", id: r.productId })}
                  name={r.name}
                  detail={`${rejected[r.productId]} × ${formatMoney(creditCents(r))}`}
                  value={`−${formatMoney(creditCents(r) * (rejected[r.productId] ?? 0))}`}
                />
              ))}
            </LineGroup>
            <LineGroup title={t("Their items picked up")} show={itemLines.length > 0}>
              {itemLines.map((r) => (
                <ListLine
                  key={r.key}
                  active={selected?.kind === "items" && selected.id === r.key}
                  onClick={() => select({ kind: "items", id: r.key })}
                  name={r.name}
                  detail={`${itemQty[r.key]} ${t("pcs")}`}
                />
              ))}
            </LineGroup>
          </div>
          <div className="space-y-1.5 border-t border-(--line) px-4 py-3 text-sm">
            <Line label={t("Your pieces coming back")} value={String(backPieces)} />
            <Line label={t("Their items picked up")} value={String(itemPieces)} />
            <Line label={t("Credit for rejected")} value={totalCredit > 0 ? `−${formatMoney(totalCredit)}` : "−"} />
            <Line label={t("Due after")} value={formatMoney(due - totalCredit)} strong />
          </div>
        </section>

        <section className="order-1 min-w-0 space-y-3 md:order-2">
          <div className="flex flex-wrap gap-2" role="tablist">
            {modeTabs
              .filter((m) => m.show)
              .map((m) => (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.key}
                  onClick={() => setMode(m.key)}
                  className={`h-14 rounded-xl border-2 px-5 text-base font-semibold transition ${
                    mode === m.key
                      ? m.key === "rejected"
                        ? "border-amber-600 bg-amber-500 text-white"
                        : "border-(--ink) bg-(--ink) text-white"
                      : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
                  }`}
                >
                  {t(m.label)}
                </button>
              ))}
          </div>

          {mode === "items" && itemRows.length > usualWash.length && usualWash.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className={`min-h-12 w-fit rounded-xl border-2 px-3 text-sm font-semibold ${
                showAll ? "border-(--teal) bg-(--teal-soft) text-(--ink)" : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
              }`}
            >
              {showAll ? t("Show hotel products") : t("Show all products")}
            </button>
          )}

          {mode === "items" ? (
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
                    info={r.withUs > 0 ? t("Already with us: {count}", { count: r.withUs }) : undefined}
                    photoPath={r.photoPath}
                    count={itemQty[r.key] ?? 0}
                    selected={selected?.kind === "items" && selected.id === r.key}
                    onTap={() => tap(r.key)}
                  />
                )}
              />
            )
          ) : rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-(--line) bg-white p-8 text-center text-(--muted)">
              {t("This hotel doesn't hold any of your products right now.")}
            </p>
          ) : (
            <CategoryGrid
              items={rows}
              renderItem={(r) => (
                <ProductTile
                  key={r.productId}
                  name={r.name}
                  info={t("Left {left} of {count}", { count: r.atHotel, left: left(r) })}
                  photoPath={r.photoPath}
                  count={(mode === "returned" ? returned : rejected)[r.productId] ?? 0}
                  selected={selected?.kind === mode && selected.id === r.productId}
                  onTap={() => tap(r.productId)}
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
          {selected?.kind === "rejected" && (
            <div className="grid grid-cols-2 gap-2">
              <PadTab
                active={padMode === "qty"}
                onClick={() => {
                  setPadMode("qty");
                  setBuffer("");
                }}
              >
                {t("Quantity")}
              </PadTab>
              <PadTab
                active={padMode === "credit"}
                onClick={() => {
                  setPadMode("credit");
                  setBuffer("");
                }}
              >
                {t("Credit / pc")}
              </PadTab>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <Button size="lg" variant="secondary" className="px-0" disabled={!selected} onClick={() => setCount(selected, countOf(selected) - 1)} aria-label={t("One less")}>
              <Minus className="size-5" aria-hidden />
            </Button>
            <Button size="lg" variant="secondary" className="px-0" disabled={!selected} onClick={() => setCount(selected, countOf(selected) + 1)} aria-label={t("One more")}>
              <Plus className="size-5" aria-hidden />
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="px-0"
              disabled={!selected}
              onClick={() => {
                setCount(selected, 0);
                select(null);
              }}
              aria-label={t("Remove")}
            >
              <Trash2 className="size-5" aria-hidden />
            </Button>
          </div>
          <FormMessage state={state} />
        </div>
        <Keypad onKey={onKey} allowDecimal={padMode === "credit"} disabled={!selected} />
      </FloatingKeypad>

      <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-(--line) bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:w-[95%] lg:px-0">
          <Link href="/admin/collect" className={`${buttonClass("secondary", "lg")} ${BAR_BUTTON}`}>
            <Building2 className="size-5" aria-hidden />
            {t("Hotel")}
          </Link>
          {rows.length > 0 && (
            <Button size="lg" variant="secondary" className={BAR_BUTTON} onClick={allBack}>
              <CheckCheck className="size-5" aria-hidden />
              {t("All back")}
            </Button>
          )}
          <Button size="lg" variant="secondary" className={BAR_BUTTON} onClick={() => setNoteOpen(true)}>
            <NotebookPen className="size-5" aria-hidden />
            {t("Note")}
          </Button>
          <CalculatorButton open={padOpen} onClick={() => setPadOpen((v) => !v)} />
          <div className="ml-auto flex gap-2">
            <Button
              size="lg"
              variant="danger"
              className={BAR_BUTTON}
              disabled={pending}
              onClick={() => {
                if (backPieces + itemPieces === 0 || window.confirm(t("Clear the whole list?"))) reset();
              }}
            >
              <X className="size-5" aria-hidden />
              {t("Cancel")}
            </Button>
            <Button size="lg" onClick={confirmCollect} disabled={pending || backPieces + itemPieces === 0} className="min-w-48">
              {pending ? t("Saving...") : t("Confirm collection")}
            </Button>
          </div>
        </div>
      </div>

      <Sheet open={noteOpen} title="Note" onClose={() => setNoteOpen(false)}>
        <textarea className={`${inputClass} h-32 py-3`} value={note} onChange={(e) => setNote(e.target.value)} />
      </Sheet>
    </div>
  );
}

function LineGroup({ title, show, children }: { title: string; show: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <div>
      <p className="bg-(--paper) px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-(--muted)">{title}</p>
      <ul className="divide-y divide-(--line)">{children}</ul>
    </div>
  );
}

function ListLine({
  name,
  detail,
  value,
  active,
  onClick,
}: {
  name: string;
  detail: string;
  value?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${active ? "bg-(--teal-soft)" : "hover:bg-(--paper)"}`}
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{name}</span>
          <span className="block text-sm tabular-nums text-(--muted)">{detail}</span>
        </span>
        {value && <span className="font-semibold tabular-nums">{value}</span>}
      </button>
    </li>
  );
}

function PadTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-12 rounded-xl border-2 px-3 text-sm font-semibold leading-tight ${active ? "border-(--ink) bg-(--ink) text-white" : "border-(--line) bg-white"}`}
    >
      {children}
    </button>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "text-base font-semibold" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
