import { cache } from "react";
import { asc, eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { productCategories, products, productCategoryAssignments } from "@/db/schema";
import { publicPath } from "@/lib/paths";
import type { NavItem } from "./site";

type Category = {
  id: string;
  title: string;
  path: string;
  parentId: string | null;
  showInMenu: boolean;
  listingConfig: Record<string, unknown>;
};
type Product = Pick<Category, "id" | "title" | "path"> & {
  categoryId: string | null;
  subCategoryId: string | null;
};
type Assignment = { productId: string; categoryId: string };

// Some WordPress products only have the /products/ wrapper as their parent.
function importedFamily(path: string) {
  if (/worm-gear-screw-jack/.test(path)) return "products/worm-gear-screw-jack";
  if (/hydraulic-power-pack/.test(path)) return "products/hydraulic-power-pack";
  if (/hydraulic-cylinder/.test(path)) return "products/hydraulic-cylinders";
  if (/bal(?:ing|er)-/.test(path)) return "baling-machines";
}

export function catalogueTree(categories: Category[], products: Product[], assignments: Assignment[]) {
  const wrapper = categories.find(c => c.path === "products");
  const byId = new Map(categories.map(c => [c.id, c]));
  const byPath = new Map(categories.map(c => [c.path, c.id]));
  const parents = new Map(categories.map(c => [c.id, c.parentId === wrapper?.id ? null : c.parentId]));
  const branches = new Map<string, string[]>();
  const ancestry = new Map<string, string[]>();
  for (const category of categories) {
    if (category === wrapper) continue;
    const chain: string[] = [];
    let id: string | null = category.id;
    while (id && !chain.includes(id) && byId.has(id)) {
      chain.push(id);
      id = parents.get(id) ?? null;
    }
    ancestry.set(category.id, chain);
    if (!id && chain.every(key => byId.get(key)?.showInMenu)) branches.set(category.id, chain);
  }

  const extra = new Map<string, string[]>();
  for (const link of assignments) {
    const ids = extra.get(link.productId) ?? [];
    ids.push(link.categoryId);
    extra.set(link.productId, ids);
  }
  const automatic = new Map<string, string[]>();
  for (const product of products) {
    const ids = new Set([product.categoryId, product.subCategoryId, ...(extra.get(product.id) ?? [])]);
    ids.delete(null);
    if (wrapper && ids.delete(wrapper.id) && !ids.size) {
      const family = importedFamily(product.path);
      if (family) ids.add(byPath.get(family) ?? null);
    }
    for (const id of ids) {
      if (!id || !byId.has(id)) continue;
      // A parent and its own subcategory are one assignment at the deepest level.
      if ([...ids].some(other => other && other !== id && ancestry.get(other)?.includes(id))) continue;
      const list = automatic.get(id) ?? [];
      list.push(product.id);
      automatic.set(id, list);
    }
  }

  const published = new Map(products.map(p => [p.id, p]));
  const productIds = new Map<string, string[]>();
  const children = new Map<string | null, Category[]>();
  for (const category of categories) {
    if (category === wrapper) continue;
    const custom = category.listingConfig.productIds;
    const ids = Array.isArray(custom) ? custom.filter((id): id is string => typeof id === "string")
      : automatic.get(category.id) ?? [];
    productIds.set(category.id, [...new Set(ids)].filter(id => published.has(id)));
    if (!branches.has(category.id)) continue;
    const parent = parents.get(category.id) ?? null;
    const siblings = children.get(parent) ?? [];
    siblings.push(category);
    children.set(parent, siblings);
  }
  const roots = children.get(null) ?? [];
  const groups = new Map<string, string[]>();
  function node(category: Category): NavItem {
    const nested = (children.get(category.id) ?? []).map(node);
    const links = (productIds.get(category.id) ?? []).map(id => {
      const product = published.get(id)!;
      return { id: "prod-" + id, label: product.title, href: publicPath(product.path), openInNewTab: false, children: [] };
    });
    const label = category.listingConfig.dropdownLabel;
    const customLabel = typeof label === "string" ? label.trim() : "";
    return { id: "cat-" + category.id, label: customLabel || category.title,
      customLabel: Boolean(customLabel), href: publicPath(category.path),
      openInNewTab: false, children: [...nested, ...links] };
  }
  function collect(category: Category): string[] {
    const ids = [...new Set([...(productIds.get(category.id) ?? []), ...(children.get(category.id) ?? []).flatMap(collect)])];
    groups.set(category.id, ids);
    return ids;
  }
  roots.forEach(collect);
  return { branches, groups, automatic, productIds, nav: roots.map(node), wrapper, hasCategories: categories.length > 0 };
}

export const loadCatalogueTree = cache(async (db: ReturnType<typeof getDb>) => {
  const [categories, models, tables] = await Promise.all([
    db.select({
      id: productCategories.id, title: productCategories.title, path: productCategories.path,
      parentId: productCategories.parentId, showInMenu: productCategories.showInMenu,
      listingConfig: productCategories.listingConfig,
    }).from(productCategories).where(eq(productCategories.status, "published"))
      .orderBy(asc(productCategories.sortOrder), asc(productCategories.title)),
    db.select({
      id: products.id, title: products.title, path: products.path,
      categoryId: products.categoryId, subCategoryId: products.subCategoryId,
    }).from(products).where(eq(products.status, "published"))
      .orderBy(asc(products.sortOrder), asc(products.title)),
    db.execute<{ name: string | null }>(sql`select to_regclass('public.product_category_assignments') as name`),
  ]);
  const assignments = tables[0]?.name ? await db.select({
    productId: productCategoryAssignments.productId, categoryId: productCategoryAssignments.categoryId,
  }).from(productCategoryAssignments) : [];
  return catalogueTree(categories, models, assignments);
});

export async function buildCatalogNavItems(db: ReturnType<typeof getDb>) {
  return (await loadCatalogueTree(db)).nav;
}
