// The tuning panel: sliders, switches and colour controls for the settings
// (src/lib/settings-schema.js), to try values live. It opens only when the
// address has ?tune, and the page loads this file (and the library lil-gui)
// only then.
// The address bar always holds the current values, so a link to a set of
// values can be sent. A value that is good becomes the saved value: in the
// CMS, or directly in its data file (src/data/map-settings.json for a number,
// a switch or a colour, src/data/text.en.json for words).
import GUI from "lil-gui";
import { batch } from "@preact/signals";
import { SETTINGS_GROUPS, SETTINGS_SCHEMA } from "./settings-schema.js";
import { getSetting, resetSetting, setSetting } from "./settings.js";

// the settings of the groups that the panel shows
const PANEL_FIELDS = SETTINGS_SCHEMA.filter(
  (f) => SETTINGS_GROUPS.find((g) => g.group === f.group)?.panel !== false,
);

export function openTuningPanel() {
  const gui = new GUI({ title: "Map tuning", width: 340 });
  // below the navigation, and not longer than the rest of the window
  gui.domElement.style.top = "7.5rem";
  gui.domElement.style.maxHeight = "calc(100% - 8rem)";

  // lil-gui edits the properties of an object: one property for each setting
  const values = Object.fromEntries(
    PANEL_FIELDS.map((f) => [f.key, getSetting(f)]),
  );
  const fields = new Map(PANEL_FIELDS.map((f) => [f.key, f]));

  for (const { group, label, open, panel } of SETTINGS_GROUPS) {
    if (panel === false) continue; // the many interface texts: see the list
    const folder = gui.addFolder(label);
    if (!open) folder.close();
    for (const f of PANEL_FIELDS.filter((f) => f.group === group)) {
      const control =
        f.type === "color"
          ? folder.addColor(values, f.key)
          : f.type === "number"
            ? folder.add(values, f.key, f.min, f.max, f.step)
            : folder.add(values, f.key);
      control.name(f.label);
      control.domElement.title = f.hint;
    }
  }

  // the address of the page with the current values, or without values
  const link = (withValues = true) => {
    const url = new URL(location.href);
    for (const f of PANEL_FIELDS)
      if (withValues) url.searchParams.set(f.key, String(values[f.key]));
      else url.searchParams.delete(f.key);
    return url;
  };

  // Write the address a moment after the last change. A drag on a slider or
  // in a colour control gives many changes in a row, and a browser permits
  // only about 100 changes of the address in 10 seconds (Safari throws after
  // that).
  let addressTimer = 0;
  const showInAddress = (withValues = true) => {
    clearTimeout(addressTimer);
    addressTimer = setTimeout(() => {
      try {
        history.replaceState(null, "", link(withValues));
      } catch {
        // the browser refused; the next change writes the address again
      }
    }, 250);
  };

  // A control changed: the new value goes into the setting and into the
  // address. The handler is on the panel, not on each control, because
  // lil-gui calls the handler of the panel first.
  gui.onChange(({ property, value }) => {
    const field = fields.get(property);
    if (field == null) return; // a button
    setSetting(field, value);
    showInAddress();
  });

  const COPY = "Copy the link to these values";
  const actions = {
    // The clipboard needs a secure page (https or localhost). The address of
    // the page holds the same link, so the button says to use it.
    copyLink() {
      const say = (text) => {
        copyButton.name(text);
        setTimeout(() => copyButton.name(COPY), 2500);
      };
      (navigator.clipboard?.writeText(link().href) ?? Promise.reject()).then(
        () => say("Copied"),
        () => say("Not possible here: copy the address of the page"),
      );
    },
    saved() {
      // one batch: the code that reads the settings runs again once
      batch(() => PANEL_FIELDS.forEach(resetSetting));
      for (const f of PANEL_FIELDS) values[f.key] = getSetting(f);
      for (const c of gui.controllersRecursive()) c.updateDisplay();
      showInAddress(false);
    },
  };
  const copyButton = gui.add(actions, "copyLink").name(COPY);
  gui.add(actions, "saved").name("Back to the saved values");
  return gui;
}
