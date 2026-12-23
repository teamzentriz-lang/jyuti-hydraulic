<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9" exclude-result-prefixes="s">
  <xsl:output method="html" encoding="UTF-8"/>
  <xsl:template match="/">
    <html lang="en">
      <head>
        <title>Jyoti Hydraulic | XML Sitemap</title>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <style>
          body { margin:0; font:16px/1.5 system-ui,sans-serif; color:#062747 }
          h1 { margin:0; padding:20px 4%; background:#062747; color:white; border-bottom:4px solid #ff7000; font-size:22px }
          table { width:94%; margin:auto; border-collapse:collapse }
          th,td { padding:12px 1%; text-align:left; border-bottom:1px solid #dae4ef }
          th { position:sticky; top:0; background:#edf3fa }
          a { color:#155898; overflow-wrap:anywhere }
          td:nth-child(2) { width:17em; font-variant-numeric:tabular-nums }
          @media(max-width:640px) { table { font-size:13px } td:nth-child(2) { width:9em } }
        </style>
      </head>
      <body>
        <h1>Jyoti Hydraulic · XML Sitemap</h1>
        <table>
          <thead><tr><th>Page URL</th><th>Last modified</th><th>Priority</th></tr></thead>
          <tbody>
            <xsl:for-each select="s:urlset/s:url">
              <tr>
                <td><a href="{s:loc}"><xsl:value-of select="s:loc"/></a></td>
                <td><xsl:value-of select="comment()[1]"/></td>
                <td><xsl:value-of select="s:priority"/></td>
              </tr>
            </xsl:for-each>
          </tbody>
        </table>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
