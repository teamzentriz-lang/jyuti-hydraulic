import { loadCatalogueTree } from "./catalogue-tree";
import { cache } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { classifyDatabaseError } from "@/db/errors";
import {
  footerSettings,
  headerSettings,
  media,
  navLinks,
  redirects,
  siteHtmlSettings,
} from "@/db/schema";
import { pageHtmlOverrides } from "@/db/schema-cms";
import { storageService } from "@/lib/storage";
import {
  getFooterSettings,
  getHeaderSettings,
  getSettings,
  type MediaItem,
} from "@/lib/cms/queries";
import {
  buildPublishedContent,
  findPublishedTarget,
  type PublishedContent,
} from "@/lib/cms/published-content";
import {
  applyDropdownLabels,
  buildProductsDropdownNav,
  dedupeNavRoots,
  mergeProductsNavChildren,
} from "@/lib/cms/product-nav";
import { withBrandDefaults } from "@/lib/brand";
import { normalizePath, publicPath } from "@/lib/paths";
import { staticRedirectTarget } from "@/lib/redirects";

export type { PublishedContent };

export type NavItem = {
  id: string;
  label: string;
  customLabel?: boolean;
  href: string;
  openInNewTab: boolean;
  children: NavItem[];
};

export type SiteContext = {
  settings: Awaited<ReturnType<typeof getSettings>>;
  header: typeof headerSettings.$inferSelect;
  footer: typeof footerSettings.$inferSelect;
  logo: MediaItem | null;
  mobileLogo: MediaItem | null;
  footerLogo: MediaItem | null;
  headerNav: NavItem[];
  footerNav: NavItem[];
  html: {
    commonHeaderHtml: string;
    commonFooterHtml: string;
    overrides: {
      path: string;
      headerHtml: string;
      footerHtml: string;
      isActive: boolean;
    }[];
  };
};

async function optionalSchemaRows<T>(query: Promise<T[]>): Promise<T[]> {
  try {
    return await query;
  } catch (error) {
    if (classifyDatabaseError(error).reason === "schema") return [];
    throw error;
  }
}

