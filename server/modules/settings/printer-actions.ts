"use server";

import { logAudit } from "@/server/audit";
import { requirePermission } from "@/server/auth/dal";
import { db } from "@/server/db";
import type { ActionState } from "@/server/forms";
import { receiptToEscPos } from "@/server/print/escpos";
import { sendToNetworkPrinter } from "@/server/print/network";
import { done } from "@/server/modules/shared";
import { refreshPrinterCache } from "./cache";
import { getPrinter } from "./printer";

export async function savePrinter(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("admin:access");
  const paper = String(formData.get("printer.paper") ?? "80mm") === "58mm" ? "58mm" : "80mm";
  const modeRaw = String(formData.get("printer.mode") ?? "browser");
  const mode = modeRaw === "usb" || modeRaw === "network" ? modeRaw : "browser";
  const port = Number(String(formData.get("printer.port") ?? "9100").trim() || "9100");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { error: "Enter a valid printer port." };
  }
  const host = String(formData.get("printer.host") ?? "").trim();
  if (mode === "network" && !host) return { error: "Enter the printer IP address." };

  const values = [
    { key: "printer.name", value: String(formData.get("printer.name") ?? "").trim().slice(0, 80) },
    { key: "printer.paper", value: paper },
    { key: "printer.mode", value: mode },
    { key: "printer.host", value: host.slice(0, 80) },
    { key: "printer.port", value: String(port) },
    { key: "printer.autoPrint", value: formData.get("printer.autoPrint") === "on" ? "yes" : "no" },
  ];

  await db.$transaction(values.map((v) => db.setting.upsert({ where: { key: v.key }, update: { value: v.value }, create: v })));
  await logAudit({ userId: user.id, action: "settings.printer", entity: "Setting", after: values });
  refreshPrinterCache();
  return done("Printer settings saved.");
}

/** Prints receipt text on the saved network printer. Used by the shop counter. */
export async function printNetworkReceipt(text: string): Promise<ActionState> {
  await requirePermission("admin:access");
  const printer = await getPrinter();
  if (printer.mode !== "network" || !printer.host) {
    return { error: "Save a network printer in Settings first." };
  }
  const body = text.trim();
  if (!body) return { error: "Nothing to print." };
  try {
    await sendToNetworkPrinter(printer.host, printer.port, receiptToEscPos(body, printer.paper));
  } catch {
    return { error: "Could not reach the printer. Check the IP address, port, and that it is switched on." };
  }
  return { ok: true, message: "Sent to the printer." };
}
