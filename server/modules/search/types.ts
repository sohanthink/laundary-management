export type SearchAction = { label: string; href: string };

export type SearchHit = {
  id: string;
  kind: "hotel" | "customer" | "walkin" | "invoice";
  title: string;
  meta: string;
  href: string;
  actions: SearchAction[];
  due?: number;
  total?: number;
  hotelCount?: number;
  inactive?: boolean;
  invoiceStatus?: "Unpaid" | "Paid" | "Cancelled";
};

export type SearchResults = {
  query: string;
  hotels: SearchHit[];
  customers: SearchHit[];
  walkIns: SearchHit[];
  invoices: SearchHit[];
};
