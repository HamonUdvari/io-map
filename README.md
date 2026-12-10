# io-map

## Setup
Run `brew bundle install` on MacOS to install project cli tool requirements.

The project uses Node 26: the file `.nvmrc` holds the version. With nvm, run `nvm use` in the project folder. The workflows on GitHub use the same version.

## Website (main artifact)

The website is an [Astro](https://astro.build) site at the repo root (Tailwind v4 CSS-first, d3 as the driver). It reuses the v3 map system from `docs/lib/geneva-map.js` (a vite alias resolves the notebooks' `npm:` imports from node_modules).

UI conventions:

* `src/lib/state.js` – shared state as [@preact/signals-core](https://github.com/preactjs/signals) signals; the d3 map subscribes with `effect()`, Preact components re-render automatically
* `src/lib/orgs.js` – the dataset, and the years of the site. The year slider goes from the first to the last year that has a row (`YEAR_FIRST`, `YEAR_LAST`). The page opens in the last complete year (`YEAR_START`): a year with at least 90 % of the organisations of the year before. A new dataset moves these three values, with no change of the code. The print years (1927, 1975, 2025) and the limits of the upload check (1900, the next calendar year) stay numbers.
* `src/components/*.tsx` – presentational Preact components: plain props + callbacks, no signal imports (state binds in islands/stories)
* `src/components/MapCanvas.tsx` – the single d3 seam: mounts `createGenevaMap` in a ref effect; Preact never touches the map's DOM
* `npm run storybook` – component workbench (`@storybook/preact-vite`); `Page/Site` composes the live map + UI with story-local signals (the year Control scrubs the basemap)

```sh
npm install
npm run dev       # site at http://localhost:4321/io-map/
npm run build     # site + notebooks in dist/ (notebooks under dist/notebooks/)
```

Pushes to `main` deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`: the site at `/io-map/`, the notebooks at `/io-map/notebooks/`.

## Content editor (CMS)

The team changes the parameters and the words of the site in [Sveltia CMS](https://sveltiacms.app/), without a change of the code (issue #53).

* Address: <https://hamonudvari.github.io/io-map/admin/>. On the dev server: <http://localhost:4321/io-map/admin/index.html> (with `index.html`).
* The CMS has four entries. An editor cannot add or delete an entry, and cannot add a page.
  * **About** (`src/content/about/en.md` and `fr.md`): the About text, one free text for each language. The editor has bold, italic, links, headings of three levels, two kinds of lists and line breaks (Shift+Enter).
  * **Map parameters** (`src/data/map-settings.json`): clusters and dots, marker style, highlight (veil), category colours, nearest organisations, basemap.
  * **Texts** (`src/data/text.en.json` and `src/data/text.fr.json`): the label and the short name of each category, the texts of the interface, the sentences of the information box and the names of the regions. The CMS shows English and French side by side.
  * **Dataset** (`docs/data/dataset-upload.json`): the upload of the Excel workbook with the data. See "Dataset upload" below.
* **A save is a publication.** The CMS commits to `main`, and each commit to `main` starts the deploy. The change is online after about 5 minutes.
* **The page "Publication"** (the last icon in the toolbar) shows the state: the site is online with the newest change, a publication is in progress, or it stopped. It also shows if the last workbook was accepted or refused. An editor does not have to look at GitHub.
* The CMS refuses a value that is not possible: a number out of its range, an empty label, a text with a placeholder that it does not have. The build checks the same rules (`src/lib/settings-saved.js`, `src/lib/sentences.js`). If a wrong value comes in by hand, the build stops and the site that is online stays as it is.

Sign-in on the live site:

1. An editor needs a user name and a password for the CMS. A GitHub account is not necessary.
2. An admin of the CMS adds a person: **Administration → Users → Add User**, with the role "Editor". The CMS shows a temporary password one time.
3. The admin gives the user name and the temporary password to the person, through a safe channel.
4. The person signs in and chooses their own password. Use a long random password from a password manager: the sign-in has no second factor.
5. Each save shows the name of the person as the author of the commit.
6. To remove a person, select **Disable User** first, then **Delete User**.

Local use, with no sign-in and no commit:

1. Use a Chromium browser. In Brave, enable `brave://flags/#file-system-access-api` once and start the browser again.
2. Run `npm run dev` and open <http://localhost:4321/io-map/admin/index.html>.
3. Select **Work with Local Repository** and choose the folder of this repository.
4. A save changes the data file on the disk, and the dev server shows the result.
5. The CMS keeps its own copy of each file while its page is open. After a change of a file outside the CMS (an editor, `git checkout`), reload the CMS page before the next save.
6. In this mode the toolbar has **Administration** with a configuration editor. Do not use it: the configuration is made from the list of the settings (see below).

Two languages (issue #76):

* `/io-map/` is English and `/io-map/fr/` is French; the same for `about/`. One page file makes both (`src/pages/[...lang]/`). The print page is English only.
* Each page says its language in `<html lang>`. The code reads it in `src/lib/locale.js`, and `t("key")` from `src/lib/i18n.js` gives a text in that language.
* English is the default language: its text file must be complete. A French text that is missing or empty shows in English.
* The French page shows `nameFR` and `notesFR` of the dataset where a row has them, and the English value where it does not (`nameOf`, `noteOf` in `src/lib/orgs.js`). The column `description` has no French version.
* The language link keeps the year, the filters, the selection and the pins (`src/lib/state.js`).
* In the Storybook, the toolbar has a language switch.

Site information (issue #89): what the browser tab, search engines and shared links show.

* **Texts:** the entry **Texts**, group "Site information": the title of the site, the description of the site and of the About page (160 characters at most), in both languages.
* **Search engines:** the entry **Map parameters**, group "Site", has one switch. Off: each page asks search engines not to list it.
* **Images:** in **Assets**, the folder "Site images" (`public/meta/`). Each file has a fixed name and size. To change one, select it, open the menu with the three dots, and use **Replace** with a file of the same size (the panel at the right shows the size of the file that is there):

  | File | Size | Use |
  |---|---|---|
  | `favicon.ico` | 32 × 32 | Browser tab |
  | `apple-touch-icon.png` | 180 × 180 | Home screen of an iPhone or iPad |
  | `icon-192.png` | 192 × 192 | Home screen of an Android phone |
  | `icon-512.png` | 512 × 512 | The same, large |
  | `share-image.png` | 1200 × 630 | Preview of a shared link |

* The files in the repository come from `make site-images` (`scripts/site-images.js`): the browser tab icon is a round map marker in the colour of the Graduate Institute, and the other four have that colour as the ground, with the title of the site in the middle as the title button of the page. Run it again when the colour (`colorSpecial`), the title of the site or the font changes. A file that the team replaces in the CMS stays until the next run.
* `src/components/Head.astro` writes all of it into each page. `src/lib/site-images.js` has the list of the images; the build stops if a file is missing, and warns if a file has another size. `src/pages/site.webmanifest.js` makes the web manifest.

The About text (issue #80):

* The text is Markdown with no front matter. Each heading of the first level (`##`) starts a numbered section; `###` and `####` are the levels below it.
* `src/lib/rehype-about-sections.js` gives the Markdown the section markup that the stylesheet needs (the rules `.about*`). It stops the build on an element that the page cannot show, for example a picture or a table.
* The French text is a first draft. The partners correct it in the CMS.

Dataset upload (issue #77):

1. In the CMS, open the entry **Dataset** and choose the Excel workbook (`.xlsx`) with the full dataset.
2. The field reads the workbook in the browser and checks its table. A file with a defect cannot be saved: the field lists the defects.
3. Select **Save**. The CMS saves the workbook as `docs/data/upload/dataset.xlsx`, whatever its name was.
4. The workflow `.github/workflows/dataset.yml` runs `scripts/process-upload.js`. The script reads the sheet, cleans it, applies our corrections, gets positions for new addresses and makes the checks. Then the workflow builds the site.
5. If all steps pass, the workflow commits the result and starts the deploy.
6. If a step fails, the data stays as it is, and the run of the workflow is red.

The sheet with the data has the name `ALL`. A workbook with one sheet can have another name for it.

Where a person sees the result:

* Before the save: in the field. A reason gives the row numbers of the sheet and, for `event` and `filterCategory`, the possible values.
* After the save: on the page **Publication** of the CMS. It says "in progress", "accepted" or "refused". For a refusal it has a link to the run of the workflow "Dataset upload" on GitHub: the summary of the run has the reasons.
* GitHub sends no mail for a refusal. A save in the CMS is a push of the GitHub App of the sign-in service, not of a person.

The field refuses a file before the save for these defects:

* A column name is not in row 1 of the sheet.
* A value of `event` or `filterCategory` is not in the list of the site.
* A row has no year or no `uniqueName`.
* A year is not possible.
* A year between the first and the last year of the sheet has no row. The year slider of the site goes from the first to the last year of the data. One row with a wrong year (1902 for 1920) gives this defect too.
* The sheet has less than 90 % of the rows or of the organisations of the data of the site.

The workflow makes the same checks again. It also refuses a file for these defects:

* One of our corrections stops.
* A link between two entries has a defect (the events `succeeds`, `splitFrom`, `mergedFrom`, `absorbed`).
* The file has more than 300 new addresses.
* The position service does not answer for a new address.
* The site does not build.

To know:

* The workflow skips a correction rule that does not apply to the new file, and lists it in the summary of the run. Delete the rule from `docs/data/corrections.csv` then. `make correct-data` stays strict.
* A new address gets its position from Nominatim, before our audit (`make geocode-audit`). An address with no result has no marker.
* Two uploads in a short time are safe. The second run waits for the first one, and it starts from the newest state of `main`.
* The entry **Dataset** has a button that downloads the workbook of the last save, with the name that the file had. The button shows after the first save. The file is the one of the last save, also when the workflow refused it.
* The workbook is in the repository, with all that it contains: other sheets, comments, and the names in the document properties.
* `make process-upload` runs the script on the local files, without the position service. It needs `docs/data/upload/dataset.xlsx`.
* To check a workbook without a publication, run the workflow by hand ("Run workflow") with the switch off. Only a run on `main` can publish.

How the upload is made:

* The rules are in one file, `scripts/lib/dataset-table.js`. The scripts load it. The CMS page loads the same file: `src/pages/admin/dataset-table.js.js` serves it.
* The field is `public/admin/dataset-field.js`. It reads the workbook with [officeparser](https://github.com/harshankur/officeParser) 6.1.1, the reader of io-bio.
* The page loads the reader from a CDN when a person chooses a file, with an integrity check. If the reader does not load, the field says so. The person can then save the file, and the workflow checks it.
* The workflow reads the workbook with `in2csv --no-inference`, as `make clean-data` does. With this option each cell stays the text of the sheet. Without it, `in2csv` writes `False` for a column that has only the placeholder `no`.
* The reader in the browser has a limit. It reads a workbook correctly when Excel or LibreOffice saved it. A script can write a workbook with the text in the cells themselves ("inline strings"). In such a file, the reader drops a cell whose text starts or ends with a space, and it gives `&amp;` for `&`. The field can then refuse a correct file. The cure: open the file in Excel and save it again. `in2csv` reads the two forms correctly.

Sign-in service:

* The sign-in is a small service, [Sveltia CMS Additions](https://sveltiacms.app/docs/additions). It runs as a Worker in a Cloudflare account. The folder `sign-in-service/` deploys it, and its README has the steps for an update.
* After a sign-in, the service gives the browser a key of the GitHub App `sveltia-cms-io-map`. The key can change the content of this repository only, and it is valid for one hour.
* The App cannot change the settings of the repository or the workflow files.
* The admin secret of the service opens its setup page (**Use Admin Secret** on the sign-in page). It is in the password manager of the site team, and in no file.
* A ruleset protects `main` from force pushes and deletion. Keep it: the key of an editor can write to each branch.
* The service accepts requests from `hamonudvari.github.io` and from `localhost` only (**Administration → Domains**).
* All sites on `hamonudvari.github.io` share the storage of the browser. A script on another site of this address can read the key of an editor who is signed in. So publish no second site with other people on this address, or move the CMS to its own domain. A code audit of the service (7 Dec 2026) gave this rule.
* On the dev server the sign-in form works too. A save there goes to `main` and is a publication. For a test with no publication, use **Work with Local Repository**.
* The way back to the sign-in with a GitHub token: in `src/lib/cms-config.js`, replace the lines `auth_type` and `base_url` with `auth_methods: ["token"]`.

How it is made:

* `src/lib/settings-schema.js` is the one list of the settings. It gives the fields of the CMS (`src/lib/cms-config.js`), the tuning panel (`?tune`) and the check of the saved values.
* To add a setting: add it to the list, and add its value to the data file of its group (for a text: to the file of each language). The CMS shows it after the next build.
* To add a text of the interface: add a line to `UI_FIELDS` in the list, add the words to the two text files, and use `t("key")` in the component.
* The highlight of the map (the veil) is in `src/lib/highlight.js`: some organisations show in front, and a veil covers the basemap and the other markers. A part of the interface that wants a highlight is a source. To add a source: add a line to `HIGHLIGHT_SOURCES`, add its switch to the group "highlight" of the settings, and call `setHighlight("name", ids)` (`src/lib/state.js`). The map draws it in `src/lib/markers.js` (`drawFront`).
* The page "Publication" is `public/admin/publication-page.js`. It asks GitHub one time each 30 seconds while it shows, with the key of the person who is signed in. It reads the jobs of the two workflows by their names (`build`, `deploy`, `process`) and the publications of the environment `github-pages`. If a job gets another name, change the name in this file too.
* The CMS has no function that gives the key to a page. The page takes it from the place where CMS 5.6.6 keeps it in the browser. After a change of the CMS version, open the page one time: if it says "Sign in again", the place moved.
* `public/admin/index.html` is a static page that loads the CMS from a CDN. `src/pages/admin/config.json.js` gives it the configuration.
* The version of the CMS is fixed (5.6.6), and the page has an integrity value for the file. The browser does not run a file that is different. The reasons: the page holds a token with write access, and the dataset field uses functions of this version.
* To take a new version of the CMS:
  1. Change the version number in the address of the script in `public/admin/index.html`.
  2. Calculate the new integrity value: `curl -sL <address of the script> | openssl dgst -sha384 -binary | openssl base64 -A`. Put it after `sha384-`.
  3. Test the four entries locally, and the entry **Dataset** with a workbook, before the merge.
* The category colours and the look of a marker are CSS custom properties. Each page writes them from the data file (`src/components/Head.astro`, `src/lib/settings-css.js`). The stylesheet keeps only their names.

## Notebooks

The map experiments live in `docs/` as [Observable Notebooks 2.0](https://observablehq.com/notebook-kit/) (migrated from Observable v1 notebooks). Built with [Notebook Kit](https://observablehq.com/notebook-kit/kit).

```sh
npm run notebooks:preview   # live preview at http://localhost:5173
```

### v3 — map system (current)

The shared map system for all maps going forward lives in `docs/lib/`:

* `docs/lib/geneva-map.js` – map factory: auto-switching swisstopo basemap (Siegfried map editions until the national map 1:25,000 starts in 1956) + a retained tile pyramid, so zooming, panning and year changes crossfade instead of flashing; B/W by default
* `docs/lib/io-data.js` – dataset join/dedup (extracted from io-map-v2), haversine distances, coordinate stacks, deterministic spread offsets

Demo notebooks, one feature each:

* `docs/v3-basemap.html` – the basemap combination and its 1956 cutoff
* `docs/v3-tile-loading.html` – naive vs retained-pyramid tile loading, fly-to comparison
* `docs/v3-overlapping-points.html` – supercluster zoomed out, deterministic spread + grouped tips zoomed in, neutral color for mixed clusters (around the Palais des Nations)
* `docs/v3-nearby-organisations.html` – K nearest organisations with distances per year (hover + click-to-pin)

### Data pipeline

The site uses the partners' formatted dataset (single-sheet xlsx, sheet `ALL`). The pipeline runs offline; its outputs are committed:

```sh
make clean-data XLSX=path/to/dataset.xlsx   # xlsx -> docs/data/io-map-v3.source.csv (the cleaning report goes to stderr), then the corrections
make correct-data                           # source + docs/data/corrections.csv -> docs/data/io-map-v3.csv (the file that the site runs on)
make data-diff                              # what the corrections change, as a plain diff
make geocode                                # addresses -> docs/data/geocode-v3.json (Nominatim, 1 req/s, cached)
make geocode-audit                          # cross-check against the swisstopo address register -> geocode-audit.csv
```

* `docs/data/io-map-v3.source.csv` is the sheet as the partners sent it. Do not edit it, and do not edit `docs/data/io-map-v3.csv`.
* To correct the data, add a rule with a reason to `docs/data/corrections.csv` and run `make correct-data`. `docs/data/corrections-report.csv` then lists each changed row with its rule and its reason, for the partners.
* A rule that matches no row stops the step: delete the rule when the partners have corrected the case in their sheet.
* A link between two entries (a succession, a split, a merger) is an event on the entry that follows: `event` is `succeeds`, `splitFrom` or `mergedFrom`, and the column `eventDetail` holds the `uniqueName` of one entry before it. A merger of two is two rows. A fourth event, `absorbed`, is for an entry that takes in another one and goes on under its own identifier. Until the sheet has these rows, the rules with the action `addEvent` add them.
* `docs/data/relations-check.csv` lists each link with the years of its two entries and the result of a test, for the partners.
* The sentences of the information box (the titles of the timeline events, the status, and the empty seat of a representation) are templates in `src/data/text.en.json` and `src/data/text.fr.json`, group `sentences`. The team changes them in the CMS (see "Content editor"). There, the label of a sentence starts with the value of the column `event` that gives the sentence ("addressChange: with an address"), or with "Site" for a sentence that the site makes from the rows. The hint of the field says the condition in terms of the data (`src/lib/settings-schema.js`). A placeholder that a sentence does not have stops the build.
* Unresolved addresses land in `geocode-misses.csv`.
* To correct a wrong pin, add a line to `docs/data/geocode-overrides.csv` (`addressOSM,lat,lon,note`). The site applies it on top of the cache. Do not edit the cache by hand.
* `node scripts/geocode-audit.js --apply` writes the register position into the cache where Nominatim found only the street.
* `docs/data/io-map-v2.csv` and `docs/data/geocode-v2.json` are frozen snapshots of the June 2026 dataset for the notebooks.

### Print export

`/print/` renders one still image of the map for a year (`?year=1927&frame=wide`): a layered SVG with the basemap, one layer of dots for each category and the Graduate Institute on top. The parameters are in `src/lib/print-map.js` (`PRINT_PARAMS`).

```sh
npm run dev          # in one terminal
make print-export    # in another: 1927, 1975, 2025 in three frames -> print-export/ (about 5 minutes, 2 GB)
make print-composite # only the composite files again, from the files in print-export/ (no dev server)
```

The images are large, so the folder `print-export/` is not in git (`.gitignore`): `make print-export` makes it again. Its layout:

```
print-export/
  composite-geneva-FRAME-ring-YEAR.svg   one file with the basemap inside: the Institute as a larger dot with a ring
  composite-geneva-FRAME-veil-YEAR.svg   one file with the basemap inside: a veil over the basemap and the other dots, the Institute in front
  linked-geneva-FRAME-ring-YEAR.svg      the same two images as small files
  linked-geneva-FRAME-veil-YEAR.svg      that link their basemap
  basemap/
    geneva-FRAME-YEAR-basemap-dark.png   the picture that the two linked files of a frame and year link
```

* All SVG files are side by side in one folder, 36 in all. A name starts with the type of the file, `linked` or `composite`, so the two types are apart in a list. Then the names put the files of one frame together, then the three years of one form.
* A linked file is a small text file that links its basemap. Only the basemap pictures are in a subfolder: keep the folder `basemap/` beside the linked files.
* A composite file is the same image as one file that needs no other file (50 to 130 MB each, 1.5 GB in all). Use it in a program that does not show the linked basemap, or to send one image alone.
* The two types have the same layers and the same style block at their start. All colours of an image are in that block: a change there changes all dots of a layer.
* The SVG files name the basemap picture with the attribute `xlink:href`. Adobe Illustrator reads only this older name: with `href` alone it shows no basemap.

The three frames. One frame is the same for the three years, so its three images compare:

* `city`: 8 km around the city centre, at tile level 17. The most detail; 1 to 7 organisations are outside.
* `wide`: 11.9 km around the same centre, at level 16.
* `centred`: 10 km around the centre of the organisations of the three years, at level 16. The dots are in the middle of the image.

More files, on request: `make print-export PRINT_FLAGS="--original --previews"` adds the basemap in the colours of swisstopo (in `basemap/`) and a small picture of each image (in `preview/`). Without the composite files: `PRINT_FLAGS="--no-composite"`. Other years or another folder: `make print-export PRINT_YEARS=1975 PRINT_OUT=somewhere`.

With `--level`, the image has the size that the tile level gives, and the basemap is not resampled. The scans have real detail up to level 17 (0.83 m for each pixel): the city frame is then 9680 px. Level 18 is level 17 made larger. For the wide frame, level 16 (7199 px) is the practical limit: level 17 gives files that a vector program does not open well.

Open data questions and assumptions to verify are tracked in [THINGS-TO-CHECK.md](THINGS-TO-CHECK.md).

* `docs/io-map-v2.html` – previous main notebook: new dataset (1920–2025), category/sub-filters, year slider, historical overlays

### v1 proof of concept (archive)

* `docs/index.html` – landing page linking all experiments
* `docs/io-map.html` – main notebook: historical map overlays + organisations by year
* `docs/zoomable-geneva-map-tiles.html` – d3-tile + d3-zoom basics
* `docs/static-geneva-raster-tiles.html` – static Mercator raster tiles
* `docs/static-geneva-raster-tiles-image-overlay.html` – georeferenced 1943 map overlay
* `docs/bubble-map.html` – geojson points on static tiles
* `docs/zoomable-geneva-bubble-map-tiles.html` – geojson points through pan/zoom
* `docs/io-map-notes.html` – georeferencing workflow notes
* `docs/data/` – file attachments (geojson, georeferenced PNGs, CSV snapshot of the Google Sheets data)

## Links
* [Dropbox](https://www.dropbox.com/scl/fo/pl7eo43xryw1usl79rt72/AChH2c0Gpqk0rr9It6SsPkQ?rlkey=sm1h9nfe7760dpollqzwfe21j&st=xtk30t5i&dl=0)
* [Reference – Compare two periods](https://www.ge200.ch/carto/comparer-2-epoques)
* [Carte IGN 1935-1949](https://www.ge200.ch/carto/carte-ign-150000-1935-1949)
* [Carte IGN 1969-1972](https://www.ge200.ch/carto/carte-ign-150000-1969-1972)
* [Carte IGN 1999-2006](https://www.ge200.ch/carto/carte-ign-150000-1999-2006)
* [Plan SITG Actuel](https://www.ge200.ch/carto/plan-sitg-actuel)

### Notes
* [QGIS Quickstart Video](https://www.youtube.com/watch?v=SovdBaus7pM)
    * [Quick Map Services Plugin](https://youtu.be/SovdBaus7pM?t=1334)
    * [Change projection](https://youtu.be/SovdBaus7pM?t=1457)
* [QGIS Georeferencing](https://www.youtube.com/watch?v=XV62QEk0Cxg)

### Tech Examples
* [Zoomable web tiles with d3](https://observablehq.com/@d3/zoomable-map-tiles?collection=@d3/d3-tile)
* [D3 tile demos](https://observablehq.com/collection/@d3/d3-tile)
