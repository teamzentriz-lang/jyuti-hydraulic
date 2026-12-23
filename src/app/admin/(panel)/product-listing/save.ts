"use server";

import { eq, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { getDb } from "@/db";
import { toCmsMessage } from "@/db/errors";
import { productCategories } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { requirePermission } from "@/lib/authorization";
import { listingSchema } from "@/lib/cms/product-listing";
import { revalidatePublicSite } from "@/lib/cms/revalidate-public";

export async function saveListing(_previous: { error: string } | null, form: FormData) {
  try {
    const actor = await requireUser();
    requirePermission(actor, "cms.catalogue.manage");
    const manual = form.has("custom");
    const parsed = listingSchema.safeParse({
      ids: manual ? JSON.parse(String(form.get("ids"))) : [],
      batchSize: Number(form.get("batchSize")),
      buttonLabel: form.get("buttonLabel"),
    });
    if (!parsed.success) return { error: "Check the batch size, button text and selected cards." };
    if (manual && !parsed.data.ids.length) return { error: "Choose at least one card or switch to automatic categories." };
    const [row] = await getDb().update(productCategories).set({
      listingConfig: sql`${productCategories.listingConfig} || ${JSON.stringify({ productListing: parsed.data })}::jsonb`,
      updatedAt: new Date(),
    }).where(eq(productCategories.path, "products")).returning({ id: productCategories.id });
    if (!row) return { error: "The Products category is missing." };
    revalidatePublicSite(["products"]);
    await writeAuditLog({ actorId: actor.id, action: "updated", entityType: "product_listing", entityId: row.id });
    return { error: "" };
  } catch (error) {
    unstable_rethrow(error);
    return { error: toCmsMessage(error) };
  }
}
