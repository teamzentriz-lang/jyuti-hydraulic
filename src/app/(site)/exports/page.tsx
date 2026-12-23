import { listingMetadata } from "@/lib/cms/listing-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { getDb } from "@/db";
import { exportPages } from "@/db/schema";
import { getSettings } from "@/lib/cms/queries";
import { publicPath } from "@/lib/paths";
import { sitePageMetadata } from "@/lib/site-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return listingMetadata("/exports/", await defaultMetadata());
}

async function defaultMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return sitePageMetadata({
    companyName: settings.companyName,
    path: "exports",
    title: "Export Markets",
    description:
      "Explore Jyoti Hydraulic export pages for international markets — hydraulic systems, jacks, cylinders and power packs.",
    keywords: ["hydraulic exports", "Jyoti Hydraulic international"],
  });
}

export default async function ExportsHubPage() {
  const db = getDb();
  const rows = await db
    .select({
      id: exportPages.id,
      title: exportPages.title,
      path: exportPages.path,
      country: exportPages.country,
      productLine: exportPages.productLine,
    })
    .from(exportPages)
    .where(eq(exportPages.status, "published"))
    .orderBy(asc(exportPages.country), asc(exportPages.title));

  return (
    <main className="catalogue-browser-root location-hub-page">
      <section className="site-page-banner catalogue-page-banner" aria-label="Page Header">
        <div className="site-container page-banner-inner">
          <div className="catalogue-banner-crumbs">
            <Breadcrumbs
              items={[
                { href: "/", label: "Home" },
                { label: "Exports" },
              ]}
            />
          </div>
          <h1 className="catalogue-banner-title">Export Markets</h1>

        </div>
      </section>

      <div className="site-container catalogue-page__inner location-hub">
        <div className="location-hub__heading">
          <h2>Choose a country and product</h2>
        </div>

        {rows.length ? (
          <ul className="location-hub__list location-hub__list--exports">
            {rows.map((item) => (
              <li key={item.id}>
                <Link href={publicPath(item.path)}>
                  <span>{item.country || item.title}</span>
                  {item.productLine ? <small>{item.productLine}</small> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cms-empty-state">
            <span>Exports</span>
            <h2>Export pages are being prepared</h2>
            <p>Contact us for availability in your country.</p>
          </div>
        )}
      </div>
    </main>
  );
}
