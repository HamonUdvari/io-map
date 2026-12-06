// The settings that are values of the stylesheet (the fields with `cssVar` in
// src/lib/settings-schema.js: the category colours and the look of a marker),
// as one CSS rule. Each page writes the rule in its head
// (src/components/Head.astro), and the Storybook does the same
// (.storybook/preview.js). So the data file is the one place for these values,
// and the CMS can change them.
//
// The rule is outside the cascade layers. It wins over the names that
// src/styles/global.css keeps in @theme, which are in the layer "theme".
import { SAVED } from "./settings-saved.js";
import { SETTINGS_SCHEMA } from "./settings-schema.js";

// settings-saved.js checked each value: a colour is #rrggbb and a number is a
// number, so the text is safe in a stylesheet
export const settingsCss = () =>
  `:root{${SETTINGS_SCHEMA.filter((f) => f.cssVar != null)
    .map((f) => `${f.cssVar}:${SAVED[f.group][f.key]}${f.unit ?? ""}`)
    .join(";")}}`;
