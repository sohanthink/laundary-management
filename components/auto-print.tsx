"use client";

import { useEffect, useRef } from "react";
import { printCurrentPage } from "@/components/print-job";
import { usePrinter } from "@/components/printer-provider";

/** Prints once when a new receipt opens and auto-print is switched on. */
export function AutoPrint({ enabled }: { enabled: boolean }) {
  const printer = usePrinter();
  const ran = useRef(false);

  useEffect(() => {
    if (!enabled || !printer.autoPrint || ran.current) return;
    ran.current = true;
    void printCurrentPage(printer).catch(() => undefined);
  }, [enabled, printer]);

  return null;
}
