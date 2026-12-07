import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import rehypeAboutSections from "./src/lib/rehype-about-sections.js";

export default defineConfig({
  site: "https://hamonudvari.github.io",
  base: "/io-map",
  integrations: [preact()],
  devToolbar: { enabled: false },
  // The About text is Markdown (src/content/about/). The plugin gives it the
  // section markup of the page. smartypants is off: the text of the partners
  // has its own quotation marks and dashes, and they stay as written.
  markdown: {
    smartypants: false,
    rehypePlugins: [rehypeAboutSections],
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      // notebook-kit's CDN-style imports (npm:d3) resolve from node_modules here,
      // so the docs/lib map modules are shared with the notebooks unchanged.
      alias: [{ find: /^npm:(.*)$/, replacement: "$1" }],
    },
  },
});
