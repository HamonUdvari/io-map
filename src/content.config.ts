// The content that is text files (issue #80): the About text, one Markdown
// file for each language, src/content/about/en.md and fr.md. The team
// changes them in the CMS (src/lib/cms-config.js). The files have no front
// matter: the whole file is the text.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";

export const collections = {
  about: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/content/about" }),
  }),
};
