// The configuration of the CMS (Sveltia CMS, the page public/admin/index.html),
// made from the list of the settings (src/lib/settings-schema.js). So the
// fields of the CMS, the tuning panel and the check of the saved values come
// from one list: a new setting shows in the CMS without a second edit.
// The page src/pages/admin/config.json.js gives the result to the CMS.
//
// Rules that this file keeps:
// - Each entry is a singleton, a fixed file. An editor cannot add or delete
//   an entry.
// - The CMS changes the values of the settings, not the category values of
//   the data.
// - A save is a commit to the main branch, and each commit to it is published.
import { SETTINGS_GROUPS, SETTINGS_SCHEMA } from "./settings-schema.js";
import { LOCALES, DEFAULT_LOCALE } from "./locale.js";
import { SITE_IMAGES_FOLDER } from "./site-images.js";

/** @typedef {import("./settings-schema.js").SettingField} SettingField */

const REPOSITORY = "HamonUdvari/io-map";
// The sign-in service of the CMS: a Worker in a Cloudflare account, deployed
// from the folder sign-in-service/. The address is not a secret: the CMS page
// asks it for each sign-in.
const SIGN_IN_SERVICE =
  "https://sveltia-cms-additions.tibor-udvari-772.workers.dev";
const UPLOAD_FOLDER = "docs/data/upload";

// The entries of the CMS: one for each data file (the `file` of a group).
const ENTRIES = {
  settings: {
    name: "parameters",
    label: "Map parameters",
    icon: "tune",
    file: "src/data/map-settings.json",
  },
  // one file for each language: the CMS shows the languages side by side
  text: {
    name: "texts",
    label: "Texts",
    icon: "translate",
    file: "src/data/text.{{locale}}.json",
    i18n: true,
  },
};

/**
 * The rule for a text (a label or a sentence): braces only around the
 * placeholders that the text has. The same rule stops the build (src/lib/sentences.js);
 * here the CMS refuses the text before the save.
 * @param {string[]} placeholders
 * @returns {[string, string]} a regular expression and the message
 */
export function sentencePattern(placeholders) {
  if (placeholders.length === 0)
    return ["^[^{}]*$", "This text has no placeholder: do not use braces."];
  const names = placeholders.map((name) => `{${name}}`).join(", ");
  return [
    `^(?:[^{}]|\\{(?:${placeholders.join("|")})\\})*$`,
    `Use braces only for the placeholders of this text: ${names}.`,
  ];
}

/**
 * One setting as a field of the CMS.
 * @param {SettingField} field
 * @param {boolean} translated the field has a value for each language
 */
function cmsField(field, translated) {
  const base = {
    name: field.key,
    label: field.label,
    // the CMS shows Markdown in a hint: a field can have a hint with it
    ...(field.hint && { hint: field.cmsHint ?? field.hint }),
    ...(translated && { i18n: true }),
  };
  if (field.type === "number")
    return {
      ...base,
      widget: "number",
      value_type: field.valueType,
      min: field.min,
      max: field.max,
      step: field.step,
    };
  // not required: a switch that is off is a value, not a missing one
  if (field.type === "boolean")
    return { ...base, widget: "boolean", required: false };
  if (field.type === "color")
    return { ...base, widget: "color", allowInput: true };
  return {
    ...base,
    // one line, or several lines for a text of full sentences
    widget: field.multiline ? "text" : "string",
    required: !field.optional,
    ...(field.maxLength && { maxlength: field.maxLength }),
    ...(field.placeholders && { pattern: sentencePattern(field.placeholders) }),
  };
}

/**
 * The configuration of the CMS.
 * @param {{siteUrl: string, dataset: {rows: number, organisations: number}}} options
 *   siteUrl: the address of the site. dataset: the figures of the data that
 *   the site has now; the check of a new dataset compares with them.
 */
