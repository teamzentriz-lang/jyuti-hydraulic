import { PhoneLinks, primaryPhoneHref, salesPhones } from "./phone-links";
import Link from "next/link";

import { NavList } from "@/components/site/nav-list";

import { NewsletterForm } from "@/components/site/newsletter-form";
import { SiteHeader } from "@/components/site/site-header";
import { WhatsAppFloat } from "@/components/site/whatsapp-float";
import { PageHtmlBlock } from "@/components/site/page-html-block";

import type { SiteContext } from "@/lib/cms/site";
import { brand } from "@/lib/brand";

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

  const configured = (fromFooter.length ? fromFooter : fallback).filter(
    item => !/^https?:\/\/(?:www\.)?facebook\.com\/?$/i.test(item.url.trim()),
  );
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

  const savedBlurb = footer.description?.trim() || settings.footerText?.trim();
  const footerBlurb = !savedBlurb || savedBlurb === "Established in 2014, Faridabad, India. Leading manufacturer of hydraulic equipment, jigs, and fixtures."
    ? brand.footerText : savedBlurb;
  const footerContact = footer.contactInformationJson ?? {};
  const footerAddress = footerContact.address?.trim() || settings.address;
  const footerEmail = footerContact.email?.trim() || settings.emailPrimary;
  const footerEmailSecondary =
    footerContact.emailSecondary?.trim() || settings.emailSecondary;
  const footerPhone = salesPhones(footerContact.phone, settings.phonePrimary, settings.phoneSecondary);
  // Keep the footer wordmark consistent with the verified header logo.
  // Some older footer settings point to a gear-only mark.
  const footerLogo = site.logo ?? site.footerLogo;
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
            <div className="mx-auto flex min-h-8 max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-0.5 lg:px-6">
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

              <div className="ml-auto flex items-center gap-5">
                <SocialIcons links={social} className="site-header__social" />
                <Link href={publicPath(quoteHref)} className="top-quote">
                  {quoteLabel}
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        <SiteHeader
          companyName={settings.companyName}

          logo={logo}

          mobileLogo={mobileLogo}

          nav={headerNav}

          phone={topPhone}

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
        <div className="site-container">
          <SocialIcons links={social} className="site-footer__social" />
        </div>
        <div className="site-container site-footer__bar">
          <p>{copyright} · <Link href="/privacy/">Privacy</Link></p>
        </div>
      </footer>
    </div>
  );
}
