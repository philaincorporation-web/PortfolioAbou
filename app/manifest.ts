import type { MetadataRoute } from "next";
import { profile } from "@/data/portfolio";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${profile.name} — Portfolio`,
    short_name: profile.firstName,
    description: profile.about,
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#D5D6D3",
    theme_color: "#D5D6D3",
    categories: ["portfolio", "design"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Galerie", short_name: "Galerie", url: "/galerie", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
