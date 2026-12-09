import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { buildPrint, PRINT_PARAMS } from "../lib/print-map.js";
import { YEAR_FIRST, YEAR_LAST } from "../lib/orgs.js";

// The year of the page with no year in its address: the first of the three
// print years of the partners. It stays inside the years of the dataset.
const DEFAULT_YEAR = Math.min(Math.max(1927, YEAR_FIRST), YEAR_LAST);

type Result = Awaited<ReturnType<typeof buildPrint>>;

type Download = { id: string; label: string; name: string; url: string };

// Island of /print/: builds the print image of one year (query: ?year=1927
// &frame=wide&size=3600) and offers it as files. Utility page, not part of the
// site navigation; scripts/export-print.js drives it headless.
// TODO(design): interim markup — this page is a tool, it has no design.
export default function PrintExport() {
  const params = new URLSearchParams(location.search);
  // a year that the dataset does not have (or a text) gives the default year
  const asked = Number(params.get("year") ?? DEFAULT_YEAR);
  const year =
    Number.isInteger(asked) && asked >= YEAR_FIRST && asked <= YEAR_LAST
      ? asked
      : DEFAULT_YEAR;
  const frame = params.get("frame") ?? "wide";
  const size = Number(params.get("size") ?? PRINT_PARAMS.size);
  // &level=17: the image at exactly that tile level of the basemap, with no
  // resampling. Its size follows from the level, and `size` is not used.
  const level = params.has("level") ? Number(params.get("level")) : null;

  const progress = useSignal("Loading the basemap tiles…");
  const result = useSignal<Result | null>(null);
  const downloads = useSignal<Download[]>([]);
  const failed = useSignal<string | null>(null);

  useEffect(() => {
    if (!(frame in PRINT_PARAMS.frames)) {
      failed.value = `Unknown frame "${frame}". Use: ${Object.keys(PRINT_PARAMS.frames).join(", ")}.`;
      return;
    }
    let urls: string[] = [];
    buildPrint({
      year,
      frame,
      size,
      level,
      onProgress: (done: number, total: number) =>
        (progress.value = `Loading the basemap tiles… ${done}/${total}`),
    }).then(
      (r) => {
        // The names put the files of one frame together in a folder, then the
        // three years of one form: geneva-city-veil-1927, -1975, -2025.
        const ring = `geneva-${frame}-ring-${year}`;
        const veil = `geneva-${frame}-veil-${year}`;
        const basemap = `geneva-${frame}-${year}-basemap`;
        const files: [string, string, string, Blob][] = [
          // The two SVG files link the basemap: small text files, with the
          // colours in the style block at their start. A file name starts
          // with the type of the file, "linked" or "composite", so the two
          // types are apart in a folder.
          [
            "download-svg-ring",
            "SVG, Institute with a ring",
            `linked-${ring}.svg`,
            new Blob([r.svgLinked], { type: "image/svg+xml" }),
          ],
          [
            "download-svg-veil",
            "SVG, Institute in front of a veil",
            `linked-${veil}.svg`,
            new Blob([r.svgVeilLinked], { type: "image/svg+xml" }),
          ],
          [
            "download-basemap-dark",
            "Basemap of the two SVG files (PNG): put it in a folder basemap/ beside them",
            `${basemap}-dark.png`,
            r.basemapDark,
          ],
          [
            "download-basemap-original",
            "Basemap in the colours of swisstopo (PNG)",
            `${basemap}-original.png`,
            r.basemapOriginal,
          ],
          // one large file each, with the basemap inside (the composite files
          // of scripts/export-print.js)
          [
            "download-svg-ring-composite",
            "One file: SVG with a ring, basemap inside",
            `composite-${ring}.svg`,
            new Blob([r.svgEmbedded], { type: "image/svg+xml" }),
          ],
          [
            "download-svg-veil-composite",
            "One file: SVG with a veil, basemap inside",
            `composite-${veil}.svg`,
            new Blob([r.svgVeilEmbedded], { type: "image/svg+xml" }),
          ],
        ];
        downloads.value = files.map(([id, label, name, blob]) => {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          return { id, label, name, url };
        });
        result.value = r;
      },
      (error) => (failed.value = String(error?.message ?? error)),
    );
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const r = result.value;
  return (
    <main class="print-export" data-print-ready={r != null ? "" : undefined}>
      <form method="get" class="print-export-controls">
        <label>
          Year{" "}
          <input
            type="number"
            name="year"
            min={YEAR_FIRST}
            max={YEAR_LAST}
            value={year}
          />
        </label>
        <label>
          Frame{" "}
          <select name="frame">
            {Object.entries(PRINT_PARAMS.frames).map(([key, f]) => (
              <option value={key} selected={key === frame}>
                {key} ({f.sideKm} km)
              </option>
            ))}
          </select>
        </label>
        {/* a new year or frame keeps the quality of the address */}
        {level != null && <input type="hidden" name="level" value={level} />}
        {params.has("size") && <input type="hidden" name="size" value={size} />}
        <button type="submit">Render</button>
      </form>

      {/* the address asked for a year that the dataset does not have */}
      {asked !== year && (
        <p role="status">
          The dataset has no year "{params.get("year")}". This page shows {year}
          .
        </p>
      )}
      {failed.value != null && <p role="alert">{failed.value}</p>}
      {failed.value == null && r == null && <p>{progress.value}</p>}

      {r != null && (
        <>
          <p
            id="print-stats"
            data-stats={JSON.stringify({
              ...r,
              svgEmbedded: undefined,
              svgLinked: undefined,
              svgVeilEmbedded: undefined,
              svgVeilLinked: undefined,
              basemapDark: undefined,
              basemapOriginal: undefined,
            })}
          >
            {r.year}: {r.total} organisations in the frame (
            {Object.entries(r.counts)
              .map(([id, n]) => `${id} ${n}`)
              .join(", ")}
            ). {r.outside} outside the frame, {r.withoutAddress} without
            address. Basemap: {r.basemapLabel}, tile level {r.tileZoom}
            {r.exactLevel && " (as it is, no resampling)"}
            {r.missingTiles > 0 && `, ${r.missingTiles} tiles missing`}. Output:{" "}
            {r.size} px = {PRINT_PARAMS.inches} in at{" "}
            {Math.round(r.size / PRINT_PARAMS.inches)} dpi.
          </p>
          <ul class="print-export-downloads">
            {downloads.value.map((d) => (
              <li>
                <a id={d.id} href={d.url} download={d.name}>
                  {d.label}
                </a>
              </li>
            ))}
          </ul>
          <img
            id="print-preview"
            class="print-export-preview"
            // the file with the basemap inside: the link of the other files
            // does not work from this page
            src={
              downloads.value.find(
                (d) => d.id === "download-svg-ring-composite",
              )?.url
            }
            alt={`Map of ${r.year}`}
          />
        </>
      )}
    </main>
  );
}
