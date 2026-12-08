import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import rehypeAboutSections from "./src/lib/rehype-about-sections.js";

export default defineConfig({
  site: "https://hamonudvari.github.io",
  base: "/io-map",
  integrations: [preact()],
  devToolbar: { enabled: false },
  // The white space of a page follows the rules of HTML, as before Astro 7.
  // The default since Astro 7 follows the rules of JSX: it removes the space
  // between two inline elements.
  compressHTML: true,
  // The About text is Markdown (src/content/about/). The plugin gives it the
  // section markup of the page. It is a rehype plugin, so the processor is
  // unified (package @astrojs/markdown-remark): the default processor since
  // Astro 7 has another plugin format. smartypants is off: the text of the
  // partners has its own quotation marks and dashes, and they stay as written.
  markdown: {
    processor: unified({
      smartypants: false,
      rehypePlugins: [rehypeAboutSections],
    }),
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
