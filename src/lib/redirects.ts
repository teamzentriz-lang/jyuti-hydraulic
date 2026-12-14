const permanentRedirects: Record<string, string> = {
  "/products/worm-gear-screw-jack-manufacturers/": "/products/worm-gear-screw-jack/",
};

export function staticRedirectTarget(pathname: string) {
  const normalized = `/${pathname.replace(/^\/+|\/+$/g, "")}/`;
  return permanentRedirects[normalized] ?? null;
}
