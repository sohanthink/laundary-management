import "server-only";
import { getCurrentUser } from "@/server/auth/dal";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getCounterDues } from "@/server/modules/counter/queries";
import { invoiceNumber } from "@/server/modules/invoices/queries";
import { getDueByHotel } from "@/server/modules/ledger/core";
import { canSearch, cleanSearchQuery, matchRank, parseInvoiceQuery, phoneDigits } from "./parse";
import type { SearchHit, SearchResults } from "./types";

const TAKE = 6;
const FETCH = 12;

const empty = (query: string): SearchResults => ({
  query,
  hotels: [],
  customers: [],
  walkIns: [],
  invoices: [],
});

function top<T>(rows: T[], score: (row: T) => number) {
  return [...rows].sort((a, b) => score(a) - score(b)).slice(0, TAKE);
}

/** Logged-in admin only. Used by the header search. */
export async function searchAdmin(raw: string): Promise<SearchResults | null> {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword || !can(user, "admin:access")) return null;

  const query = cleanSearchQuery(raw);
  if (!canSearch(query)) return empty(query);

  const digits = phoneDigits(query);
  const invoice = parseInvoiceQuery(query);
  const text = { contains: query, mode: "insensitive" as const };

  const [hotels, customers, walkIns, invoices] = await Promise.all([
    db.hotel.findMany({
      where: {
        OR: [
          { name: text },
          { location: text },
          { phone: text },
          { taxNo: text },
          { email: text },
          { customer: { user: { name: text } } },
          { customer: { phone: text } },
          ...(digits ? [{ phone: { contains: digits } }, { customer: { phone: { contains: digits } } }] : []),
        ],
      },
      take: FETCH,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        location: true,
        phone: true,
        taxNo: true,
        isActive: true,
        customer: { select: { phone: true, user: { select: { name: true } } } },
      },
    }),
    db.customer.findMany({
      where: {
        OR: [
          { user: { name: text } },
          { user: { email: text } },
          { phone: text },
          { hotels: { some: { name: text } } },
          ...(digits ? [{ phone: { contains: digits } }] : []),
        ],
      },
      take: FETCH,
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        phone: true,
        user: { select: { name: true, email: true } },
        hotels: { select: { name: true }, orderBy: { name: "asc" }, take: 3 },
        _count: { select: { hotels: true } },
      },
    }),
    db.walkInCustomer.findMany({
      where: {
        OR: [
          { name: text },
          { phone: text },
          { email: text },
          ...(digits ? [{ phone: { contains: digits } }] : []),
        ],
      },
      take: FETCH,
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, phone: true },
    }),
    db.invoice.findMany({
      where: {
        OR: [
          { hotel: { name: text } },
          ...(invoice ? [{ number: invoice.number, ...(invoice.year ? { year: invoice.year } : {}) }] : []),
        ],
      },
      take: FETCH,
      orderBy: [{ year: "desc" }, { number: "desc" }],
      select: {
        id: true,
        number: true,
        year: true,
        total: true,
        status: true,
        hotel: { select: { id: true, name: true } },
      },
    }),
  ]);

  const rankedHotels = top(hotels, (hotel) =>
    matchRank([hotel.name, hotel.location, hotel.phone, hotel.taxNo, hotel.customer.user.name, hotel.customer.phone], query),
  );
  const rankedCustomers = top(customers, (customer) =>
    matchRank([customer.user.name, customer.user.email, customer.phone, ...customer.hotels.map((hotel) => hotel.name)], query),
  );
  const rankedWalkIns = top(walkIns, (customer) => matchRank([customer.name, customer.phone], query));
  const rankedInvoices = top(invoices, (row) => {
    if (invoice && row.number === invoice.number && (!invoice.year || row.year === invoice.year)) return 0;
    return matchRank([row.hotel.name, invoiceNumber(row)], query);
  });

  const [hotelDues, walkInDues] = await Promise.all([
    rankedHotels.length ? getDueByHotel(db, rankedHotels.map((hotel) => hotel.id)) : Promise.resolve(new Map<string, number>()),
    rankedWalkIns.length
      ? getCounterDues(
          db,
          rankedWalkIns.map((customer) => customer.id),
        )
      : Promise.resolve(new Map<string, number>()),
  ]);

  return {
    query,
    hotels: rankedHotels.map(
      (hotel): SearchHit => ({
        id: hotel.id,
        kind: "hotel",
        title: hotel.name,
        meta: [hotel.customer.user.name, hotel.location, hotel.phone ?? hotel.customer.phone].filter(Boolean).join(" · "),
        href: `/admin/hotels/${hotel.id}`,
        due: hotelDues.get(hotel.id) ?? 0,
        inactive: !hotel.isActive,
        actions: [
          { label: "Send", href: `/admin/send?hotel=${hotel.id}` },
          { label: "Collect", href: `/admin/collect?hotel=${hotel.id}` },
          { label: "Payment", href: `/admin/payments?hotel=${hotel.id}` },
          { label: "Invoice", href: `/admin/invoices/new?hotel=${hotel.id}` },
        ],
      }),
    ),
    customers: rankedCustomers.map(
      (customer): SearchHit => ({
        id: customer.id,
        kind: "customer",
        title: customer.user.name,
        meta: [customer.user.email, customer.phone, customer.hotels.map((hotel) => hotel.name).join(", ")]
          .filter(Boolean)
          .join(" · "),
        href: `/admin/customers/${customer.id}`,
        hotelCount: customer._count.hotels,
        actions: [],
      }),
    ),
    walkIns: rankedWalkIns.map(
      (customer): SearchHit => ({
        id: customer.id,
        kind: "walkin",
        title: customer.name || customer.phone,
        meta: customer.phone,
        href: `/admin/counter/customers/${customer.id}`,
        due: walkInDues.get(customer.id) ?? 0,
        actions: [{ label: "New order", href: `/admin/counter?phone=${encodeURIComponent(customer.phone)}` }],
      }),
    ),
    invoices: rankedInvoices.map(
      (row): SearchHit => ({
        id: row.id,
        kind: "invoice",
        title: invoiceNumber(row),
        meta: row.hotel.name,
        href: `/admin/invoices/${row.id}`,
        total: row.total,
        invoiceStatus: row.status === "UNPAID" ? "Unpaid" : row.status === "PAID" ? "Paid" : "Cancelled",
        actions: [{ label: "Hotel", href: `/admin/hotels/${row.hotel.id}` }],
      }),
    ),
  };
}
