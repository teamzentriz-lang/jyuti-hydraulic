import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { listingPageSeo } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { requirePermission } from "@/lib/authorization";
import { listingPaths, listingSeoRecord } from "@/lib/cms/listing-seo";
import { mediaItems } from "@/lib/cms/queries";
import { MediaPicker } from "@/components/admin/media-picker";
import { Notice, PageHeader } from "@/components/admin/page-header";
import { inputClass, labelClass, primaryButtonClass } from "@/components/admin/styles";

const fields = [
  ["seoTitle", "Meta title", 300], ["seoDescription", "Meta description", 500],
  ["focusKeyword", "Focus keyword", 200], ["canonicalUrl", "Canonical URL", 500],
  ["ogTitle", "Open Graph title", 300], ["ogDescription", "Open Graph description", 500],
] as const;

async function save(data: FormData) {
  "use server";
  requirePermission(await requireUser(), "cms.settings.manage");
  const path = z.enum(listingPaths).parse(data.get("path"));
  const text = Object.fromEntries(fields.map(([key, , max]) => [key, z.string().trim().max(max).parse(data.get(key)) || null]));
  const robot = (name: string) => {
    const value = z.enum(["default", "yes", "no"]).parse(data.get(name));
    return value === "default" ? null : value === "yes";
  };
  const values = { ...text, robotsIndex: robot("robotsIndex"), robotsFollow: robot("robotsFollow"),
    ogImageId: data.get("ogImageId") ? z.uuid().parse(data.get("ogImageId")) : null };
  await getDb().insert(listingPageSeo).values({ path, ...values })
    .onConflictDoUpdate({ target: listingPageSeo.path, set: values });
  revalidatePath(path);
  revalidatePath("/admin/page-seo");
  redirect(`/admin/page-seo/?path=${encodeURIComponent(path)}&saved=1`);
}

export default async function PageSeo({ searchParams }: { searchParams: Promise<{ path?: string; saved?: string }> }) {
  requirePermission(await requireUser(), "cms.settings.manage");
  const params = await searchParams;
  const parsed = z.enum(listingPaths).safeParse(params.path ?? "/");
  if (!parsed.success) notFound();
  const path = parsed.data;
  const row = await listingSeoRecord(path);
  const selected = row?.ogImageId ? [row.ogImageId] : [];
  return <>
    <PageHeader eyebrow="Site" title="Page SEO" description="Choose a homepage or listing page. Empty fields use that page’s existing metadata." />
    <nav aria-label="Page to edit" className="my-4 flex flex-wrap gap-3">
      {listingPaths.map(item => <Link key={item} href={`/admin/page-seo/?path=${encodeURIComponent(item)}`} aria-current={item === path ? "page" : undefined} className={item === path ? "font-bold underline" : "text-navy"}>{item === "/" ? "Home" : item}</Link>)}
    </nav>
    {params.saved && <Notice tone="ok">SEO settings saved.</Notice>}
    <form key={path} action={save} className="grid gap-4 rounded-lg border border-line bg-white p-4 md:grid-cols-2">
      <input type="hidden" name="path" value={path} />
      <h2 className="font-semibold md:col-span-2">SEO for {path}</h2>
      {fields.map(([name, label, max]) => <label key={name}>
        <span className={labelClass}>{label}</span>
        {name.endsWith("Description")
          ? <textarea className={inputClass} name={name} maxLength={max} defaultValue={row?.[name] ?? ""} />
          : <input className={inputClass} name={name} maxLength={max} defaultValue={row?.[name] ?? ""} />}
      </label>)}
      {(["robotsIndex", "robotsFollow"] as const).map(name => <label key={name}>
        <span className={labelClass}>{name === "robotsIndex" ? "Allow indexing" : "Allow following links"}</span>
        <select className={inputClass} name={name} defaultValue={row?.[name] == null ? "default" : row[name] ? "yes" : "no"}>
          <option value="default">Use page default</option><option value="yes">Yes</option><option value="no">No</option>
        </select>
      </label>)}
      <div><span className={labelClass}>Open Graph image</span><MediaPicker name="ogImageId" initialIds={selected} known={await mediaItems(selected)} /></div>
      <div className="md:col-span-2"><button className={primaryButtonClass}>Save SEO settings</button></div>
    </form>
  </>;
}
