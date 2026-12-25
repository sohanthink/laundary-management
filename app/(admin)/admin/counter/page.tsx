import type { Metadata } from "next";
import { ClientOnly } from "@/components/pos/client-only";
import { LinkButton } from "@/components/ui/link-button";
import { getT } from "@/server/i18n";
import { getCounterScreen } from "@/server/modules/counter/queries";
import { CounterPos } from "./counter-pos";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Counter") };
}

export default async function CounterPage({ searchParams }: PageProps<"/admin/counter">) {
  const t = await getT();
  const { phone } = await searchParams;
  const { items } = await getCounterScreen(typeof phone === "string" ? phone : undefined);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-(--ink) sm:text-4xl">{t("Counter (walk-in customers)")}</h1>
        <div className="flex gap-2">
          <LinkButton href="/admin/counter/customers">Walk-in customers</LinkButton>
          <LinkButton href="/admin/products">Products</LinkButton>
        </div>
      </div>
      <ClientOnly>
        <CounterPos
          items={items.map((i) => ({
            id: i.id,
            name: i.name,
            category: i.category.name,
            photoPath: i.photoPath,
            washIronPrice: i.basePrice,
          }))}
          initialPhone={typeof phone === "string" ? phone : undefined}
        />
      </ClientOnly>
    </div>
  );
}
