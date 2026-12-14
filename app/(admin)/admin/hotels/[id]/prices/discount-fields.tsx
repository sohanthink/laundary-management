"use client";

import { useState } from "react";
import { useT } from "@/components/i18n-provider";
import { formatMoney, isMoneyInput, toCents } from "@/server/money";
import { agreedPrice, type DiscountType } from "@/server/pricing";

type Product = { id: string; name: string; basePrice: number };

type Props = {
  /** Fixed product (editing a row) or a list to pick from (adding). */
  product?: Product;
  products?: Product[];
  defaultType?: DiscountType;
  defaultValue?: string;
};

const selectClass =
  "h-10 min-w-0 rounded-lg border border-(--line) bg-white px-2.5 text-sm outline-none focus:border-(--teal)";
const inputClass =
  "h-10 w-20 rounded-lg border border-(--line) bg-white px-2.5 text-sm outline-none focus:border-(--teal) disabled:bg-(--paper) disabled:opacity-50";

/** Compact discount controls for the hotel deal list. */
export function DiscountFields({ product, products, defaultType = "NONE", defaultValue = "" }: Props) {
  const t = useT();
  const [productId, setProductId] = useState(product?.id ?? products?.[0]?.id ?? "");
  const [type, setType] = useState<DiscountType>(defaultType);
  const [value, setValue] = useState(defaultValue);

  const selected = product ?? products?.find((p) => p.id === productId);
  const numeric = isMoneyInput(value || "0") ? toCents(value || "0") : 0;
  const preview = selected ? agreedPrice(selected.basePrice, type, numeric) : null;

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      {product ? (
        <input type="hidden" name="productId" value={product.id} />
      ) : (
        <select
          name="productId"
          className={`${selectClass} max-w-full sm:min-w-48 sm:flex-1`}
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          aria-label={t("Product")}
        >
          <option value="" disabled>
            {t("Choose a product")}
          </option>
          {products?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {formatMoney(p.basePrice)}
            </option>
          ))}
        </select>
      )}

      <select
        name="discountType"
        className={`${selectClass} w-36`}
        value={type}
        onChange={(e) => setType(e.target.value as DiscountType)}
        aria-label={t("Discount")}
      >
        <option value="NONE">{t("No discount")}</option>
        <option value="PERCENT">{t("Percent (%)")}</option>
        <option value="FLAT">{t("Flat (€ off)")}</option>
      </select>

      <input
        name="discountValue"
        className={inputClass}
        inputMode="decimal"
        value={type === "NONE" ? "" : value}
        onChange={(e) => setValue(e.target.value)}
        disabled={type === "NONE"}
        placeholder={type === "PERCENT" ? "15" : type === "FLAT" ? "2" : "—"}
        aria-label={type === "PERCENT" ? t("Percent") : t("€ off per piece")}
      />

      <p className="min-w-20 text-sm font-semibold tabular-nums text-(--teal)">
        {preview === null ? "—" : formatMoney(preview)}
      </p>
    </div>
  );
}
