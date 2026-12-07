// The About text is Markdown (src/content/about/, issue #80), and Markdown
// gives a flat row of headings, paragraphs and lists. The page needs more:
// each heading of the first level with its text in a section, so that the
// stylesheet can number the headings, put the heading beside the text on a
// desktop, and keep it in view (src/styles/global.css, the rules .about*).
// This plugin of the Markdown pipeline makes that markup:
//
//   ## Sources          <section class="about-section" id="about-sources" …>
//   text                  <h2 class="about-heading" id="about-sources-title">Sources</h2>
//                         <div class="about-text"> text </div>
//                       </section>
//
// It also stops the build on an element that the text must not have. The
// editor of the CMS offers only the permitted formatting, but pasted text or
// an edit by hand can bring more. The site that is online then stays as it
// is.

// What the text can have. In Markdown: ## ### ####, paragraphs, - and 1.
// lists (also a list inside an item), **bold**, _italic_, [links](…) and
// line breaks.
const HEADINGS = new Set(["h2", "h3", "h4"]);
const BLOCKS = new Set([...HEADINGS, "p", "ul", "ol"]);
const INLINE = new Set(["strong", "em", "a", "br"]);
const PERMITTED =
  "headings of the levels 2 to 4, paragraphs, lists, bold, italic, links and line breaks";

const isElement = (node, name) =>
  node.type === "element" && (name == null || node.tagName === name);
const isSpace = (node) => node.type === "text" && node.value.trim() === "";
const isBlock = (node) => isElement(node) && BLOCKS.has(node.tagName);
const textOf = (node) =>
  node.type === "text"
    ? node.value
    : (node.children ?? []).map(textOf).join("");
const element = (tagName, properties, children) => ({
  type: "element",
  tagName,
  properties,
  children,
});

// "A Note on Accuracy" -> "a-note-on-accuracy"; "À propos" -> "a-propos"
const slug = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export default function rehypeAboutSections() {
  return (tree, file) => {
    // The plugin works on all Markdown of the site, and the About text is
    // the only Markdown. It does not test the path of the file: the dev
    // server gives no path when it renders a file again after a change.
    const stop = (what) => {
      throw new Error(
        `${file.path ?? "src/content/about"}: the About text has ${what}. It can have only ${PERMITTED}.`,
      );
    };
    const name = (node) =>
      node.type === "element" ? `<${node.tagName}>` : `a ${node.type}`;

    // An address (id) for each heading. All start with "about-": the text is
    // also in the map page, where a heading "About" or "Map" must not take
    // the address of another element. Astro keeps an address that is there.
    // A section takes two addresses: its own and that of its heading
    // ("-title"). "about-title" is the address of the title of the page
    // (src/components/About.astro).
    const ids = new Set(["about-title"]);
    const idOf = (node, withTitle = false) => {
      let id = `about-${slug(textOf(node)) || "section"}`;
      while (ids.has(id) || (withTitle && ids.has(`${id}-title`))) id += "-2";
      ids.add(id);
      if (withTitle) ids.add(`${id}-title`);
      return id;
    };

    // The text inside a block: text and the permitted inline elements.
    // A line break of Markdown is <br> and then a line end. The stylesheet
    // shows a line end as a break (for the breaks that the CMS writes), so
    // the line end after a <br> goes away: one break, not two.
    const inline = (children) => {
      children.forEach((node, i) => {
        if (node.type === "comment") return;
        if (node.type === "text") {
          if (i > 0 && isElement(children[i - 1], "br"))
            node.value = node.value.replace(/^\r?\n/, "");
          return;
        }
        if (!isElement(node) || !INLINE.has(node.tagName)) stop(name(node));
        inline(node.children);
      });
    };

    // A list: the stylesheet draws the signs of the items, so the list says
    // that it is a list (role). An item has its text in a paragraph, as the
    // markup of the page had it before. An item can have more paragraphs
    // and a list of its own.
    const list = (node) => {
      node.properties = {
        ...node.properties,
        role: "list",
        ...(node.tagName === "ol" && { type: "a" }),
      };
      node.children = node.children.filter((child) => !isSpace(child));
      for (const item of node.children) {
        if (!isElement(item, "li"))
          stop("a list with something that is not an item");
        const content = [];
        let run = []; // text and inline elements between two blocks
        const closeRun = () => {
          if (run.some((child) => !isSpace(child))) {
            // no line end at the two ends: it would show as an empty line
            const first = run[0];
            const last = run.at(-1);
            if (first.type === "text") first.value = first.value.trimStart();
            if (last.type === "text") last.value = last.value.trimEnd();
            inline(run);
            content.push(element("p", {}, run));
          }
          run = [];
        };
        for (const child of item.children) {
          if (!isBlock(child)) {
            run.push(child);
            continue;
          }
          closeRun();
          if (HEADINGS.has(child.tagName)) stop("a heading inside a list");
          block(child);
          content.push(child);
        }
        closeRun();
        item.children = content;
      }
    };

    const block = (node) => {
      if (!isBlock(node)) stop(name(node));
      if (node.tagName === "ul" || node.tagName === "ol") list(node);
      else inline(node.children);
    };

    const sections = [];
    let text = null; // the children of the div.about-text of the open section
    for (const node of tree.children) {
      if (isSpace(node) || node.type === "comment") continue;
      block(node);
      if (node.tagName === "h2") {
        const id = idOf(node, true);
        node.properties = {
          ...node.properties,
          className: ["about-heading"],
          id: `${id}-title`,
        };
        text = [];
        sections.push(
          element(
            "section",
            { className: ["about-section"], id, ariaLabelledBy: `${id}-title` },
            [node, element("div", { className: ["about-text"] }, text)],
          ),
        );
        continue;
      }
      if (HEADINGS.has(node.tagName))
        node.properties = { ...node.properties, id: idOf(node) };
      if (text == null) {
        // Text before the first heading: a section without a heading and
        // without a number (the stylesheet: .about-section without
        // .about-heading).
        text = [];
        sections.push(
          element("section", { className: ["about-section"] }, [
            element("div", { className: ["about-text"] }, text),
          ]),
        );
      }
      text.push(node);
    }
    tree.children = sections;
  };
}
