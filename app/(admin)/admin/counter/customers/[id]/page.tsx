import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { TextField } from "@/components/ui/field";
import { Card, PageHeader } from "@/components/ui/layout";
import { LinkButton } from "@/components/ui/link-button";
import { Modal } from "@/components/ui/modal";
import { formatDateTime } from "@/server/dates";
import { getT } from "@/server/i18n";
import { formatMoney } from "@/server/money";
import { convertWalkInToHotel, updateWalkInCustomer } from "@/server/modules/counter/actions";
import { getWalkInCustomer } from "@/server/modules/counter/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Walk-in customers") };
}

export default async function WalkInCustomerPage({ params }: PageProps<"/admin/counter/customers/[id]">) {
  const t = await getT();
  const { id } = await params;
  const result = await getWalkInCustomer(id);
  if (!result) notFound();
  const { customer, due } = result;

  return (
    <>
      <PageHeader
        title={customer.name || customer.phone}
        description={`${customer.phone} · ${t("Due")} ${formatMoney(due)}`}
        actions={
          <>
            <LinkButton href={`/admin/counter?phone=${encodeURIComponent(customer.phone)}`} variant="primary">
              New order
            </LinkButton>
            <LinkButton href="/admin/counter/customers">Walk-in customers</LinkButton>
            {customer.convertedCustomer && (
              <>
                <LinkButton href={`/admin/customers/${customer.convertedCustomer.id}`}>Hotel customer</LinkButton>
                {customer.convertedCustomer.hotels[0] && (
                  <LinkButton href={`/admin/hotels/${customer.convertedCustomer.hotels[0].id}`}>{customer.convertedCustomer.hotels[0].name}</LinkButton>
                )}
              </>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <ActionForm action={updateWalkInCustomer} submitLabel="Save" resetOnSuccess={false}>
            <input type="hidden" name="id" value={customer.id} />
            <TextField label="Name" name="name" defaultValue={customer.name ?? ""} />
            <TextField label="Email" name="email" type="email" defaultValue={customer.email ?? ""} />
            <TextField label="Address" name="address" defaultValue={customer.address ?? ""} />
            <TextField label="Notes" name="notes" defaultValue={customer.notes ?? ""} />
          </ActionForm>
        </Card>

        <Card title="Recent orders">
          {customer.sales.length === 0 ? (
            <p className="text-sm text-(--muted)">{t("No orders yet.")}</p>
          ) : (
            <ul className="divide-y divide-(--line) text-sm">
              {customer.sales.map((sale) => (
                <li key={sale.id} className="flex items-center justify-between gap-3 py-2">
                  <LinkButton href={`/admin/counter/${sale.id}`} size="sm" variant="ghost">
                    #{sale.number} · {formatDateTime(sale.createdAt)}
                  </LinkButton>
                  <span className="font-semibold tabular-nums">{formatMoney(sale.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {!customer.convertedCustomerId && (
        <div className="mt-6">
          <Modal
            trigger="Convert to hotel"
            title="Convert to hotel"
            description="Creates a hotel owner login and a hotel. Walk-in orders stay on this profile."
          >
            <ActionForm action={convertWalkInToHotel} submitLabel="Convert to hotel" closeOnSuccess={false}>
              <input type="hidden" name="id" value={customer.id} />
              <TextField label="Owner name" name="name" defaultValue={customer.name ?? ""} required />
              <TextField label="Email (used to sign in)" name="email" type="email" defaultValue={customer.email ?? ""} required />
              <TextField label="Hotel / guest house name" name="hotelName" defaultValue={customer.name ?? ""} required />
              <TextField label="Location" name="location" required />
            </ActionForm>
          </Modal>
        </div>
      )}
    </>
  );
}
