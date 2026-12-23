// Web app manifest: lets people install Editside on their phone or desktop like an app.
export default function manifest() {
  return {
    name: "Editside · AI product ads",
    short_name: "Editside",
    description: "Free AI product photoshoots, UGC photos and video ads from one product photo.",
    start_url: "/studio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0b0a",
    theme_color: "#0b0b0a",
    categories: ["photo", "productivity", "business"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New photoshoot", url: "/studio", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Video ad", url: "/video", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
