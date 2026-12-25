"use client";

import { receiptToEscPos, type ReceiptPaper } from "@/server/print/escpos";
import { printNetworkReceipt } from "@/server/modules/settings/printer-actions";
import type { PrinterSettings } from "@/server/print/types";

const USB_KEY = "annafi:usb-printer";

type UsbEndpoint = { direction: string; type: string; endpointNumber: number };
type UsbInterface = { interfaceNumber: number; alternate: { endpoints: UsbEndpoint[] } };
type UsbDevice = {
  vendorId: number;
  productId: number;
  opened: boolean;
  configuration: { interfaces: UsbInterface[] } | null;
  open: () => Promise<void>;
  selectConfiguration: (n: number) => Promise<void>;
  claimInterface: (n: number) => Promise<void>;
  transferOut: (endpoint: number, data: BufferSource) => Promise<unknown>;
};
type UsbApi = {
  requestDevice: (options: { filters: object[] }) => Promise<UsbDevice>;
  getDevices: () => Promise<UsbDevice[]>;
};

function usbApi(): UsbApi | null {
  const usb = (navigator as Navigator & { usb?: UsbApi }).usb;
  return usb ?? null;
}

export function receiptText() {
  return document.querySelector(".receipt")?.textContent?.replace(/\n{3,}/g, "\n\n").trim() ?? "";
}

export function hasReceipt() {
  return Boolean(document.querySelector(".receipt"));
}

export async function connectUsbPrinter() {
  const usb = usbApi();
  if (!usb) throw new Error("USB printers need Chrome or Edge on this computer.");
  const device = await usb.requestDevice({ filters: [] });
  localStorage.setItem(USB_KEY, JSON.stringify({ vendorId: device.vendorId, productId: device.productId }));
  await openUsb(device);
  return device;
}

export async function usbPrinterReady() {
  const usb = usbApi();
  if (!usb) return false;
  const saved = readUsbId();
  if (!saved) return false;
  const devices = await usb.getDevices();
  return devices.some((d) => d.vendorId === saved.vendorId && d.productId === saved.productId);
}

async function openUsb(device: UsbDevice) {
  if (!device.opened) await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  const iface = device.configuration?.interfaces[0];
  if (!iface) throw new Error("This USB device has no printer connection.");
  await device.claimInterface(iface.interfaceNumber);
  const endpoint = iface.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
  if (!endpoint) throw new Error("This USB device cannot receive print jobs.");
  return { device, endpoint: endpoint.endpointNumber };
}

async function printUsb(text: string, paper: ReceiptPaper) {
  const usb = usbApi();
  if (!usb) throw new Error("USB printers need Chrome or Edge on this computer.");
  const saved = readUsbId();
  const devices = await usb.getDevices();
  const device =
    devices.find((d) => saved && d.vendorId === saved.vendorId && d.productId === saved.productId) ?? devices[0];
  if (!device) throw new Error("Connect the USB printer in Settings first.");
  const { device: opened, endpoint } = await openUsb(device);
  await opened.transferOut(endpoint, receiptToEscPos(text, paper));
}

function readUsbId() {
  try {
    const raw = localStorage.getItem(USB_KEY);
    return raw ? (JSON.parse(raw) as { vendorId: number; productId: number }) : null;
  } catch {
    return null;
  }
}

function browserPrint(kind: "receipt" | "document", paper: ReceiptPaper) {
  document.documentElement.dataset.print = kind;
  let style = document.getElementById("print-page-size") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "print-page-size";
    document.head.appendChild(style);
  }
  style.textContent =
    kind === "receipt"
      ? `@media print { @page { size: ${paper === "58mm" ? "58mm" : "80mm"} auto; margin: 3mm; } }`
      : `@media print { @page { size: A4; margin: 12mm; } }`;
  window.print();
}

/** Prints the current page with the saved printer when it is a receipt; otherwise uses the browser. */
export async function printCurrentPage(printer: PrinterSettings) {
  const text = receiptText();
  const shopPrinter = !location.pathname.startsWith("/portal");
  if (shopPrinter && text && printer.mode === "usb") {
    await printUsb(text, printer.paper);
    return;
  }
  if (shopPrinter && text && printer.mode === "network") {
    const result = await printNetworkReceipt(text);
    if (result?.error) throw new Error(result.error);
    return;
  }
  browserPrint(text ? "receipt" : "document", printer.paper);
}

export async function printTestTicket(printer: PrinterSettings, title: string) {
  const text = `${title}\nPrinter test\n${printer.paper}\nOK`;
  if (printer.mode === "usb") {
    await printUsb(text, printer.paper);
    return;
  }
  if (printer.mode === "network") {
    const result = await printNetworkReceipt(text);
    if (result?.error) throw new Error(result.error);
    return;
  }
  browserPrint("receipt", printer.paper);
}
