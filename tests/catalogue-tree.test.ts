import test from "node:test";
import assert from "node:assert/strict";
import { catalogueTree } from "../src/lib/cms/catalogue-tree";
import { applyDropdownLabels, mergeProductsNavChildren } from "../src/lib/cms/product-nav";

const category = (id: string, parentId: string | null = null) => ({
  id, parentId, title: id, path: id, showInMenu: true, listingConfig: {},
});
const product = (id: string, categoryId: string, subCategoryId: string | null = null) =>
  ({ id, title: id, path: id, categoryId, subCategoryId });

test("wrapper-only imports join their family without adding flat menu links", () => {
  const family = category("products/hydraulic-power-pack", "products");
  const model = product("products/5-hp-hydraulic-power-pack-price", "products");
  const tree = catalogueTree([category("products"), family], [model], []);
  assert.deepEqual(tree.nav.map(n => n.label), [family.title]);
  assert.equal(tree.nav[0].children[0].label, model.title);
});

test("subcategory takes precedence and a hidden child cannot leak back to the parent", () => {
  const parent = category("parent");
  const child = category("child", "parent");
  const models = [product("one", "parent", "child")];
  const tree = catalogueTree([parent, child], models, [{ categoryId: "child", productId: "one" }]);
  assert.deepEqual(tree.productIds.get("parent"), []);
  assert.deepEqual(tree.groups.get("parent"), ["one"]);
  assert.equal(tree.nav[0].children[0].children[0].label, "one");
  assert.deepEqual(catalogueTree([parent, {...child, showInMenu: false}], models, []).groups.get("parent"), []);
  const hidden = catalogueTree([{...parent, showInMenu: false}, child], models, []);
  assert.equal(hidden.branches.size, 0);
  assert.deepEqual(mergeProductsNavChildren([{...tree.nav[0], label:"Products"}], hidden.nav)[0].children, []);
});

test("manual order ignores stale and duplicate IDs and supports intentionally empty lists", () => {
  const build = (productIds: string[]) => catalogueTree(
    [{ ...category("jacks"), listingConfig: { productIds } }],
    [product("a", "jacks"), product("b", "other")], [],
  );
  const tree = build(["b", "stale", "b", "a"]);
  assert.deepEqual(tree.groups.get("jacks"), ["b", "a"]);
  assert.deepEqual(tree.nav[0].children.map(n => n.label), ["b", "a"]);
  assert.deepEqual(build([]).nav[0].children, []);
  assert.deepEqual(tree.automatic.get("jacks"), ["a"]);
});

test("category and model labels change independently of nested URLs", () => {
  const child = { ...category("packs", "hydraulics"), title: "Industrial Power Packs",
    path: "products/hydraulics/packs", listingConfig: { dropdownLabel: "  Power Pack Price  " } };
  const model = product("products/original-model", "packs");
  const tree = catalogueTree([category("hydraulics"), child], [model], []);
  const nav = applyDropdownLabels(tree.nav, [
    {location: "products", href: child.path, label: "Old saved label"},
    {location: "products", href: model.path, label: "5 HP"},
  ]);
  const nested = nav[0].children[0];
  assert.equal(nested.label, "Power Pack Price");
  assert.equal(nested.customLabel, true);
  assert.equal(nested.href, "/products/hydraulics/packs/");
  assert.equal(nested.children[0].label, "5 HP");
  assert.equal(nested.children[0].href, "/products/original-model/");
  assert.equal(child.title, "Industrial Power Packs");
  assert.equal(model.title, model.path);
  const renamed = mergeProductsNavChildren([{...nav[0], label: "Our Machines", href: "/products/", children: []}], nav);
  assert.equal(renamed[0].children[0].label, "hydraulics");
});

test("clearing a dropdown label uses the renamed category at the same path", () => {
  const row = {...category("unchanged"), title: "New name", listingConfig: {dropdownLabel: " "}};
  const item = catalogueTree([row], [], []).nav[0];
  assert.equal(item.label, "New name");
  assert.equal(item.href, "/unchanged/");
});
