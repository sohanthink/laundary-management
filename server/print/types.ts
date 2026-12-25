import type { ReceiptPaper } from "./escpos";

export type PrinterMode = "browser" | "usb" | "network";

export type PrinterSettings = {
  name: string;
  paper: ReceiptPaper;
  mode: PrinterMode;
  host: string;
  port: number;
  autoPrint: boolean;
};
