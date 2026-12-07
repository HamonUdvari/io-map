// The configuration that the CMS page (public/admin/index.html) loads. The
// site makes it at build time from the list of the settings:
// src/lib/cms-config.js. It is a file of its own, not an Astro page with the
// CMS in it: the CMS must stay a static page (the dev server reloads an Astro
// page at each change of a file, and that can stop a save).
import { csvParse } from "d3";
import csvText from "../../../docs/data/io-map-v3.csv?raw";
import { countsOf } from "../../../scripts/lib/dataset-table.js";
import { cmsConfig } from "../../lib/cms-config.js";

export function GET({ site }) {
  const siteUrl = new URL(import.meta.env.BASE_URL, site).href;
  // the figures of the data of the site, for the check of a new dataset
  const dataset = countsOf(csvParse(csvText));
  return new Response(
    JSON.stringify(cmsConfig({ siteUrl, dataset }), null, 2),
    {
      headers: { "Content-Type": "application/json; charset=utf-8" },
    },
  );
}
