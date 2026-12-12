# Jyoti Hydraulic website audit follow-up

The public crawl describes the deployed site before these local changes. The application checks used this checkout and its configured development CMS. The original 1,276-entry list was unavailable. The two inventories have different populations.

## Findings and disposition

| Finding in the supplied report | Result |
| --- | --- |
| Three broken footer product paths | The deployed footer already points to working destinations. The three old paths returned permanent HTTP 308 redirects. The local configuration now returns the requested HTTP 301. Baling Machine already resolves. |
| XML sitemap and robots | Production serves XML and advertises it in robots.txt. The deduplicated crawl contains 1,418 sitemap URLs. Search Console processing requires property access. |
| Combined telephone URI and conflicting availability | The desktop header, mobile drawer, top bar and contact/footer links now generate individual dial links. The header names the sales team. Contact retains configured business hours. The homepage Organization data carries one primary number. External business listings and staffed hours require owner confirmation. |
| City and export pages | The templates distinguish Faridabad manufacturing from the enquiry destination. Known imported local-factory wording and broad delivery promises have been corrected in the rendering path. The sampled live Australia and Thailand article bodies listed cities in their respective countries. Other service areas, shipments, local operations and lead quality still need owner evidence. No bulk consolidation was performed. |
| Screw-jack articles | The accompanying editorial map assigns a candidate primary URL to each of four intents and lists related pages, including both beginner guides. Selection is provisional pending query, lead and backlink data. |
| Duplicate inventory entries and spaces | The replacement CSV has one row per sitemap URL. Known encoded-space city routes redirect to a hyphenated route after checking that destination is published. Ambala Cantt and Budge Budge were tested locally. The original 29 repeated entries and seven malformed strings could not be reconstructed. |
| 3 HP power-pack price and operating points | The product heading and search metadata now describe the product and quote process. The form invites buyers to specify pressure, flow and duty cycle. Model-specific operating combinations and prices require engineering and sales approval. |
| Homepage heading and banner | A visible product-led H1 and quote link sit inside the hero. Brand-only page titles have a descriptive fallback. Banner alt text avoids filenames. |
| Carousel controls | The navigation sits outside the artwork. Visitors can pause, select individual slides and operate the controls with the keyboard. Autoplay respects reduced motion. The first image has high fetch priority. |
| Catalogue navigation | Relevant variants are grouped with available product families. Desktop family disclosures work from the keyboard and mobile retains expandable groups. |
| Quote form | Application, configuration or quantity is optional. The server includes it in both the inquiry and email, and preserves the selected product ID. Mocked action tests covered accepted and rejected submissions, saved payload and email routing. Actual third-party delivery and CRM handling remain unverified. |
| Official social profiles | The publisher of the site's own YouTube video identifies the channel as @JyotiHydraulic. The footer uses that channel in place of the generic YouTube homepage. A platform homepage is excluded when a verified profile is unavailable. Facebook still needs an approved profile URL. |
| Certificates and testimonials | Six existing scans were inspected and identified, including ISO 9001:2015 issued by TSN Certification Private Limited, Government of India GST documents and Ministry of MSME registrations. Generic seeded customer quotes were removed from the public defaults. No approved attributable case studies or measured customer outcomes were supplied. |
| Article and logo accessibility | Linked article images have accessible article names. Logo carousel clones are hidden from assistive technology and generic logo text is suppressed. |
| Copyright and footer emails | The displayed copyright year updates automatically. Separate email links have a visible line break. |
| Quote and newsletter privacy | Both forms describe use of the submitted details and link to a local privacy page. A footer link and sitemap entry provide additional access. This notice describes the website forms. Company-wide retention and policy terms require the owner. |
| Product-specific evidence | Product pages expose available CMS-associated documents and brochures from their summary actions. The existing catalogue PDF returned HTTP 200, application/pdf and a valid PDF signature. Approved inspection evidence, model sheets and case studies must be supplied before they can be attached. |

## Public crawl and additional checks

All 1,418 listed URLs returned HTTP 200 with one H1, a matching canonical after trailing-slash normalization, and no redirects. No two extracted main-text strings had identical SHA-256 hashes. This test does not measure near-duplicate text or search intent. The crawl found two repeated title groups, eight repeated description groups and one missing description. The guarded CMS repair script addresses observed stale metadata by path and old value. It has not been executed. The application now supplies a description for products missing both SEO copy and summary.

One additional linked product route outside the sitemap returned HTTP 200 with its product heading. Its indexing settings should be reviewed in the CMS before adding it. Of the sitemap responses, 1,291 contained no JSON-LD script. Schema applicability depends on page type. The local homepage now emits Organization data. An unknown public route returned a soft 404. The local application now returns HTTP 404 with the branded missing-page view.

| Production homepage Lighthouse sample | Mobile | Desktop |
| --- | ---: | ---: |
| Performance | 78 | 78 |
| Accessibility | 90 | 90 |
| SEO | 92 | 92 |
| Largest contentful paint | 4.7 s | 1.6 s |
| Total blocking time | 240 ms | 320 ms |
| Cumulative layout shift | 0 | 0 |

These are single pre-change Chromium lab runs. The public PageSpeed endpoint returned HTTP 429 for the field-data request. Search Console indexing, manual actions, sitewide field performance and analytics collection could not be established. The sampled homepage HTML contained no standard Google Analytics or Tag Manager loader. The sampled HTTPS response did not expose HSTS, CSP, X-Content-Type-Options, X-Frame-Options or Referrer-Policy headers. Hostinger configuration and account-side monitoring were unavailable.

## Verification

Local browser checks covered the rendered homepage, mobile sales links, keyboard carousel controls, reduced motion, desktop family disclosure and mobile navigation at a 390-pixel viewport. These are Chromium checks. Native iOS and Android dialer behavior was not exercised. The local CMS returned the corrected product title, six certificate names and destination-specific export wording. The production build used the development database. Production deployment, business listings, live messaging and Search Console were outside the local change set.

The production build and all 120 automated tests passed. Changed TypeScript files had zero lint errors and one image-element warning. Repository-wide lint still reports existing errors outside the edited TypeScript files. A read-only check of the 31 guarded SQL statements found 26 matching rows in the development CMS. Applying corrections to a production database is pending.
