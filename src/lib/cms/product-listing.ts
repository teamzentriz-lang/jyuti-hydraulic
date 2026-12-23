import { z } from "zod";

export const listingSchema = z.object({
  ids: z.array(z.uuid()).transform(ids => [...new Set(ids)]),
  batchSize: z.number().int().min(1).max(60),
  buttonLabel: z.string().trim().min(1).max(50),
});

export function listingSettings(config: Record<string, unknown> | undefined) {
  const saved = listingSchema.safeParse(config?.productListing);
  return saved.success ? saved.data : { ids: [], batchSize: 12, buttonLabel: "View More" };
}

// A blank selection follows the published category order, including new categories.
export function listingOrder(groups: { id: string }[], items: { id: string }[], ids: string[]) {
  const available = new Set([...groups, ...items].map(item => item.id));
  const selected = ids.filter(id => available.has(id));
  return selected.length ? selected : groups.map(group => group.id);
}
