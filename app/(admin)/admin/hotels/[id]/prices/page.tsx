import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { LinkButton } from "@/components/ui/link-button";
import { Card, Empty, PageHeader, Table, Td, Th } from "@/components/ui/layout";
import { formatDate } from "@/server/dates";
import { formatMoney, toMoneyInput } from "@/server/money";
import { removeHotelPrice, setHotelPrice } from "@/server/modules/prices/actions";
import { getHotelPricePage } from "@/server/modules/prices/queries";
import { describeDiscount } from "@/server/pricing";
import { DiscountFields } from "./discount-fields";
import { getT } from "@/server/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Agreed prices") };
}

export default async function HotelPricesPage({ params }: PageProps<"/admin/hotels/[id]/prices">) {
  const t = await getT();
  const { id } = await params;
  const { hotel, prices, addable, history } = await getHotelPricePage(id);
  if (!hotel) notFound();

  return (
    <>
      <PageHeader
        title={`${hotel.name}: ${t("agreed prices")}`}
        description="These products appear on Send for this hotel. Old sends keep their old prices."
        actions={
          <>
            <LinkButton href={`/admin/send?hotel=${hotel.id}`} variant="primary">
              Send to this hotel
            </LinkButton>
            <LinkButton href={`/admin/hotels/${hotel.id}`}>Hotel profile</LinkButton>
          </>
        }
      />

      <div className="space-y-6">
        <Card title="Deal">
          {addable.length > 0 && (
            <div className="mb-4 rounded-2xl border border-dashed border-(--line) bg-(--paper)/60 p-3">
              <p className="mb-2 text-sm font-medium text-(--muted)">{t("Add a product")}</p>
              <ActionForm action={setHotelPrice} submitLabel="Add" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="hotelId" value={hotel.id} />
                <DiscountFields key={addable.map((p) => p.id).join()} products={addable} />
              </ActionForm>
            </div>
          )}

          {prices.length === 0 ? (
            <Empty>No products agreed yet.</Empty>
          ) : (
            <ul className="divide-y divide-(--line)">
              {prices.map((price) => (
                <li key={price.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="mb-2">
                    <p className="font-medium">{price.product.name}</p>
                    <p className="text-sm text-(--muted)">
                      {t("Base")} {formatMoney(price.product.basePrice)}
                      {" · "}
                      {t("since {date}", { date: formatDate(price.validFrom) })}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionForm
                      action={setHotelPrice}
                      submitLabel="Save"
                      resetOnSuccess={false}
                      className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="hotelId" value={hotel.id} />
                      <DiscountFields
                        product={{
                          id: price.product.id,
                          name: price.product.name,
                          basePrice: price.product.basePrice,
                        }}
                        defaultType={price.discountType}
                        defaultValue={price.discountType === "NONE" ? "" : toMoneyInput(price.discountValue)}
                      />
                    </ActionForm>
                    <ActionForm
                      action={removeHotelPrice}
                      submitLabel="Remove"
                      submitVariant="danger"
                      confirm={`Remove ${price.product.name} from ${hotel.name}'s deal?`}
                      className="flex items-center"
                    >
                      <input type="hidden" name="hotelId" value={hotel.id} />
                      <input type="hidden" name="productId" value={price.productId} />
                    </ActionForm>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {addable.length === 0 && prices.length > 0 && (
            <p className="mt-3 text-sm text-(--muted)">{t("All active products are already in this deal.")}</p>
          )}
        </Card>

        {history.length > 0 && (
          <details className="group rounded-3xl border border-(--line) bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
              <span>{t("Price history")}</span>
              <span className="rounded-xl border border-(--line) px-3 py-1.5 text-sm font-medium text-(--muted) group-open:border-(--teal) group-open:text-(--teal)">
                <span className="group-open:hidden">{t("Show")}</span>
                <span className="hidden group-open:inline">{t("Hide")}</span>
              </span>
            </summary>
            <div className="border-t border-(--line) px-5 py-4 sm:px-6">
              <Table>
                <thead>
                  <tr>
                    <Th>Product</Th>
                    <Th>Discount</Th>
                    <Th align="right">Agreed price</Th>
                    <Th>From</Th>
                    <Th>To</Th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id}>
                      <Td>{h.product.name}</Td>
                      <Td>{describeDiscount(h.discountType, h.discountValue, t)}</Td>
                      <Td align="right">{formatMoney(h.agreedPrice)}</Td>
                      <Td>{formatDate(h.validFrom)}</Td>
                      <Td>{h.validTo ? formatDate(h.validTo) : "-"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </details>
        )}
      </div>
    </>
  );
}
