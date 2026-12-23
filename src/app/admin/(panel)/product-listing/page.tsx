import { requireUser } from "@/lib/auth";
import { requirePermission } from "@/lib/authorization";
import { catalogueListing } from "@/lib/cms/queries";
import { listingOrder, listingSettings } from "@/lib/cms/product-listing";
import { PageHeader, Notice } from "@/components/admin/page-header";
import { ListingForm } from "./listing-form";

export default async function ProductListingEditor() {
  requirePermission(await requireUser(), "cms.catalogue.manage");
  const { groups, items, config } = await catalogueListing();
  const settings = listingSettings(config);
  const options = [...groups, ...items].map(item => ({
    value: item.id,
    label: `${"kind" in item && item.kind === "product" ? "Product" : "Category"} · ${item.title} /${item.path}/`,
  }));
  return (
    <>
      <PageHeader eyebrow="Catalogue" title="Product listing"
        description="Choose the cards and their order on the All Products tab. Search still covers the full published catalogue."
        action={<a href="/products/" target="_blank" rel="noopener noreferrer">View products page ↗</a>} />
      {config ? (
        <ListingForm options={options} settings={settings}
          initialIds={listingOrder(groups, items, settings.ids)} />
      ) : <Notice tone="error">Publish the Products category at /products/ to manage this listing.</Notice>}
    </>
  );
}
