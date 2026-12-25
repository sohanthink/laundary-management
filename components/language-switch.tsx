"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale } from "@/components/i18n-provider";
import type { Locale } from "@/i18n/core";
import { setLanguage } from "@/server/modules/settings/actions";

const LABELS = { en: "EN", it: "IT" } as const;

export function LanguageSwitch() {
  const current = useLocale();
  const router = useRouter();
  const [pendingLocale, setPendingLocale] = useState<Locale | null>(null);
  const [pending, startTransition] = useTransition();
  const selected = pendingLocale ?? current;

  function choose(locale: Locale) {
    if (locale === selected) return;
    setPendingLocale(locale);
    const formData = new FormData();
    formData.set("locale", locale);
    startTransition(async () => {
      await setLanguage(formData);
      router.refresh();
    });
  }

  return (
    <div className="flex overflow-hidden rounded-full border border-(--line) bg-white" aria-busy={pending}>
      {(Object.keys(LABELS) as Locale[]).map((locale) => (
        <button
          key={locale}
          type="button"
          disabled={pending}
          aria-pressed={selected === locale}
          aria-label={locale === "en" ? "English" : "Italiano"}
          onClick={() => choose(locale)}
          className={`h-10 min-w-12 px-3 text-sm font-semibold transition ${
            selected === locale ? "bg-(--teal) text-white" : "text-(--muted) hover:text-(--ink)"
          }`}
        >
          {LABELS[locale]}
        </button>
      ))}
    </div>
  );
}
