"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { logAudit } from "@/server/audit";
import { requirePermission } from "@/server/auth/dal";
import { getT } from "@/server/i18n";
import { db } from "@/server/db";
import { checkbox, id, money, parseForm, text, type ActionState } from "@/server/forms";
import { BusinessError, done, revalidateAll, SERIALIZABLE, toActionError } from "@/server/modules/shared";
import { saveUpload } from "@/server/uploads";

const categorySchema = z.object({ name: text("Name") });

export async function createCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("catalog:manage");
  const parsed = parseForm(categorySchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const category = await db.$transaction(async (tx) => {
      const last = await tx.category.aggregate({ _max: { sortOrder: true } });
      return tx.category.create({
        data: { name: parsed.data.name, sortOrder: (last._max.sortOrder ?? -1) + 1 },
      });
    });
    await logAudit({ userId: user.id, action: "category.create", entity: "Category", entityId: category.id, after: category });
  } catch (error) {
    return toActionError(error);
  }
  return done((await getT())("Category \"{name}\" created.", { name: parsed.data.name }));
}

const renameCategorySchema = z.object({ id, name: text("Name") });

export async function renameCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("catalog:manage");
  const parsed = parseForm(renameCategorySchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const before = await db.category.findUnique({ where: { id: parsed.data.id } });
    const after = await db.category.update({ where: { id: parsed.data.id }, data: { name: parsed.data.name } });
    await logAudit({ userId: user.id, action: "category.rename", entity: "Category", entityId: after.id, before, after });
  } catch (error) {
    return toActionError(error);
  }
  return done("Category renamed.");
}

/** Saves the full category order. The client sends every category id, in the new sequence. */
export async function moveCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("catalog:manage");
  const ids = formData.getAll("id").map(String);
  if (ids.length === 0 || ids.some((value) => !value) || new Set(ids).size !== ids.length) {
    return { error: "Could not save the category order. Reload the page and try again." };
  }

  try {
    const after = await db.$transaction(async (tx) => {
      const categories = await tx.category.findMany({ select: { id: true, name: true } });
      if (categories.length !== ids.length || categories.some((category) => !ids.includes(category.id))) {
        throw new BusinessError("Could not save the category order. Reload the page and try again.");
      }
      const byId = new Map(categories.map((category) => [category.id, category]));
      await Promise.all(ids.map((categoryId, sortOrder) => tx.category.update({ where: { id: categoryId }, data: { sortOrder } })));
      return ids.map((categoryId, sortOrder) => ({ id: categoryId, name: byId.get(categoryId)!.name, sortOrder }));
    }, SERIALIZABLE);

    await logAudit({
      userId: user.id,
      action: "category.reorder",
      entity: "Category",
      after,
    });
  } catch (error) {
    return toActionError(error);
  }
  revalidateAll();
  redirect("/admin/products/categories?saved=1");
}

const productSchema = z.object({
  name: text("Name"),
  categoryId: z.string().min(1, "Choose a category"),
  basePrice: money("Base price"),
});

export async function createProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("catalog:manage");
  const parsed = parseForm(productSchema, formData);
  if (!parsed.success) return parsed.state;

  try {
    const photoPath = await saveUpload(formData.get("photo"), "products");
    const product = await db.product.create({ data: { ...parsed.data, photoPath } });
    await logAudit({ userId: user.id, action: "product.create", entity: "Product", entityId: product.id, after: product });
  } catch (error) {
    return toActionError(error);
  }
  return done((await getT())("Product \"{name}\" created.", { name: parsed.data.name }));
}

const updateProductSchema = productSchema.extend({
  id,
  isActive: checkbox,
});

export async function updateProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePermission("catalog:manage");
  const parsed = parseForm(updateProductSchema, formData);
  if (!parsed.success) return parsed.state;
  const { id: productId, ...data } = parsed.data;

  try {
    const before = await db.product.findUnique({ where: { id: productId } });
    if (!before) return { error: "Product not found." };
    const photoPath = await saveUpload(formData.get("photo"), "products");
    const after = await db.product.update({
      where: { id: productId },
      data: { ...data, ...(photoPath ? { photoPath } : {}) },
    });
    await logAudit({ userId: user.id, action: "product.update", entity: "Product", entityId: productId, before, after });
  } catch (error) {
    return toActionError(error);
  }
  revalidateAll();
  redirect("/admin/products");
}
