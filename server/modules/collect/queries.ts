import "server-only";
import { requirePermission } from "@/server/auth/dal";
import { db } from "@/server/db";
import { getDue } from "@/server/modules/ledger/core";
import { activePrices } from "@/server/modules/prices/queries";
import { getItemTracking, getProductTracking, itemKey, lastChargedPrices } from "@/server/modules/tracking/core";

export async function getCollectScreen(hotelId: string | undefined) {
  await requirePermission("return:create");
  const empty = { hotel: null, rows: [], itemRows: [], usualProductIds: [] as string[], due: 0 };
  if (!hotelId) return empty;

  const [hotel, tracks, itemTracks, catalog, deal, lastPrices, due] = await Promise.all([
    db.hotel.findUnique({ where: { id: hotelId } }),
    getProductTracking(db, hotelId),
    getItemTracking(db, hotelId),
    db.product.findMany({
      where: { isActive: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, photoPath: true, category: { select: { name: true, sortOrder: true } } },
    }),
    activePrices(db, hotelId),
    lastChargedPrices(db, hotelId),
    getDue(db, hotelId),
  ]);
  if (!hotel) return empty;

  const held = tracks.filter((t) => t.atHotel > 0);
  const product = new Map(catalog.map((p) => [p.id, p]));
  const agreed = new Map(deal.map((p) => [p.productId, p.agreedPrice]));

  const rows = held
    .map((t) => {
      const p = product.get(t.productId);
      return {
        productId: t.productId,
        name: p?.name ?? "",
        category: p?.category.name ?? "",
        categorySort: p?.category.sortOrder ?? 0,
        photoPath: p?.photoPath ?? null,
        atHotel: t.atHotel,
        creditPrice: lastPrices.get(t.productId) ?? agreed.get(t.productId) ?? 0,
      };
    })
    .filter((r) => r.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Pick up hotel pieces to wash: same base product catalog (not a profile list).
  const withUs = new Map(itemTracks.map((t) => [t.key, t.withUs]));
  const itemRows = catalog.map((p) => {
    const key = itemKey(p.id, p.name);
    return {
      key,
      productId: p.id as string | null,
      name: p.name,
      category: p.category.name,
      categorySort: p.category.sortOrder,
      photoPath: p.photoPath,
      withUs: withUs.get(key) ?? 0,
    };
  });

  return { hotel, rows, itemRows, usualProductIds: deal.map((p) => p.productId), due };
}
