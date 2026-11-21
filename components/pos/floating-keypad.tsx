"use client";

import { Calculator, X } from "lucide-react";
import type { ReactNode } from "react";
import { BAR_BUTTON } from "@/components/pos/bar";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

/** Bottom-bar button that opens or closes the floating number pad. */
export function CalculatorButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const t = useT();
  return (
    <Button
      size="lg"
      variant="secondary"
      className={`${BAR_BUTTON} ${open ? "border-(--teal)! bg-(--teal-soft)" : ""}`}
      onClick={onClick}
      aria-pressed={open}
      aria-expanded={open}
    >
      <Calculator className="size-5" aria-hidden />
      {t("Calculator")}
    </Button>
  );
}

/** Number pad that floats above the bottom action bar when open. */
export function FloatingKeypad({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  if (!open) return null;

  return (
    <div className="no-print fixed inset-x-0 bottom-[4.75rem] z-30 flex justify-end px-4 pointer-events-none sm:px-6">
      <section
        aria-label={t("Number pad")}
        className="pointer-events-auto w-full max-w-[280px] space-y-3 rounded-3xl border-2 border-(--line) bg-white p-3 shadow-[0_16px_48px_rgba(20,38,31,0.18)]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-(--ink)">{t("Calculator")}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            className="inline-flex size-10 items-center justify-center rounded-full border border-(--line) text-(--ink) hover:border-(--teal) hover:text-(--teal)"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
