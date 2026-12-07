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

/** @typedef {import("./settings-schema.js").SettingField} SettingField */

const REPOSITORY = "HamonUdvari/io-map";
const UPLOAD_FOLDER = "docs/data/upload";

// The entries of the CMS: one for each data file (the `file` of a group).
const ENTRIES = {
  settings: {
    name: "parameters",
    label: "Map parameters",
    icon: "tune",
    file: "src/data/map-settings.json",
  },
  text: {
    name: "texts",
    label: "Texts",
    icon: "translate",
    file: "src/data/text.en.json",
  },
};

/**
 * The rule for the text of a sentence: braces only around the placeholders
 * that the sentence has. The same rule stops the build (src/lib/sentences.js);
 * here the CMS refuses the text before the save.
 * @param {string[]} placeholders
 * @returns {[string, string]} a regular expression and the message
 */
export function sentencePattern(placeholders) {
  if (placeholders.length === 0)
    return ["^[^{}]*$", "This sentence has no placeholder: do not use braces."];
  const names = placeholders.map((name) => `{${name}}`).join(", ");
  return [
    `^(?:[^{}]|\\{(?:${placeholders.join("|")})\\})*$`,
    `Use braces only for the placeholders of this sentence: ${names}.`,
  ];
}

/**
 * One setting as a field of the CMS.
 * @param {SettingField} field
 */
function cmsField(field) {
  const base = { name: field.key, label: field.label, hint: field.hint };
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
    widget: "string",
    required: !field.optional,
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
      // Sign-in with a personal access token of GitHub. The site is on GitHub
      // Pages and has no server for the other sign-in.
      auth_methods: ["token"],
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
    // The CMS requires a folder for files. The site has no pictures to
    // manage: the folder is the one for the workbook of the dataset, which
    // the entry "Dataset" saves there (issue #77). A change of a file there
    // starts the workflow .github/workflows/dataset.yml.
    media_folder: UPLOAD_FOLDER,
    public_folder: `/${UPLOAD_FOLDER}`,
    singletons: [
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
      ({ group, label }) => ({
        name: group,
        label,
        widget: "object",
        collapsed: true,
        fields: SETTINGS_SCHEMA.filter((f) => f.group === group).map(cmsField),
      }),
    ),
  }));
}
