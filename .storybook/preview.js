import "../src/styles/global.css";
import { settingsCss } from "../src/lib/settings-css.js";
import { setLocale } from "../src/lib/settings.js";
import {
  locale,
  LOCALES,
  LOCALE_NAMES,
  DEFAULT_LOCALE,
} from "../src/lib/locale.js";
import { storyShown } from "../src/components/stories-site.ts";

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
    locale: DEFAULT_LOCALE,
  },
  // The language of the words (issue #76): a switch in the toolbar. On the
  // site the language is the one of the page; here the stories change it
  // while they are open.
  globalTypes: {
    locale: {
      description: "Language of the words",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: LOCALES.map((value) => ({ value, title: LOCALE_NAMES[value] })),
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (story, context) => {
      // Only when the switch changed. peek() reads the language without a
      // subscription: a change of the settings during a render must not start
      // the render again.
      if (locale.peek() !== context.globals.locale) {
        document.documentElement.lang = context.globals.locale;
        setLocale(context.globals.locale);
      }
      // the stories of the islands share the state of the site: a story that
      // follows one of them starts with the start values
      storyShown(context.id);
      return story();
    },
  ],
};
