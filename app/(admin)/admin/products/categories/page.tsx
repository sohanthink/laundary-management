import type { Metadata } from "next";
import { ActionForm } from "@/components/ui/action-form";
import { LinkButton } from "@/components/ui/link-button";
import { TextField } from "@/components/ui/field";
import { Card, Empty, PageHeader } from "@/components/ui/layout";
import { createCategory } from "@/server/modules/products/actions";
import { getCategories } from "@/server/modules/products/queries";
import { getT } from "@/server/i18n";
import { CategoryOrder } from "./category-order";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Categories") };
}

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/products/categories">) {
  const { saved } = await searchParams;
  const categories = await getCategories();

  return (
    <>
      <PageHeader
        title="Categories"
        description="Group your products, then set the order used on Send, Collect and Counter."
        actions={<LinkButton href="/admin/products">Back to products</LinkButton>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card title="All categories">
          {categories.length === 0 ? (
            <Empty>No categories yet.</Empty>
          ) : (
            <>
              {saved === "1" && (
                <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {(await getT())("Category order saved.")}
                </p>
              )}
              <CategoryOrder
                key={categories.map((category) => `${category.id}:${category.name}`).join("|")}
                categories={categories.map((category) => ({
                  id: category.id,
                  name: category.name,
                  products: category._count.products,
                }))}
              />
            </>
          )}
        </Card>
        <Card title="New category">
          <ActionForm action={createCategory} submitLabel="Create">
            <TextField label="Name" name="name" placeholder="Bedding" required />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
