import type { NavItem } from "@/lib/cms/site";
import { normalizePath, publicPath } from "@/lib/paths";


function fallbackProductMenu(): NavItem[] {
  const item = (
    id: string,
    label: string,
    href: string,
    children: NavItem[] = [],
  ): NavItem => ({
    id,
    label,
    href,
    openInNewTab: false,
    children,
  });

  return [
    item("fallback-cylinders", "Hydraulic Cylinder", "/hydraulic-cylinder/", [
      item(
        "fallback-double-acting",
        "Double Acting Hydraulic Cylinders",
        "/hydraulic-cylinder/double-acting-hydraulic-cylinders/",
      ),
      item(
        "fallback-single-acting",
        "Single Acting Hydraulic Cylinders",
        "/hydraulic-cylinder/single-acting-hydraulic-cylinders/",
      ),
      item(
        "fallback-magnetic",
        "Magnetic Hydraulic Cylinders",
        "/hydraulic-cylinder/magnetic-hydraulic-cylinders/",
      ),
      item(
        "fallback-reed-switch",
        "Reed Switch Hydraulic Cylinders",
        "/hydraulic-cylinder/reed-switch-hydraulic-cylinders/",
      ),
      item(
        "fallback-earth-moving",
        "Earth Moving & Construction Equipment Cylinders",
        "/hydraulic-cylinder/earth-moving-construction-equipment-cylinders/",
      ),
      item(
        "fallback-telescopic",
        "Telescopic Cylinders",
        "/hydraulic-cylinder/telescopic-cylinders/",
      ),
      item(
        "fallback-industrial",
        "Industrial Hydraulic Cylinders",
        "/hydraulic-cylinder/industrial-hydraulic-cylinders/",
      ),
    ]),
    item(
      "fallback-power-pack",
      "Hydraulic Power Pack",
      "/hydraulic-power-pack/",
    ),
    item("fallback-bevel-gear", "Bevel Gear Box", "/bevel-gear-box/"),
    item(
      "fallback-e-rickshaw",
      "E-Rickshaw Spare Parts",
      "/e-rickshaw-spare-parts/",
    ),
    item(
      "fallback-automatic-kit",
      "Automatic Hydraulic Kit for Tipper E-Rickshaw Garbage Loader",
      "/automatic-hydraulic-kit-for-tipper-e-rickshaw-garbage-loader/",
    ),
    item(
      "fallback-manual-kit",
      "Manual Hydraulic Kit for Tipper E-Rickshaw Garbage Loader",
      "/manual-hydraulic-kit-for-tipper-e-rickshaw-garbage-loader/",
    ),
    item("fallback-screw-jack", "Screw Jack", "/screw-jack/"),
    item(
      "fallback-worm-gear",
      "Worm Gear Screw Jack",
      "/worm-gear-screw-jack/",
    ),
  ];
}

export function isProductsNavItem(item: NavItem) {
  return normalizePath(item.href) === "products" || /^products$/i.test(item.label.trim());
}

export type NavLinkMenuRow = {
  id: string;
  label: string;
  href: string;
  location: string;
  parentId: string | null;
  openInNewTab: boolean;
  itemType: string;
  referenceId: string | null;
  sortOrder: number;
};

type CatalogIndex = {
  byPath: Map<string, NavItem>;
  byCategoryId: Map<string, NavItem>;
};

function catalogPathKey(href: string) {
  return normalizePath(href);
}

function indexCatalogTree(catalogNav: NavItem[]): CatalogIndex {
  const byPath = new Map<string, NavItem>();
  const byCategoryId = new Map<string, NavItem>();

  function walk(items: NavItem[]) {
    for (const item of items) {
      byPath.set(catalogPathKey(item.href), item);
      if (item.id.startsWith("cat-")) {
        byCategoryId.set(item.id.slice(4), item);
      }
      if (item.children.length) walk(item.children);
    }
  }

  walk(catalogNav);
  return { byPath, byCategoryId };
}

function catalogChildrenForLink(
  row: NavLinkMenuRow,
  catalog: CatalogIndex,
): NavItem[] {
  if (row.itemType === "product_category" && row.referenceId) {
    return catalog.byCategoryId.get(row.referenceId)?.children ?? [];
  }
  return catalog.byPath.get(catalogPathKey(row.href))?.children ?? [];
}

function navLinkRowToItem(row: NavLinkMenuRow, children: NavItem[]): NavItem {
  return {
    id: row.id,
    label: row.label,
    href: publicPath(row.href),
    openInNewTab: row.openInNewTab,
    children,
  };
}

function buildNavLinkBranch(
  rows: NavLinkMenuRow[],
  parentId: string | null,
  catalog: CatalogIndex,
): NavItem[] {
  return rows
    .filter((row) => (row.parentId ?? null) === parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
    .map((row) => {
      let children = buildNavLinkBranch(rows, row.id, catalog);
      if (!children.length) {
        children = catalogChildrenForLink(row, catalog);
      } else {
        children = children.map((child) =>
          enrichNavItemFromCatalog(child, catalog),
        );
      }
      return navLinkRowToItem(row, children);
    });
}

function enrichNavItemFromCatalog(
  item: NavItem,
  catalog: CatalogIndex,
): NavItem {
  const children = item.children.length
    ? item.children.map((child) => enrichNavItemFromCatalog(child, catalog))
    : (catalog.byPath.get(catalogPathKey(item.href))?.children ?? []);
  return { ...item, children };
}

/** Products hover menu: admin links first, then catalogue fallback. */
export function buildProductsDropdownNav(
  navRows: NavLinkMenuRow[],
  headerNav: NavItem[],
  catalogNav: NavItem[],
): NavItem[] {
  const catalog = indexCatalogTree(catalogNav);
  const productMenuRows = navRows.filter((row) => row.location === "products");

  if (productMenuRows.length) {
    const customMenu = buildNavLinkBranch(productMenuRows, null, catalog);
    // Imported/admin data can contain only orphaned child rows after a database
    // migration. Do not let those rows suppress the usable catalogue/fallback menu.
    if (customMenu.length) return customMenu;
  }

  const headerChildren = headerNav.find(isProductsNavItem)?.children ?? [];
  if (headerChildren.length) {
    return headerChildren.map((item) =>
      enrichNavItemFromCatalog(item, catalog),
    );
  }

  const resolvedCatalog = catalogNav.map((item) =>
    enrichNavItemFromCatalog(item, catalog),
  );
  return resolvedCatalog.length ? resolvedCatalog : fallbackProductMenu();
}

// Navigation labels can override text, never category placement or destinations.
export function applyDropdownLabels(
  items: NavItem[],
  rows: Pick<NavLinkMenuRow, "location" | "label" | "href">[],
): NavItem[] {
  const labels = new Map(rows.filter(row => row.location === "products")
    .map(row => [normalizePath(row.href), row.label.trim()]));
  function visit(item: NavItem): NavItem {
    const label = !item.customLabel && labels.get(normalizePath(item.href));
    return {
      ...item,
      ...(label ? { label, customLabel: true } : {}),
      children: item.children.map(visit),
    };
  }
  return items.map(visit);
}

export function mergeProductsNavChildren(
  headerNav: NavItem[],
  productsChildren: NavItem[],
): NavItem[] {
  return headerNav.map(item => isProductsNavItem(item) ? { ...item, children: productsChildren } : item);
}

export function dedupeNavRoots(items: NavItem[]): NavItem[] {
  const seen = new Set<string>();
  const out: NavItem[] = [];
  for (const item of items) {
    const key = `${item.label.trim().toLowerCase()}|${item.href.replace(/\/+$/, "") || "/"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
