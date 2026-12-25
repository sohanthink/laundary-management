import type { ReactNode } from "react";

/** Narrow till-style paper: 80 mm print, monospace, dashed rules. */
export function ReceiptPaper({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <article
      className={`receipt mx-auto w-full max-w-sm rounded-2xl border border-(--line) bg-white p-5 font-mono text-sm print:max-w-[var(--receipt-print-width,72mm)] print:rounded-none print:border-0 print:p-0 ${className}`}
    >
      {children}
    </article>
  );
}

export function ReceiptSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-2 border-t border-dashed border-(--muted) pt-2">
      {title && <p className="mb-1 font-bold uppercase">{title}</p>}
      {children}
    </section>
  );
}

export function ReceiptRow({
  label,
  value,
  strong,
  muted,
}: {
  label: ReactNode;
  value: ReactNode;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-3 ${strong ? "font-bold" : ""} ${muted ? "text-(--muted)" : ""}`}
    >
      <span className="whitespace-pre">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

export function ReceiptTotals({ children }: { children: ReactNode }) {
  return <div className="mt-2 space-y-0.5 border-t-2 border-dashed border-(--ink) pt-2">{children}</div>;
}
