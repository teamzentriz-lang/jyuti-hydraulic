import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Notice, PageHeader } from "@/components/admin/page-header";
import { secondaryButtonClass } from "@/components/admin/styles";
import { loadCatalogueTree } from "@/lib/cms/catalogue-tree";
import { applyDropdownLabels } from "@/lib/cms/product-nav";
import { cleanPublicTitle } from "@/lib/cms/clean-copy";
import type { NavItem } from "@/lib/cms/site";
import { getDb } from "@/db";
import { navLinks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { requirePermission } from "@/lib/authorization";

export default async function ProductsMenuPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams;
  requirePermission(await requireUser(), "cms.navigation.manage");
  const db = getDb();
  const rows = await db
    .select({
      id: navLinks.id,
      location: navLinks.location,
      label: navLinks.label,
      href: navLinks.href,
      sortOrder: navLinks.sortOrder,
      isActive: navLinks.isActive,
      parentId: navLinks.parentId,
    })
    .from(navLinks)
    .where(eq(navLinks.location, "products"))
    .orderBy(asc(navLinks.sortOrder), asc(navLinks.label));

  const tree = await loadCatalogueTree(db);
  const menu = applyDropdownLabels(tree.nav, rows.filter(row => row.isActive));
  function renderItems(items: NavItem[]) {
    return (
      <ul className="ml-3 border-l border-line pl-3">
        {items.map(item => {
          const label = item.customLabel ? item.label : cleanPublicTitle(item.label);
          const category = item.id.startsWith("cat-");
          const edit = category
            ? "/admin/product-categories/" + item.id.slice(4)
            : "/admin/nav-links/new?location=products&href=" + encodeURIComponent(item.href) + "&label=" + encodeURIComponent(label);
          const override = rows.find(row => row.href.replace(/\/+$/, "") === item.href.replace(/\/+$/, ""));
          return (
            <li key={item.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={!category && override ? "/admin/nav-links/" + override.id : edit} className="font-semibold text-navy hover:underline">{label}</Link>
                <span className="break-all text-xs text-muted">{item.href}</span>
              </div>
              {item.children.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-sm text-muted">Show submenu</summary>
                  {renderItems(item.children)}
                </details>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Site"
        title="Products menu"
        description="Select a category to edit its name or dropdown label. Expand its submenu to edit individual product labels."
        action={
          <Link href="/admin/product-categories" className={secondaryButtonClass}>
            Manage categories
          </Link>
        }
      />
      {params.saved ? <Notice tone="ok">Menu link saved.</Notice> : null}
      <section className="rounded-lg border border-line bg-white p-4">
        <p className="mb-4 text-sm text-muted">
          Category labels take priority over matching navigation links. Product labels use the existing product URL.
          Manage saved link overrides in <Link href="/admin/nav-links" className="underline">Navigation</Link>.
        </p>
        {tree.hasCategories ? renderItems(menu) : (
          <Link href="/admin/nav-links/new?location=products" className="underline">Add menu item</Link>
        )}
      </section>
    </>
  );
}
