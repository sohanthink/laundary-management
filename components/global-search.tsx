"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useT } from "@/components/i18n-provider";
import { formatMoney } from "@/server/money";
import { canSearch, cleanSearchQuery } from "@/server/modules/search/parse";
import type { SearchHit, SearchResults } from "@/server/modules/search/types";

const GROUPS: { key: keyof Omit<SearchResults, "query">; label: string }[] = [
  { key: "hotels", label: "Hotels" },
  { key: "customers", label: "Customers" },
  { key: "walkIns", label: "Walk-in customers" },
  { key: "invoices", label: "Invoices" },
];

function hitSubtitle(hit: SearchHit, t: (key: string, vars?: Record<string, string | number>) => string) {
  return [
    hit.meta,
    hit.inactive ? t("Inactive") : null,
    hit.hotelCount === 1 ? t("1 hotel") : hit.hotelCount != null ? t("{count} hotels", { count: hit.hotelCount }) : null,
    hit.due != null ? `${t("Due")} ${formatMoney(hit.due)}` : null,
    hit.total != null ? formatMoney(hit.total) : null,
    hit.invoiceStatus ? t(hit.invoiceStatus) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function GlobalSearch() {
  const t = useT();
  const router = useRouter();
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [active, setActive] = useState(0);

  const visible = canSearch(query) && results?.query === cleanSearchQuery(query) ? results : null;

  const hits = useMemo(() => {
    if (!visible) return [];
    return GROUPS.flatMap((group) => visible[group.key]);
  }, [visible]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(true);
        return;
      }
      if (!open && event.key === "/" && !typing) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !canSearch(query)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/admin/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
          redirect: "manual",
        });
        if (!response.ok) throw new Error("search failed");
        const data = (await response.json()) as SearchResults;
        setResults(data);
        setActive(0);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setResults({ query: cleanSearchQuery(query), hotels: [], customers: [], walkIns: [], invoices: [] });
        }
      }
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query]);

  function close() {
    setOpen(false);
    setQuery("");
    setResults(null);
    setActive(0);
  }

  function closeAfterNavigate() {
    window.setTimeout(close, 0);
  }

  function openHit(hit: SearchHit) {
    close();
    router.push(hit.href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-14 items-center gap-2 rounded-2xl border-2 border-(--line) bg-white px-4 text-sm font-semibold text-(--ink) transition hover:border-(--teal) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--teal-soft)"
      >
        <Search className="size-5" aria-hidden />
        <span className="max-sm:sr-only">{t("Search")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-3 sm:p-8" onMouseDown={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="mt-8 flex max-h-[min(80vh,720px)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-(--line) bg-white shadow-[0_20px_60px_rgba(20,38,31,0.18)]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="border-b border-(--line) p-4">
              <h2 id={titleId} className="sr-only">
                {t("Search")}
              </h2>
              <label className="relative block">
                <span className="sr-only">{t("Search customers, hotels or invoices")}</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-(--muted)" aria-hidden />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      close();
                    }
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActive((index) => Math.min(index + 1, Math.max(hits.length - 1, 0)));
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActive((index) => Math.max(index - 1, 0));
                    }
                    if (event.key === "Enter" && hits[active]) {
                      event.preventDefault();
                      openHit(hits[active]);
                    }
                  }}
                  placeholder={t("Search customers, hotels or invoices")}
                  autoComplete="off"
                  className="h-14 w-full rounded-2xl border-2 border-(--line) bg-(--paper) pl-12 pr-4 text-lg outline-none focus:border-(--teal) focus:ring-4 focus:ring-(--teal-soft)"
                />
              </label>
              <p className="mt-2 text-sm text-(--muted)">{t("Type a name, phone, hotel or invoice number.")}</p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {!canSearch(query) ? (
                <p className="px-2 py-6 text-center text-(--muted)">{t("Start typing to find a customer, hotel or invoice.")}</p>
              ) : !visible ? (
                <p className="px-2 py-6 text-center text-(--muted)">{t("Searching...")}</p>
              ) : hits.length === 0 ? (
                <p className="px-2 py-6 text-center text-(--muted)">{t("No matches.")}</p>
              ) : (
                <div className="space-y-4">
                  {GROUPS.map((group) => {
                    const rows = visible?.[group.key] ?? [];
                    if (rows.length === 0) return null;
                    return (
                      <section key={group.key}>
                        <h3 className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">{t(group.label)}</h3>
                        <ul className="space-y-2">
                          {rows.map((hit) => {
                            const index = hits.findIndex((row) => row.kind === hit.kind && row.id === hit.id);
                            const selected = index === active;
                            return (
                              <li
                                key={`${hit.kind}-${hit.id}`}
                                className={`rounded-2xl border p-3 ${selected ? "border-(--teal) bg-(--teal-soft)" : "border-(--line) bg-white"}`}
                              >
                                <Link
                                  href={hit.href}
                                  onClick={closeAfterNavigate}
                                  onMouseEnter={() => setActive(index)}
                                  className="block rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--teal-soft)"
                                >
                                  <span className="block font-semibold text-(--ink)">{hit.title}</span>
                                  <span className="mt-0.5 block text-sm text-(--muted)">{hitSubtitle(hit, t)}</span>
                                </Link>
                                {hit.actions.length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {hit.actions.map((action) => (
                                      <Link
                                        key={action.href}
                                        href={action.href}
                                        onClick={closeAfterNavigate}
                                        className="inline-flex h-10 items-center rounded-full border border-(--line) bg-white px-3 text-sm font-semibold text-(--ink) hover:border-(--teal)"
                                      >
                                        {t(action.label)}
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
