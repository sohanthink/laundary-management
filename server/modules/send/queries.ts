import "server-only";
import type { Prisma } from "@prisma/client";
import { requirePermission } from "@/server/auth/dal";
import { db } from "@/server/db";
import { getDue } from "@/server/modules/ledger/core";
import { activePrices } from "@/server/modules/prices/queries";
import { getItemTracking, getProductTracking, itemKey, lastWashingPrices } from "@/server/modules/tracking/core";

export async function getSendScreen(hotelId: string | undefined) {
  await requirePermission("send:create");
  const empty = { hotel: null, rows: [], extraRows: [], itemRows: [], due: 0 };
  if (!hotelId) return empty;

  const hotel = await db.hotel.findUnique({ where: { id: hotelId } });
  if (!hotel) return empty;

  const [prices, due, productTracks, itemTracks, washPrices, catalog] = await Promise.all([
    activePrices(db, hotelId),
    getDue(db, hotelId),
    getProductTracking(db, hotelId),
    getItemTracking(db, hotelId),
    lastWashingPrices(db, hotelId),
    db.product.findMany({
      where: { isActive: true },
      orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, photoPath: true, category: { select: { name: true } } },
    }),
  ]);
  const atHotel = new Map(productTracks.map((t) => [t.productId, t.atHotel]));
  const withUs = new Map(itemTracks.map((t) => [t.key, t.withUs]));

  // Your linen: products this hotel has a price deal for.
  const rows = prices
    .filter((p) => p.product.isActive)
    .map((p) => ({
      productId: p.productId,
      name: p.product.name,
      category: p.product.category.name,
      photoPath: p.product.photoPath,
      basePrice: p.product.basePrice,
      agreedPrice: p.agreedPrice,
      atHotel: atHotel.get(p.productId) ?? 0,
    }));

  const inDeal = new Set(rows.map((r) => r.productId));
  const extraCatalog = await db.product.findMany({
    where: { isActive: true, ...(inDeal.size > 0 ? { id: { notIn: [...inDeal] } } : {}) },
    orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
    select: { id: true, name: true, basePrice: true, photoPath: true, category: { select: { name: true } } },
  });
  const extraRows = extraCatalog.map((p) => ({
    productId: p.id,
    name: p.name,
    category: p.category.name,
    photoPath: p.photoPath,
    basePrice: p.basePrice,
    agreedPrice: p.basePrice,
    atHotel: atHotel.get(p.id) ?? 0,
  }));

  // Wash theirs: the same base product list (not a hotel-specific profile list).
  const itemRows = catalog.map((p) => {
    const key = itemKey(p.id, p.name);
    return {
      key,
      productId: p.id,
      name: p.name,
      category: p.category.name,
      photoPath: p.photoPath,
      withUs: withUs.get(key) ?? 0,
      lastPrice: washPrices.get(key) ?? null,
    };
  });

  return { hotel, rows, extraRows, itemRows, due };
}

const sendInclude = {
  hotel: { include: { customer: { include: { user: true } } } },
  lines: { include: { product: true } },
  itemLines: true,
  ledgerEntries: true,
} satisfies Prisma.SendInclude;

export type SendWithDetails = Prisma.SendGetPayload<{ include: typeof sendInclude }>;

/** No auth check: callers must check access (admin or owning hotel owner). */
export function findSend(sendId: string) {
  return db.send.findUnique({ where: { id: sendId }, include: sendInclude });
}

export async function getSend(sendId: string) {
  await requirePermission("admin:access");
  return findSend(sendId);
}

export async function listSends(filter: { hotelId?: string; take?: number } = {}) {
  await requirePermission("admin:access");
  return db.send.findMany({
    where: filter.hotelId ? { hotelId: filter.hotelId } : {},
    include: { hotel: true, _count: { select: { lines: true, itemLines: true } } },
    orderBy: { createdAt: "desc" },
    take: filter.take ?? 50,
  });
}
