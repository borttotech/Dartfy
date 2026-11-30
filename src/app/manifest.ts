import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dartfy — Meet, Pix & Cortesia",
    short_name: "Dartfy",
    description:
      "Organize o Meet, chame a galera pelo WhatsApp, feche a lista, pague no Pix e todo mundo ganha cortesia no bar!",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#070611",
    theme_color: "#070611",
    lang: "pt-BR",
    categories: ["social", "lifestyle", "entertainment"],
    icons: [
      {
        src: "/brand/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
