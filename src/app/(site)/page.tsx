import { listingMetadata } from "@/lib/cms/listing-seo";
import type { Metadata } from "next";
import { HomeView } from "@/components/site/home-view";
import { withBrandDefaults } from "@/lib/brand";
import { getSettings } from "@/lib/cms/queries";
import { sitePageMetadata } from "@/lib/site-metadata";

export async function generateMetadata(): Promise<Metadata> {
  const defaults = await defaultMetadata();
  const metadata = await listingMetadata("/", defaults);
  const title = typeof metadata.title === "string" ? metadata.title : metadata.title && "absolute" in metadata.title ? metadata.title.absolute : "";
  if (!title || /^jyoti\s*hydraulics?$/i.test(title.trim())) metadata.title = defaults.title;
  return metadata;
}

async function defaultMetadata(): Promise<Metadata> {
  const settings = withBrandDefaults(await getSettings());
  const companyName = settings.companyName;
  const title =
    (settings.siteName && settings.siteName.trim().toLowerCase() !== companyName.trim().toLowerCase() && settings.siteName.trim()) ||
    "Jyoti Hydraulic | Hydraulic Machines & Power Pack Manufacturer in India";
  const description =
    settings.shortDescription?.trim() ||
    "Jyoti Hydraulic is a leading hydraulic machine manufacturer in Faridabad, India, offering hydraulic cylinders, power packs, screw jacks and industrial hydraulic solutions.";
  return sitePageMetadata({
    companyName,
    path: "/",
    title,
    description,
    canonicalUrl: "https://jyotihydraulic.com/",
    keywords: [
      companyName,
      "hydraulic machines",
      "hydraulic power pack manufacturer",
      "hydraulic cylinder manufacturer India",
    ],
  });
}

export default async function HomePage() {
  const settings = withBrandDefaults(await getSettings());
  const telephone = settings.phonePrimary.split(/[,;/|]/)[0].replace(/[^+0-9]/g, "");
  const organization = {
    "@context": "https://schema.org", "@type": "Organization",
    name: settings.companyName, address: settings.address,
    telephone, email: settings.emailPrimary,
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }} /><HomeView /></>;
}
