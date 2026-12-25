"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PrinterSettings } from "@/server/print/types";

const DEFAULTS: PrinterSettings = {
  name: "",
  paper: "80mm",
  mode: "browser",
  host: "",
  port: 9100,
  autoPrint: false,
};

const PrinterContext = createContext<PrinterSettings>(DEFAULTS);

export function PrinterProvider({ value, children }: { value: PrinterSettings; children: ReactNode }) {
  return <PrinterContext.Provider value={value}>{children}</PrinterContext.Provider>;
}

export function usePrinter() {
  return useContext(PrinterContext);
}
