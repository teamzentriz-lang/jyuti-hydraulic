import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { listingOrder, listingSchema, listingSettings } from "../src/lib/cms/product-listing";

test("automatic listing keeps all eligible categories for View More", () => {
  const groups = Array.from({ length: 15 }, () => ({ id: randomUUID() }));
  const config = listingSettings({ liveMeta: {} });
  assert.equal(config.batchSize, 12);
  assert.equal(config.buttonLabel, "View More");
  const ids = listingOrder(groups, [], config.ids);
  assert.deepEqual(ids.slice(0, 12), groups.slice(0, 12).map(item => item.id));
  assert.equal(ids.slice(12).length, 3);
});

test("selected products and categories retain manual positions without duplicates", () => {
  const groups = [{ id: randomUUID() }, { id: randomUUID() }];
  const product = { id: randomUUID() };
  const config = listingSettings({ productListing: {
    ids: [product.id, randomUUID(), groups[1].id, product.id], batchSize: 6, buttonLabel: "More items",
  } });
  assert.deepEqual(listingOrder(groups, [product], config.ids), [product.id, groups[1].id]);
  assert.equal(config.batchSize, 6);
  assert.equal(config.buttonLabel, "More items");
  assert.equal(listingSchema.safeParse({ ...config, batchSize: 0 }).success, false);
});
