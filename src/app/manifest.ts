import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FluffNii Studio — Custom Fursuit Maker",
    short_name: "FluffNii",
    description:
      "Custom fursuit workshop in Vietnam. Hand-patterned heads, partials, fullsuits, and 3D-printed fursuit accessories.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f2e9",
    theme_color: "#261f18",
    icons: [
      {
        src: "/images/favicon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
