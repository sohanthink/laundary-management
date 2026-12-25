import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { db } from "@/server/db";
import type { ReceiptPaper } from "@/server/print/escpos";
import type { PrinterMode, PrinterSettings } from "@/server/print/types";
import { PRINTER_TAG } from "./cache";

export type { PrinterMode, PrinterSettings };

export const PRINTER_FIELDS = [
  { key: "printer.name", label: "Printer name" },
  { key: "printer.paper", label: "Receipt paper" },
  { key: "printer.mode", label: "How to print receipts" },
  { key: "printer.host", label: "Printer IP address" },
  { key: "printer.port", label: "Printer port" },
  { key: "printer.autoPrint", label: "Print new receipts automatically" },
] as const;

const DEFAULTS: PrinterSettings = {
  name: "",
  paper: "80mm",
  mode: "browser",
  host: "",
  port: 9100,
  autoPrint: false,
};

function asPaper(value: string | undefined): ReceiptPaper {
  return value === "58mm" ? "58mm" : "80mm";
}

function asMode(value: string | undefined): PrinterMode {
  return value === "usb" || value === "network" ? value : "browser";
}

async function loadPrinter(): Promise<PrinterSettings> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "printer." } } });
  const values = new Map(rows.map((r) => [r.key, r.value]));
  const port = Number(values.get("printer.port") || DEFAULTS.port);
  return {
    name: values.get("printer.name") ?? "",
    paper: asPaper(values.get("printer.paper")),
    mode: asMode(values.get("printer.mode")),
    host: values.get("printer.host") ?? "",
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULTS.port,
    autoPrint: values.get("printer.autoPrint") === "yes",
  };
}

const readCachedPrinter = unstable_cache(loadPrinter, ["shop-printer"], {
  tags: [PRINTER_TAG],
});

/** Shop printer settings. Safe to call from layouts; falls back if the database is unavailable. */
export const getPrinter = cache(async (): Promise<PrinterSettings> => {
  try {
    return await readCachedPrinter();
  } catch {
    return DEFAULTS;
  }
});
