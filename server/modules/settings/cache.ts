import "server-only";
import { revalidateTag } from "next/cache";

/** Shop settings change rarely and are safe to reuse across requests. */
export const PRINTER_TAG = "shop-printer";
export const COMPANY_TAG = "shop-company";

/** Drop cached printer settings immediately after an admin save. */
export function refreshPrinterCache() {
  revalidateTag(PRINTER_TAG, { expire: 0 });
}

/** Drop cached company details immediately after an admin save. */
export function refreshCompanyCache() {
  revalidateTag(COMPANY_TAG, { expire: 0 });
}