function buildNavTree(
  rows: {
    id: string;
    label: string;
    href: string;
    parentId: string | null;
    openInNewTab: boolean;
  }[],
): NavItem[] {
  const nodes = new Map<string, NavItem>();
  for (const row of rows) {
    nodes.set(row.id, {
      id: row.id,
      label: row.label,
      href: row.href,
      openInNewTab: row.openInNewTab,
      children: [],
    });
  }
  const roots: NavItem[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id);
    if (!node) continue;
    if (row.parentId && nodes.has(row.parentId)) {
      nodes.get(row.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

async function loadAvailableMedia(ids: string[]) {
  const available = new Map<string, MediaItem>();
  if (!ids.length) return available;
  const rows = await getDb()
    .select({
      id: media.id,
      url: media.url,
      filename: media.filename,
      alt: media.alt,
      mimeType: media.mimeType,
      storageKey: media.storageKey,
      storageDriver: media.storageDriver,
      legacyUrl: media.legacyUrl,
    })
    .from(media)
    .where(inArray(media.id, ids));
  for (const row of rows) {
    // R2-backed rows are always selectable in CMS / site chrome when metadata exists.
    // Do not require a live object HEAD here — delivery uses url or /api/media/{id}.
    if (row.storageDriver === "r2") {
      available.set(row.id, {
        id: row.id,
        url: row.url,
        filename: row.filename,
        legacyUrl: row.legacyUrl,
        alt: row.alt,
        mimeType: row.mimeType,
      });
      continue;
    }
    const remote =
      /^https?:\/\//i.test(row.url) ||
      Boolean(row.legacyUrl && /^https?:\/\//i.test(row.legacyUrl));
    let local = false;
    try {
      local = await storageService.exists(row.storageKey, row.storageDriver);
    } catch {
      local = false;
    }
    const servedByApp = row.url.startsWith("/brand/") ||
      (row.storageKey.startsWith(`database/${row.id}/`) && row.url.replace(/\/$/, "") === `/api/media/${row.id}`);
    if (!local && !remote && !servedByApp) continue;
    available.set(row.id, {
      id: row.id,
      url: row.url,
      filename: row.filename,
      legacyUrl: row.legacyUrl,
      alt: row.alt,
      mimeType: row.mimeType,
    });
  }
  return available;
}

export const getSite = cache(async (): Promise<SiteContext> => {
  const [settings, header, footer] = await Promise.all([
    getSettings(),
    getHeaderSettings(),
    getFooterSettings(),
  ]);
  const db = getDb();
  const [htmlSettings, htmlOverrides] = await Promise.all([
    optionalSchemaRows(
      db
        .select()
        .from(siteHtmlSettings)
        .where(eq(siteHtmlSettings.id, "default"))
        .limit(1),
    ),
    optionalSchemaRows(
      db
        .select()
        .from(pageHtmlOverrides)
        .where(eq(pageHtmlOverrides.isActive, true)),
    ),
  ]);
  const navRows = await db
    .select()
    .from(navLinks)
    .where(eq(navLinks.isActive, true))
    .orderBy(asc(navLinks.sortOrder));
  const tree = await loadCatalogueTree(db);
  const catalogNav = applyDropdownLabels(tree.nav, navRows);
  const headerNavTree = dedupeNavRoots(
    buildNavTree(navRows.filter((row) => row.location === "header")),
  );
  const productsMenuNav = tree.hasCategories ? catalogNav : buildProductsDropdownNav(
    navRows,
    headerNavTree,
    catalogNav,
  );
  const mediaIds = [
    header.logoId,
    header.mobileLogoId,
    footer.logoId,
    settings.logoId,
  ].filter((id): id is string => Boolean(id));
  const uniqueMediaIds = [...new Set(mediaIds)];
  const mediaById = await loadAvailableMedia(uniqueMediaIds);
  const siteLogo = settings.logoId ? mediaById.get(settings.logoId) : undefined;
  const mergedHeaderNav = mergeProductsNavChildren(headerNavTree, productsMenuNav);
  const footerNav = dedupeNavRoots(
    buildNavTree(navRows.filter((row) => row.location === "footer")),
  );
  return {
    settings: withBrandDefaults(settings),
    header,
    footer,
    logo: header.logoId
      ? (mediaById.get(header.logoId) ?? null)
      : (siteLogo ?? null),
    mobileLogo: header.mobileLogoId
      ? (mediaById.get(header.mobileLogoId) ?? null)
      : null,
    footerLogo: footer.logoId ? (mediaById.get(footer.logoId) ?? null) : null,
    headerNav: withoutBlogNav(addVideosNav(mergedHeaderNav.length ? mergedHeaderNav : fallbackHeaderNav(catalogNav))),
    footerNav: footerNav.length ? footerNav : fallbackFooterNav(catalogNav),
    html: {
      commonHeaderHtml: htmlSettings[0]?.commonHeaderHtml ?? "",
      commonFooterHtml: htmlSettings[0]?.commonFooterHtml ?? "",
      overrides: htmlOverrides,
    },
  };
});

function addVideosNav(items: NavItem[]) {
  return items.map((item) => {
    const normalizedHref = item.href.replace(/\/+$/, "");
    const isGallery = item.label.trim().toLowerCase() === "gallery" || normalizedHref === "/gallery";
    if (!isGallery || item.children.some((child) => child.href.replace(/\/+$/, "") === "/video")) return item;
    return { ...item, children: [...item.children, navItem("gallery-videos", "Videos", "/video/")] };
  });
}

function withoutBlogNav(items: NavItem[]) {
  return items.filter((item) => {
    const normalizedHref = item.href.replace(/\/+$/, "");
    return item.label.trim().toLowerCase() !== "blogs" && normalizedHref !== "/blogs";
  });
}

function navItem(
  id: string,
  label: string,
  href: string,
  children: NavItem[] = [],
): NavItem {
  return { id, label, href, openInNewTab: false, children };
}

function fallbackHeaderNav(catalog: NavItem[]): NavItem[] {
  return [
    navItem("home", "Home", "/"),
    navItem("about", "About us", publicPath("about-us")),
    navItem("products", "Products", "/products/", catalog),
    navItem("blogs", "Blogs", publicPath("blogs")),
    navItem("gallery", "Gallery", publicPath("gallery")),
    navItem("certificates", "Certificates", publicPath("certificates")),
    navItem("catalogue", "Catalogue", publicPath("catalogue")),
    navItem("contact", "Contact", publicPath("contact")),
  ];
}

function fallbackFooterNav(catalog: NavItem[]): NavItem[] {
  return [
    navItem("footer-home", "Home", "/"),
    navItem("footer-about", "About Us", publicPath("about-us")),
    navItem("footer-products", "Products", "/products/"),
    navItem("footer-blogs", "Blogs", publicPath("blogs")),
    navItem("footer-contact", "Contact Us", publicPath("contact")),
    ...catalog
      .slice(0, 3)
      .map((item) => navItem(`footer-${item.id}`, item.label, item.href)),
  ];
}

export async function findActiveRedirect(requestPath: string) {
  const db = getDb();
  const normalized = publicPath(normalizePath(requestPath));
  const staticTarget = staticRedirectTarget(normalized);
  if (staticTarget) {
    return {
      fromPath: normalized,
      toPath: staticTarget,
      statusCode: 301,
      active: true,
    };
  }
  const [row] = await optionalSchemaRows(
    db
      .select()
      .from(redirects)
      .where(
        and(eq(redirects.fromPath, normalized), eq(redirects.active, true)),
      )
      .limit(1),
  );
  return row ?? null;
}

export async function resolvePublishedContent(
  pathSegments: string[],
): Promise<PublishedContent | null> {
  const path = normalizePath(pathSegments.join("/"));
  if (!path) return null;

  const db = getDb();
  const target = await findPublishedTarget(db, path);
  if (!target) return null;
  return buildPublishedContent(db, target);
}
