import "../src/styles/global.css";
import { settingsCss } from "../src/lib/settings-css.js";

// The category colours and the look of a marker are settings. The pages write
// them as CSS custom properties (src/components/Head.astro); the stories get
// the same rule here.
const style = document.createElement("style");
style.textContent = settingsCss();
document.head.append(style);

export default {
  parameters: {
    backgrounds: {
      options: {
        surface: { name: "Surface", value: "#5b5b5b" },
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: "surface" },
  },
};
