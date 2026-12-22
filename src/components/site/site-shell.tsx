import { PhoneLinks, primaryPhoneHref, salesPhones } from "./phone-links";
import Link from "next/link";

import { NavList } from "@/components/site/nav-list";

import { NewsletterForm } from "@/components/site/newsletter-form";
import { SiteHeader } from "@/components/site/site-header";
import { WhatsAppFloat } from "@/components/site/whatsapp-float";
import { PageHtmlBlock } from "@/components/site/page-html-block";

import type { SiteContext } from "@/lib/cms/site";

import { legacyProductPaths } from "@/lib/footer-product-paths";
import { footerProductLinks } from "@/lib/site-skeleton";
import { publicPath } from "@/lib/paths";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { getSiteLabels } from "@/lib/cms/queries";
import { SocialIcons, type SocialLink } from "./social-icons";

function socialLinks(site: SiteContext) {
  const fromFooter = site.footer.socialLinksJson.filter((item) =>
    item.url?.trim(),
  );

  const fallback: { network: string; url: string }[] = [];

  if (site.settings.youtubeUrl)
    fallback.push({ network: "YouTube", url: site.settings.youtubeUrl });

  if (site.settings.facebookUrl)
    fallback.push({ network: "Facebook", url: site.settings.facebookUrl });

  if (site.settings.instagramUrl)
    fallback.push({ network: "Instagram", url: site.settings.instagramUrl });

  if (site.settings.linkedinUrl)
    fallback.push({ network: "LinkedIn", url: site.settings.linkedinUrl });

  const configured = fromFooter.length ? fromFooter : fallback;
  const required: { network: string; url: string }[] = [
    { network: "YouTube", url: "https://www.youtube.com/@jyotihydraulic" },
    { network: "Facebook", url: "https://www.facebook.com/p/Jyoti-Hydraulic-100092628810438/" },
    { network: "Instagram", url: "https://www.instagram.com/jyotihydraulic/" },
    { network: "LinkedIn", url: "https://www.linkedin.com/in/jyotihydraulic/" },
  ];
  return [
    ...configured,
    ...required.filter((item) =>
      !configured.some((existing) => existing.network.toLowerCase().includes(item.network.toLowerCase())),
    ),
  ];
}

function SocialMark({ network }: { network: string }) {
  const name = network.toLowerCase();
  if (name.includes("youtube")) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
      >
        <path d="M23 12.2s0-3.2-.4-4.6c-.2-.9-.9-1.6-1.8-1.8C19.2 5.4 12 5.4 12 5.4s-7.2 0-8.8.4c-.9.2-1.6.9-1.8 1.8C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.2.9.9 1.6 1.8 1.8 1.6.4 8.8.4 8.8.4s7.2 0 8.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.4.4-4.6.4-4.6ZM9.8 15.5v-6.6l6.2 3.3-6.2 3.3Z" />
      </svg>
    );
  }
  if (name.includes("facebook")) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
      >
        <path d="M14.5 8.5V6.8c0-.7.5-1 1.2-1H17V3h-2.1C12.2 3 11 4.4 11 6.6v1.9H9v2.8h2V21h3.5v-9.7h2.3l.4-2.8h-2.7Z" />
      </svg>
    );
  }
  if (name.includes("instagram")) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="4"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="2" />
        <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
      </svg>
    );
  }
  if (name.includes("linkedin")) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
      >
        <path d="M6.5 9H4V20h2.5V9ZM5.2 4C4.3 4 3.6 4.7 3.6 5.6S4.3 7.2 5.2 7.2 6.8 6.5 6.8 5.6 6.1 4 5.2 4ZM20 20h-2.5v-5.6c0-1.6-.6-2.6-2-2.6-1 0-1.6.7-1.9 1.4-.1.2-.1.6-.1.9V20H11V9h2.4v1.5c.4-.7 1.3-1.8 3.2-1.8 2.3 0 4 1.5 4 4.8V20Z" />
      </svg>
    );
  }
  return <span>{network.slice(0, 1)}</span>;
}

