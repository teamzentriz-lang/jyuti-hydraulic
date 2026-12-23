const indiaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "2-digit", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
});

export function sitemapXml(entries: { url: string; lastModified?: Date }[]) {
  const rows = entries.map(({ url, lastModified }) => {
    const loc = url.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
    // The comment is also readable in XML viewers without stylesheet support.
    const modified = lastModified
      ? `<lastmod>${lastModified.toISOString().replace(/\.\d{3}Z$/, "+00:00")}</lastmod><!-- ${indiaTime.format(lastModified).replace(/am|pm/i, s => s.toUpperCase())} IST -->`
      : "";
    return `  <url><loc>${loc}</loc>${modified}<priority>1.00</priority></url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</urlset>",
  ].join("\n");
}
