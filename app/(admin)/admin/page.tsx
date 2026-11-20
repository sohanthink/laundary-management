import Link from "next/link";
import { SECTION_ORDER, SECTIONS, type SectionKey } from "@/components/admin-sections";
import { Tile, TileGrid } from "@/components/tiles";
import { requirePermission } from "@/server/auth/dal";
import { getT } from "@/server/i18n";

export default async function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  await requirePermission("admin:access");
  const t = await getT();
  const { s } = await searchParams;
  const active: SectionKey = typeof s === "string" && s in SECTIONS ? (s as SectionKey) : "daily";

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 flex-1">
        <TileGrid>
          {SECTIONS[active].tiles.map((tile) => (
            <Tile key={`${tile.href}-${tile.label}`} {...tile} />
          ))}
        </TileGrid>
      </div>

      <nav aria-label={t("Sections")} className="flex gap-3 overflow-x-auto lg:w-44 lg:flex-col">
        {SECTION_ORDER.map((key) => (
          <Link
            key={key}
            href={key === "daily" ? "/admin" : `/admin?s=${key}`}
            aria-current={active === key ? "page" : undefined}
            className={`flex min-h-16 min-w-32 flex-1 items-center justify-center rounded-2xl border-2 px-4 text-lg font-bold transition lg:min-h-24 lg:flex-none ${
              active === key
                ? "border-(--ink) bg-(--ink) text-white"
                : "border-(--line) bg-white text-(--ink) hover:border-(--teal)"
            }`}
          >
            {t(SECTIONS[key].label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
