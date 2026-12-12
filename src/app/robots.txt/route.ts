import { indexingHost } from "@/lib/indexing";
import { siteOrigin } from "@/lib/paths";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const host = request.headers.get("host")?.split(":")[0].toLowerCase() ?? new URL(request.url).hostname;
  const publicHost = host === indexingHost();
  const rules = publicHost ? "Allow: /\nDisallow: /admin/\nDisallow: /api/admin/" : "Disallow: /";
  const sitemap = publicHost ? `Sitemap: ${siteOrigin()}/sitemap.xml\n` : "";
  return new Response(`User-agent: *\n${rules}\n${sitemap}`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
