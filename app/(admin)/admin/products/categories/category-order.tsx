"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { startTransition, useActionState, useRef, useState } from "react";
import { useT } from "@/components/i18n-provider";
import { ActionForm, FormMessage } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import type { ActionState } from "@/server/forms";
import { moveCategory, renameCategory } from "@/server/modules/products/actions";

export type CategoryRow = { id: string; name: string; products: number };

function moveItem<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function CategoryOrder({ categories }: { categories: CategoryRow[] }) {
  const t = useT();
  const [order, setOrder] = useState(categories);
  const previousOrder = useRef(categories);
  const [state, formAction, pending] = useActionState(async (_previous: ActionState, formData: FormData) => {
    const result = await moveCategory(_previous, formData);
    if (result?.error) setOrder(previousOrder.current);
    return result;
  }, undefined);

  function place(id: string, toIndex: number) {
    const from = order.findIndex((category) => category.id === id);
    if (from < 0 || from === toIndex || pending) return;
    const next = moveItem(order, from, toIndex);
    previousOrder.current = order;
    setOrder(next);
    const formData = new FormData();
    for (const category of next) formData.append("id", category.id);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-(--muted)">
        {t("This order is used on Send, Collect and Counter. Place a category first, or at any other position.")}
      </p>
      {pending && <p className="text-sm text-(--muted)">{t("Saving order...")}</p>}
      <FormMessage state={pending ? undefined : state} />
      <ul className="space-y-3">
        {order.map((category, index) => (
          <li key={category.id} className="rounded-2xl border border-(--line) p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--paper) text-sm font-semibold tabular-nums text-(--ink)">
                {index + 1}
              </span>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="size-11 px-0"
                  disabled={pending || index === 0}
                  aria-label={t("Move {name} up", { name: category.name })}
                  onClick={() => place(category.id, index - 1)}
                >
                  <ChevronUp className="size-5" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="size-11 px-0"
                  disabled={pending || index === order.length - 1}
                  aria-label={t("Move {name} down", { name: category.name })}
                  onClick={() => place(category.id, index + 1)}
                >
                  <ChevronDown className="size-5" />
                </Button>
              </div>
              <label className="flex items-center gap-2 text-sm text-(--muted)">
                <span className="whitespace-nowrap">{t("Place as")}</span>
                <Select
                  aria-label={t("Place {name} as", { name: category.name })}
                  value={String(index)}
                  disabled={pending}
                  className="w-24"
                  onChange={(event) => place(category.id, Number(event.target.value))}
                >
                  {order.map((_, position) => (
                    <option key={position} value={position}>
                      {position + 1}
                    </option>
                  ))}
                </Select>
              </label>
              <ActionForm
                action={renameCategory}
                submitLabel="Rename"
                resetOnSuccess={false}
                className="flex min-w-0 flex-1 flex-wrap items-center gap-3"
              >
                <input type="hidden" name="id" value={category.id} />
                <Input name="name" defaultValue={category.name} className="max-w-xs" required />
                <span className="text-sm text-(--muted)">{t("{count} products", { count: category.products })}</span>
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
