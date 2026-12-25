"use client";

import { useEffect, useSyncExternalStore } from "react";

// Unfinished Send / Collect / Counter lists are kept in this browser so staff
// can leave the screen and come back. After one hour they are thrown away.
const PREFIX = "annafi:draft:";
const MAX_AGE_MS = 60 * 60 * 1000;

export type DraftMode = "send" | "collect";

export function draftKey(mode: DraftMode, hotelId: string) {
  return `${PREFIX}${mode}:${hotelId}`;
}

export function loadDraft<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function clearDraft(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // storage unavailable (private mode): nothing to clear
  }
}

/** Saves `data` while `keep` is true, removes the draft otherwise. */
export function useSaveDraft(key: string, data: unknown, keep: boolean, refresh?: unknown, enabled = true) {
  const json = JSON.stringify(data);
  useEffect(() => {
    if (!enabled) return;
    try {
      if (keep) window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: JSON.parse(json) }));
      else window.localStorage.removeItem(key);
    } catch {
      // storage full or unavailable: the list still works, it just isn't kept
    }
  }, [key, json, keep, refresh, enabled]);
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. */
export function useIsClient() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function readDraftJson(key: string) {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function parseDraft<T>(raw: string): T | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * Reads a draft after hydration.
 * Server HTML and the first client render stay empty, so the till can paint immediately.
 */
export function useHydratedDraft<T>(key: string) {
  const raw = useSyncExternalStore(subscribeStorage, () => readDraftJson(key), () => "");
  return parseDraft<T>(raw);
}

/** Hotel ids that have an unfinished list for this mode (comma-joined for a stable snapshot). */
export function useDraftHotelIds(mode: DraftMode): Set<string> {
  const snapshot = useSyncExternalStore(
    subscribeStorage,
    () => {
      const ids: string[] = [];
      const prefix = `${PREFIX}${mode}:`;
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key?.startsWith(prefix) && loadDraft(key)) ids.push(key.slice(prefix.length));
      }
      return ids.sort().join(",");
    },
    () => "",
  );
  return new Set(snapshot ? snapshot.split(",") : []);
}

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function subscribeCoarsePointer(onChange: () => void) {
  const media = window.matchMedia("(pointer: coarse)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** True on tablets and phones, after hydration. */
export function useCoarsePointer() {
  return useSyncExternalStore(
    subscribeCoarsePointer,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}
