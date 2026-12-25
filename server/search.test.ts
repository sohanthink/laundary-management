import { describe, expect, it } from "vitest";
import { canSearch, cleanSearchQuery, matchRank, parseInvoiceQuery, phoneDigits } from "./modules/search/parse";

describe("search parse", () => {
  it("reads invoice numbers", () => {
    expect(parseInvoiceQuery("12/2026")).toEqual({ number: 12, year: 2026 });
    expect(parseInvoiceQuery("7")).toEqual({ number: 7 });
    expect(parseInvoiceQuery("Hotel Roma")).toBeNull();
  });

  it("keeps phone digits and ignores short fragments", () => {
    expect(phoneDigits("333 12")).toBe("33312");
    expect(phoneDigits("12")).toBe("");
  });

  it("caps the query, drops wildcards, and allows a one-digit invoice search", () => {
    expect(cleanSearchQuery(`  ${"a".repeat(90)}  `)).toHaveLength(80);
    expect(cleanSearchQuery("Ro%ma_")).toBe("Roma");
    expect(canSearch("1")).toBe(true);
    expect(canSearch("R")).toBe(false);
    expect(canSearch("Ro")).toBe(true);
  });

  it("ranks exact and prefix matches ahead of a later contains", () => {
    expect(matchRank(["Roma Inn"], "Roma")).toBe(1);
    expect(matchRank(["Hotel Roma"], "Roma")).toBe(2);
    expect(matchRank(["Roma"], "Roma")).toBe(0);
  });
});