export async function SiteShell({
  site,
  children,
}: {
  site: SiteContext;
  children: React.ReactNode;
}) {
  const labels = await getSiteLabels();
  const { settings, header, footer, logo, mobileLogo, headerNav, footerNav } =
    site;

  const isProductLink = (item: (typeof footerNav)[number]) =>
    item.label.trim().toLowerCase() !== "products" &&
    footerProductLinks.some((product) =>
      publicPath(item.href) === product.href ||
      item.label.trim().toLowerCase() === product.label.toLowerCase()
    );
  const quickLinks = footerNav.filter((item) => !isProductLink(item)).map((item) => ({
    ...item,
    children: item.children.filter((child) => !isProductLink(child)),
  }));
  const configuredLinks = footerNav.flatMap((item) => [item, ...item.children]).filter(isProductLink);
  const topEmail = header.email?.trim() || settings.emailPrimary;

  const configuredPhone = header.phone?.trim() || settings.phonePrimary;
  const topPhone = salesPhones(settings.phonePrimary, configuredPhone, settings.phoneSecondary);

  const quoteLabel = header.ctaText?.trim() || settings.quoteCtaLabel;

  const quoteHref = header.ctaUrl?.trim() || settings.quoteCtaHref;

  const footerBlurb = footer.description?.trim() || settings.footerText;
  const footerContact = footer.contactInformationJson ?? {};
  const footerAddress = footerContact.address?.trim() || settings.address;
  const footerEmail = footerContact.email?.trim() || settings.emailPrimary;
  const footerEmailSecondary =
    footerContact.emailSecondary?.trim() || settings.emailSecondary;
  const footerPhone = salesPhones(footerContact.phone, settings.phonePrimary, settings.phoneSecondary);
  const footerLogo = site.footerLogo ?? site.logo;
  const footerLogoUrl = footerLogo
    ? mediaDeliveryUrl(footerLogo)
    : "/brand/logo.jpg";
  const footerLogoAlt = footerLogo?.alt || settings.companyName;

  const storedCopyright =
    footer.copyrightText?.trim() || settings.copyrightText?.trim() || "";
  const copyright =
    storedCopyright && !/by\s*$/i.test(storedCopyright)
      ? storedCopyright.replace(/\b(?:19|20)\d{2}\b(?=[^0-9]*$)/, String(new Date().getFullYear()))
      : `© Copyright ${new Date().getFullYear()} by ${settings.companyName.toLowerCase()}`;

  const social: SocialLink[] = socialLinks(site).flatMap(item => {
    try {
      const url = new URL(item.url);
      if (url.protocol !== "https:" && url.protocol !== "http:") return [];
      if (/^(www\.)?youtube\.com$/i.test(url.hostname)) {
        return [{ ...item, url: "https://www.youtube.com/@jyotihydraulic" }];
      }
      return [item];
    } catch { return []; }
  });
  const announcement = header.topBarText?.trim() ?? "";
  const repeatsContact =
    (topEmail && announcement.includes(topEmail)) ||
    topPhone.split(",").some(number => number.trim() && announcement.replace(/\s/g, "").includes(number.replace(/\s/g, "")));

  return (
    <div className="public-site min-h-screen bg-white text-ink">
      <div className={header.stickyHeader ? "site-header-stack" : undefined}>
        {header.topBarEnabled !== false ? (
          <div className="hidden border-b border-line bg-navy text-xs text-white/90 lg:block">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-2 lg:px-6">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {!repeatsContact && announcement ? (
                  <span>{announcement}</span>
                ) : null}

                {topEmail ? (
                  <a
                    href={`mailto:${topEmail}`}
                    className="email-link"
                  >
                    {topEmail}
                  </a>
                ) : null}

                {topEmail && topPhone ? (
                  <span className="text-white/35" aria-hidden>
                    |
                  </span>
                ) : null}

                {topPhone ? (
                  <span><PhoneLinks value={topPhone} /></span>
                ) : null}
              </p>

              <Link href={publicPath(quoteHref)} className="top-quote">
                {quoteLabel}
              </Link>
            </div>
          </div>
        ) : null}

        <SiteHeader
          companyName={settings.companyName}

          logo={logo}

          mobileLogo={mobileLogo}

          nav={headerNav}

          phone={topPhone}

          social={social}

          quoteLabel={quoteLabel}

          quoteHref={quoteHref}

          sticky={false}
        />
      </div>

      {children}

      {settings.whatsapp || topPhone ? (
        <WhatsAppFloat
          href={`https://wa.me/${(settings.whatsapp || "919541424317").replace(/\D/g, "")}`}
          callHref={primaryPhoneHref(topPhone)}
        />
      ) : null}

      <footer className="site-footer">
        <PageHtmlBlock
          position="footer"
          commonHtml={site.html.commonFooterHtml}
          overrides={site.html.overrides}
        />
        <div className="site-container site-footer__main">
          <div className="site-footer__brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={footerLogoUrl}
              alt={footerLogoAlt}
              className="site-footer__logo"
            />
            <p>{footerBlurb}</p>
          </div>

          <div>
            <h2>{labels.footerLinksTitle}</h2>
            {quickLinks.length ? (
              <nav aria-label="Footer">
                <NavList
                  items={quickLinks}
                  variant="footer"
                  className="site-footer__links"
                />
              </nav>
            ) : null}
          </div>

          <nav aria-label="Footer products">
            <h2>Products</h2>
            <ul className="site-footer__links">
              {footerProductLinks.map((product) => {
                const configured = configuredLinks.find((item) =>
                  item.label.trim().toLowerCase() === product.label.toLowerCase()
                );
                const href = configured?.href || product.href;
                return (
                  <li key={product.href}>
                    <Link href={legacyProductPaths[href] ?? href} prefetch={false} className="text-white/90 hover:underline">
                      {product.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div>
            <h2>{labels.footerContactTitle}</h2>
            <ul className="site-footer__contact">
              {footerAddress ? (
                <li>
                  <span aria-hidden>⌂</span>
                  <p>{footerAddress}</p>
                </li>
              ) : null}
              {footerEmailSecondary || footerEmail ? (
                <li>
                  <span aria-hidden>✉</span>
                  <p>
                    {footerEmailSecondary ? (
                      <a href={`mailto:${footerEmailSecondary}`}>
                        {footerEmailSecondary}
                      </a>
                    ) : null}
                    {footerEmailSecondary && footerEmail && <br />}
                    {footerEmail && footerEmail !== footerEmailSecondary ? (
                      <a href={`mailto:${footerEmail}`}>{footerEmail}</a>
                    ) : null}
                  </p>
                </li>
              ) : null}
              {footerPhone ? (
                <li>
                  <span aria-hidden>☎</span>
                  <p>
                    <PhoneLinks value={footerPhone} />
                  </p>
                </li>
              ) : null}
            </ul>
          </div>

          {footer.newsletterEnabled ? (
            <div className="site-footer__news">
              <h2>
                {/[aeiou]/i.test(
                  (footer.newsletterTitle ?? "").replace(/[^a-z]/gi, ""),
                )
                  ? footer.newsletterTitle
                  : labels.footerNewsletterTitle}
              </h2>
              {footer.newsletterDescription ? (
                <p>{footer.newsletterDescription}</p>
              ) : null}
              <NewsletterForm />
            </div>
          ) : null}
        </div>
        <div className="site-container site-footer__bar">
          <p>{copyright} · <Link href="/privacy/">Privacy</Link></p>
          {social.length ? (
            <div className="site-footer__social">
              {social.map((item) => (
                <a
                  key={`${item.network}-${item.url}`}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.network}
                >
                  <SocialMark network={item.network} />
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
