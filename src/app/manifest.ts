import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jyoti Hydraulic",
    short_name: "Jyoti Hydraulic",
    description: "Jyoti Hydraulic website and CMS.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#062d4f",
    icons: [
      {
        src: "/brand/gears-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/favicon.png?v=gears",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
