"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n-provider";
import { connectUsbPrinter, printTestTicket, usbPrinterReady } from "@/components/print-job";
import { usePrinter } from "@/components/printer-provider";
import { Button } from "@/components/ui/button";

export function PrinterSetup() {
  const t = useT();
  const printer = usePrinter();
  const [usbReady, setUsbReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void usbPrinterReady().then(setUsbReady);
  }, []);

  async function run(action: () => Promise<void>, ok: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(ok);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not print."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-(--line) pt-4">
      {printer.mode === "usb" && (
        <p className="text-sm text-(--muted)">
          {usbReady
            ? t("USB printer is connected on this computer.")
            : t("Connect the USB printer on this computer. If Windows already uses the printer, choose Browser print window instead.")}
        </p>
      )}
      {printer.mode === "browser" && (
        <p className="text-sm text-(--muted)">
          {t("Install the printer on this computer. Print opens the print window so you can choose it.")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {printer.mode === "usb" && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await connectUsbPrinter();
                setUsbReady(true);
              }, t("USB printer connected."))
            }
          >
            {t("Connect USB printer")}
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => run(() => printTestTicket(printer, printer.name || "an-nafi"), t("Test print sent."))}
        >
          {t("Test print")}
        </Button>
      </div>
      {message && <p className="text-sm text-emerald-800">{message}</p>}
      {error && <p className="text-sm text-red-600">{t(error)}</p>}
    </div>
  );
}
