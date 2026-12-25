"use client";

import { useState, type ReactNode } from "react";

type GroupedItem = { category: string; name: string; categorySort?: number };

/** Groups items by category, using the shop category order, then A–Z within each group. */
export function byCategory<T extends GroupedItem>(items: T[]) {
  const map = new Map<string, T[]>();
  const sorts = new Map<string, number>();
  for (const item of items) {
    const list = map.get(item.category) ?? [];
    list.push(item);
    map.set(item.category, list);
    const sort = item.categorySort ?? Number.MAX_SAFE_INTEGER;
    sorts.set(item.category, Math.min(sorts.get(item.category) ?? sort, sort));
  }
  return [...map.entries()]
    .map(([category, group]) => ({
      category,
      items: [...group].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => {
      const byOrder = (sorts.get(a.category) ?? Number.MAX_SAFE_INTEGER) - (sorts.get(b.category) ?? Number.MAX_SAFE_INTEGER);
      return byOrder !== 0 ? byOrder : a.category.localeCompare(b.category);
    });
}

/** Category buttons; only the selected category’s products are shown. */
export function CategoryGrid<T extends GroupedItem>({
  items,
  renderItem,
}: {
  items: T[];
  renderItem: (item: T) => ReactNode;
}) {
  const groups = byCategory(items);
  const [picked, setPicked] = useState<string | null>(null);

  if (groups.length === 0) return null;

  const active = groups.some((g) => g.category === picked) ? picked! : groups[0].category;
  const selected = groups.find((g) => g.category === active)!;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categories">
        {groups.map(({ category, items: group }) => {
          const isActive = category === active;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setPicked(category)}
              className={`min-h-11 rounded-xl border-2 px-4 text-sm font-semibold uppercase tracking-wide transition ${
                isActive
                  ? "border-(--teal) bg-(--teal) text-white"
                  : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
              }`}
            >
              {category}
              <span className={`ml-2 tabular-nums ${isActive ? "text-white/80" : "text-(--muted)"}`}>{group.length}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-2" role="tabpanel" aria-label={selected.category}>
        {selected.items.map(renderItem)}
      </div>
    </div>
  );
}
