"use client";

import { useState } from "react";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { printCurrentPage } from "@/components/print-job";
import { usePrinter } from "@/components/printer-provider";

export function PrintButton() {
  const t = useT();
  const printer = usePrinter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await printCurrentPage(printer);
          } catch (err) {
            setError(err instanceof Error ? err.message : t("Could not print."));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? t("Printing...") : t("Print")}
      </Button>
      {error && <span className="max-w-xs text-xs text-red-600">{t(error)}</span>}
    </span>
  );
}
