import type { MetadataRoute } from "next";

/** Makes the workspace installable as an app on computers and phones. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KN Agency Workspace",
    short_name: "KN Agency",
    description: "Projects, clients and delivery for KN Agency.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F2F3F1",
    theme_color: "#17603F",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Projects", url: "/projects", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Notifications", url: "/notifications", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