export function cmsConfig({ siteUrl, dataset }) {
  return {
    backend: {
      name: "github",
      repo: REPOSITORY,
      branch: "main",
      // Sign-in with a user name and a password of the sign-in service
      // (Sveltia CMS Additions, see the README). An editor needs no GitHub
      // account: the service gives the browser a key for this repository,
      // for one hour.
      auth_type: "additions",
      base_url: SIGN_IN_SERVICE,
      // the form of the commit messages of the project (Conventional Commits)
      commit_messages: {
        create: "chore(content): create {{slug}}",
        update: "chore(content): update {{slug}}",
        delete: "chore(content): delete {{slug}}",
        uploadMedia: "chore(data): upload {{path}}",
        updateMedia: "chore(data): update {{path}}",
        deleteMedia: "chore(data): delete {{path}}",
      },
    },
    site_url: siteUrl,
    display_url: siteUrl,
    app_title: "Mapping Multilateral Geneva: content",
    // The languages of the words. Each language has its own text file.
    i18n: {
      structure: "multiple_files",
      locales: LOCALES,
      default_locale: DEFAULT_LOCALE,
    },
    // The CMS requires a folder for files. The site has no pictures to
    // manage: the folder is the one for the workbook of the dataset, which
    // the entry "Dataset" saves there (issue #77). A change of a file there
    // starts the workflow .github/workflows/dataset.yml.
    media_folder: UPLOAD_FOLDER,
    public_folder: `/${UPLOAD_FOLDER}`,
    // The images of the site (issue #89): the icons and the image of a shared
    // link, in their own folder of the Asset Library. Each file has a fixed
    // name and size (src/lib/site-images.js): an editor selects a file and
    // uses "Replace". The CMS shows the size of the file that is there.
    asset_collections: [
      {
        name: "site-images",
        label: "Site images",
        icon: "image",
        media_folder: `/public/${SITE_IMAGES_FOLDER}`,
        // with the folder of the site (/io-map): the CMS makes the public
        // address of a file from the server name and this path
        public_folder: `${new URL(siteUrl).pathname.replace(/\/$/, "")}/${SITE_IMAGES_FOLDER}`,
      },
    ],
    singletons: [
      // The About text (issue #80): one free text for each language. The
      // file is Markdown with no front matter (format "raw"). The editor has
      // only the formatting that the page can show: the build stops on any
      // other element (src/lib/rehype-about-sections.js). The partners
      // cannot add a page: this is the one text entry.
      {
        name: "about",
        label: "About",
        icon: "article",
        file: "src/content/about/{{locale}}.md",
        format: "raw",
        i18n: true,
        // no preview pane: the two languages show side by side
        editor: { preview: false },
        fields: [
          {
            name: "body",
            label: "Text",
            hint: "Each heading of the first level starts a numbered section. For a line break inside a paragraph, press Shift+Enter.",
            widget: "richtext",
            i18n: true,
            modes: ["rich_text"],
            buttons: [
              "bold",
              "italic",
              "link",
              "heading-two",
              "heading-three",
              "heading-four",
              "bulleted-list",
              "numbered-list",
            ],
            editor_components: [],
            use_markdown_shortcuts: false,
          },
        ],
      },
      ...settingsEntries(),
      // The upload of the dataset: one field, which reads and checks the
      // Excel workbook before a save (public/admin/dataset-field.js). The
      // entry file keeps what was saved last; the workbook goes into the
      // folder above.
      {
        name: "dataset",
        label: "Dataset",
        icon: "upload_file",
        file: "docs/data/dataset-upload.json",
        format: "json",
        editor: { preview: false },
        fields: [
          {
            name: "upload",
            label: "Excel file",
            widget: "dataset-upload",
            hint: "Choose the Excel workbook with the full dataset (.xlsx). The sheet with the data has the name ALL. The file is checked here before you can save it.",
            current: dataset,
          },
        ],
      },
    ],
  };
}

// The entries for the settings: one for each data file.
function settingsEntries() {
  return Object.entries(ENTRIES).map(([file, entry]) => ({
    ...entry,
    format: "json",
    // a list of values has no preview
    editor: { preview: false },
    fields: SETTINGS_GROUPS.filter((g) => g.file === file).map(
      ({ group, label, hint }) => ({
        name: group,
        label,
        ...(hint && { hint }),
        widget: "object",
        collapsed: true,
        ...(file === "text" && { i18n: true }),
        fields: SETTINGS_SCHEMA.filter((f) => f.group === group).map((f) =>
          cmsField(f, file === "text"),
        ),
      }),
    ),
  }));
}
