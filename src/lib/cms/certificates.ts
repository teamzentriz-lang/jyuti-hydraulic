// Descriptions transcribed from the published scans. Keep CMS replacements editable.
const scannedDocuments: Record<string, [string, string, string?, number?]> = {
  "JYOTI_HYDRAULIC_GST_CERTIFICATE_Page1.jpg": ["GST registration certificate", "Government of India, Form GST REG-06.", "gst", 1],
  "Jyoti_Hydraulic_GST_Page_2-scaled.jpg": ["GST registration annexure A", "Additional places of business annexure to Form GST REG-06.", "gst", 2],
  "MSME-CERTIFICATE_page-0001.jpg": ["Udyog Aadhaar registration", "Ministry of Micro, Small and Medium Enterprises."],
  "Udyam-resistrati_page-0001.jpg": ["Udyam registration certificate", "Ministry of Micro, Small and Medium Enterprises.", "udyam", 1],
  "Udyam-reGISTRATION_page-0001.jpg": ["Udyam enterprise classification record", "Ministry of Micro, Small and Medium Enterprises.", "udyam", 2],
  "JYOTI-HYDRAULIC-ISO-Certificate-1-scaled.jpg": ["ISO 9001:2015 quality management certificate", "Issued by TSN Certification Private Limited."],
};

export type CertificatePage = {
  id: string;
  title: string;
  caption: string | null;
  src: string;
};

type Scan = CertificatePage & { filename: string; certificateNumber: string };

// Input is in CMS display order. Only known imports need a separate page order.
export function groupCertificates(items: Scan[]): CertificatePage[][] {
  const groups = new Map<string, { page: CertificatePage; order: number }[]>();
  for (const item of items) {
    if (/(?:&#8211;|&ndash;|–|—)\s*Jyoti Hydraulic/i.test(item.title)) continue;
    const scan = scannedDocuments[item.filename];
    const number = item.certificateNumber.trim().toLowerCase();
    const key = number ? "cms:" + number : scan?.[2] ? "import:" + scan[2] : "single:" + item.id;
    const group = groups.get(key) ?? [];
    const generic = /^(?:certificates?|quality certificate|jyoti hydraulic- iso certificate)?$/i.test(item.title.trim());
    group.push({
      order: number ? 0 : scan?.[3] ?? 0,
      page: {
        id: item.id,
        title: generic ? scan?.[0] || "Certificate" : item.title,
        caption: item.caption && item.caption !== item.title ? item.caption : scan?.[1] ?? null,
        src: item.src,
      },
    });
    groups.set(key, group);
  }
  return Array.from(groups.values(), group =>
    group.sort((a, b) => a.order - b.order).map(entry => entry.page),
  );
}
