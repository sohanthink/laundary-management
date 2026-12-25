/** Trim, drop LIKE wildcards, and cap a search box value before it reaches the database. */
export function cleanSearchQuery(raw: string) {
  return raw.trim().replace(/[%_]/g, "").slice(0, 80);
}

/** Digits only, when the query looks like a phone number. */
export function phoneDigits(query: string) {
  const digits = query.replace(/\D/g, "");
  return digits.length >= 3 ? digits : "";
}

/** "12/2026" or a bare invoice number such as "12". */
export function parseInvoiceQuery(query: string): { number: number; year?: number } | null {
  const text = query.trim();
  const full = /^(\d{1,6})\/(\d{4})$/.exec(text);
  if (full) return { number: Number(full[1]), year: Number(full[2]) };
  if (/^\d{1,6}$/.test(text)) return { number: Number(text) };
  return null;
}

/** One digit is enough for an invoice number; names need at least two characters. */
export function canSearch(query: string) {
  const text = cleanSearchQuery(query);
  if (!text) return false;
  return text.length >= 2 || /^\d$/.test(text);
}

/** Lower is a closer match: exact, then prefix, then anywhere. */
export function matchRank(values: Array<string | null | undefined>, query: string) {
  const needle = query.trim().toLowerCase();
  let best = 9;
  for (const value of values) {
    if (!value) continue;
    const haystack = value.toLowerCase();
    if (haystack === needle) best = Math.min(best, 0);
    else if (haystack.startsWith(needle)) best = Math.min(best, 1);
    else if (haystack.includes(needle)) best = Math.min(best, 2);
  }
  return best;
}
