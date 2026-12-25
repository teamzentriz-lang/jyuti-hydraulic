// Imported Elementor bodies contain the original photo followed by links to
// other machines. Only the first photo belongs to the page itself.
export function pagePhotoId(html: string) {
  return html.match(/<img\b[^>]*?\ssrc=["']\/api\/media\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})\/?["']/i)?.[1] ?? null;
}

// Promote only a standalone lead photo. Leave linked machines and captions intact.
export function categoryLeadPhoto(html: string) {
  const first = /<img\b[^>]*>/i.exec(html);
  if (!first || !/(?:^|<\/p>)\s*$/i.test(html.slice(0, first.index))) return null;
  const id = pagePhotoId(first[0]);
  if (!id) return null;
  return { src: `/api/media/${id}`, body: html.replace(first[0], "").trim() };
}

export function cleanPageMedia(html: string) {
  return html
    .replace(/<(iframe|video)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<(h[1-6]|p|a|span)\b[^>]*>\s*(?:<[^>]+>\s*)*(?:add\s+your\s+heading\s+(?:text|tags?)\s+here|inquiry now)\s*(?:<\/[^>]+>\s*)*?<\/\1>/gi, "")
    .replace(/(^|>)\s*(?:add\s+your\s+heading\s+(?:text|tags?)\s+here|inquiry now)\s*(?=<|$)/gi, "$1")
    .trim();
}

// The importer could not map these resized WP URLs to their original files.
export const originalFiles: Record<string, string> = {
  "products/hydraulic-cylinders/industrial-hydraulic-cylinders": "Industrial-Hydraulic-Cylinder-scaled.jpg",
  "products/hydraulic-power-pack/mini-truck-tipper-hydraulic-system": "Mini-Truck-Tipper-Hydraulic-System-Jyoti-Hydraulic.png",
  "products/hydraulic-power-pack/bolero-and-pickup-hydraulic-tipper-jack": "Bolero-and-Pickup-Hydraulic-Tipper-Jack.png",
  "products/hydraulic-power-pack/hydraulic-tail-gate-lifter": "Hydraulic-tail-gate-lifter.png",
  "products/rotary-union/hydrogen-gas-rotary-union-manufacturer": "Hydrogen-gas-rotary-union-1.jpeg",
  "products/self-loaded-electric-mini-dumper": "Self-loaded-electric-mini-dumper.png",
  "products/hydraulic-power-pack/push-pointer-power-pack-manufacturers": "Jyoti_Hydraulic_Branded.png",
};
