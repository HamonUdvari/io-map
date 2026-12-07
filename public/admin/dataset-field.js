// The field "Excel file" of the entry "Dataset" of the CMS (issue #77).
//
// The partners choose their Excel workbook. The field reads it in the
// browser and checks its table with the rules of the data pipeline
// (dataset-table.js). A file with a defect cannot be saved. A file that
// passes is saved as docs/data/upload/dataset.xlsx, and the workflow
// .github/workflows/dataset.yml makes the full check and publishes it.
//
// This file is plain JavaScript for the browser: the CMS page is a static
// page, with no build step. `html` is the template function that the CMS
// gives (HTM): https://sveltiacms.app/docs/api#using-htm
import { WORKBOOK_NAME, checkTable, sheetChoice } from "./dataset-table.js";

// The reader for Excel files: officeparser, the one that io-bio uses, in the
// same version. It loads only when a person chooses a file. The browser
// refuses the script if it is not this exact file (integrity).
// The newer versions are eight times as large: do not change the version
// without a look at the size.
const READER = {
  src: "https://unpkg.com/officeparser@6.1.1/dist/officeparser.browser.iife.js",
  integrity:
    "sha384-FAc7EELlXwvb183i2XvWCcT43LKj88uDDZkvrcaBaHbEw6DOlKewrSkQfaT/kUMo",
};

let reader;
const loadReader = () =>
  (reader ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), {
      src: READER.src,
      integrity: READER.integrity,
      crossOrigin: "anonymous",
    });
    script.onload = () => resolve(window.officeParser);
    script.onerror = () => {
      reader = undefined; // the next file tries again
      reject(new Error("the reader for Excel files did not load"));
    };
    document.head.append(script);
  }));

// The file is not a workbook: a defect of the file, not of the reader.
class NotWorkbook extends Error {}

/**
 * The sheets of a workbook.
 * @param {File} file
 * @returns {Promise<{name: string, node: object}[]>}
 */
async function readSheets(file) {
  const bytes = await file.arrayBuffer();
  // A workbook (.xlsx) is a zip file, and a zip file starts with "PK". The
  // reader also knows other kinds of files: they must not get to it.
  const start = new Uint8Array(bytes.slice(0, 2));
  if (start[0] !== 0x50 || start[1] !== 0x4b) throw new NotWorkbook();
  const { parseOffice } = await loadReader();
  const document = await parseOffice(bytes);
  if (document.type !== "xlsx") throw new NotWorkbook();
  return document.content
    .filter((node) => node.type === "sheet")
    .map((node) => ({ name: node.metadata?.sheetName ?? "", node }));
}

// The name of a column whose first cell is empty: its letter, as in2csv
// gives it (the program that reads the workbook in the workflow).
const letterName = (index) =>
  "abcdefghijklmnopqrstuvwxyz"[index % 26].repeat(Math.floor(index / 26) + 1);

/**
 * The table of a sheet: the names of the first row, and one object for each
 * row after it. The reader gives only the cells that have a value, each with
 * its row and its column.
 * @param {object} sheet a sheet of the reader
 * @returns {{columns: string[], rows: Record<string, string | undefined>[]}}
 */
function tableOf(sheet) {
  const grid = [];
  let width = 0;
  for (const row of sheet.children ?? [])
    for (const cell of row.children ?? []) {
      const { row: r, col: c } = cell.metadata ?? {};
      if (r == null || c == null) continue;
      (grid[r] ??= [])[c] = cell.text ?? "";
      width = Math.max(width, c + 1);
    }
  const header = grid[0] ?? [];
  const columns = [];
  for (let c = 0; c < width; c++) {
    const name = header[c] || letterName(c);
    // a name that the row has two times: the second one gets a number
    let unique = name;
    for (let n = 2; columns.includes(unique); n++) unique = `${name}_${n}`;
    columns.push(unique);
  }
  const rows = [];
  for (let r = 1; r < grid.length; r++) {
    const cells = grid[r] ?? [];
    rows.push(Object.fromEntries(columns.map((name, c) => [name, cells[c]])));
  }
  return { columns, rows };
}

const number = (n) => n.toLocaleString("en-GB");
const figures = ({ rows, organisations, firstYear, lastYear }) =>
  `${number(rows)} rows, ${number(organisations)} organisations, ${firstYear} to ${lastYear}`;
// the time of a save, as "2026-12-07 14:03 UTC"
const now = () =>
  `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;

// What comes after a save. The CMS does not show the result of the full
// check: the data changes rarely, and the site team sees a refusal (the run
// of the workflow is red).
const AFTER_SAVE =
  "The site then makes its full check, and shows the new data after about ten minutes. If the site does not show it, tell the site team.";

/**
 * Reads and checks a file.
 * @param {File} file
 * @param {{rows: number, organisations: number}} previous the figures of the
 *   data that the site has now
 * @returns {Promise<{step: "accepted" | "refused" | "unread", text: string, problems: string[], figures?: object}>}
 *   unread: the browser could not make the check. The file can be saved: the
 *   workflow checks it.
 */
async function checkFile(file, previous) {
  const refused = (text, problems = []) => ({
    step: "refused",
    text,
    problems,
  });
  const notWorkbook = refused(
    "It is not an Excel workbook (.xlsx). In Excel, save the file as “Excel Workbook (.xlsx)”, and choose it again.",
  );
  if (!file.name.toLowerCase().endsWith(".xlsx")) return notWorkbook;
  const again = "Correct the workbook in Excel, and choose it again.";
  try {
    const sheets = await readSheets(file);
    const { sheet, problem } = sheetChoice(sheets.map(({ name }) => name));
    if (problem) return refused(again, [problem]);
    const result = checkTable(
      tableOf(sheets.find(({ name }) => name === sheet).node),
      {
        previous,
        thisYear: new Date().getFullYear(),
      },
    );
    if (result.problems.length > 0) return refused(again, result.problems);
    return {
      step: "accepted",
      problems: [],
      figures: result,
      text: `It has ${figures(result)}. Select Save to send it. ${AFTER_SAVE}`,
    };
  } catch (error) {
    if (error instanceof NotWorkbook) return notWorkbook;
    // The reader did not load, or the reader or the check stopped on this
    // file: not a defect that the person can correct.
    console.error(error);
    return {
      step: "unread",
      problems: [],
      text: `The browser could not read it (${error.message}). You can save it. ${AFTER_SAVE}`,
    };
  }
}

/**
 * Gives a file of the repository to the person, as a download.
 * @param {{toBase64: () => Promise<string>}} asset the file, from the CMS.
 *   The CMS reads it from the repository with the sign-in of the person.
 * @param {string} name the name for the downloaded file
 */
async function download(asset, name) {
  const bytes = Uint8Array.from(atob(await asset.toBase64()), (c) =>
    c.charCodeAt(0),
  );
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  }).click();
  // the browser has started the download when this runs
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// The look of the message for each result, in the colours that the CMS has
// for its own messages (they follow its light and its dark theme).
const LOOKS = {
  refused: "error",
  accepted: "success",
  unread: "warning",
  reading: "info",
};
const boxStyle = (step) => {
  const look = LOOKS[step];
  return [
    "margin: 0",
    "padding: 0.75em 1em",
    "border-radius: 4px",
    "border: 1px solid",
    "border-inline-start-width: 4px",
    `border-color: var(--sui-${look}-border-color, currentColor)`,
    `background-color: var(--sui-${look}-background-color, transparent)`,
    `color: var(--sui-${look}-foreground-color, inherit)`,
  ].join("; ");
};
// The CMS takes the look away from a plain button: give it one.
const BUTTON_STYLE =
  "font: inherit; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: 4px; padding: 0.35em 0.9em; cursor: pointer;";
const HEADINGS = {
  refused: "This file cannot be saved.",
  accepted: "This file passed the first check.",
  unread: "This file was not checked here.",
};

/**
 * The control of the field. Its value is an object: the path of the saved
 * workbook, the name that the file had, the time, and the figures of the
 * check (not there when the browser could not make the check).
 */
function DatasetControl({
  value,
  field,
  forID,
  onChange,
  addFile,
  getAsset,
  ref,
}) {
  const { useImperativeHandle, useRef, useState } = window.CMS.React;
  const [state, setState] = useState({ step: "idle", text: "", problems: [] });
  // the download of the saved workbook: "", "busy", or the text of a failure
  const [downloadState, setDownloadState] = useState("");
  // the value that the entry had when it opened: the file that was saved last
  const opened = useRef(value);
  // the check that runs or ran last; a save waits for it
  const check = useRef(null);
  // the file that the person chose last: an older check must not win
  const chosen = useRef(null);

  useImperativeHandle(
    ref,
    () => ({
      // The CMS asks this when the value changes, and a save waits for the
      // answer.
      isValid: () => check.current ?? true,
    }),
    [],
  );

  const choose = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    chosen.current = file;
    setState({ step: "reading", text: `Reading ${file.name}…`, problems: [] });
    const previous = field.get("current")?.toJS?.() ?? {
      rows: 0,
      organisations: 0,
    };
    check.current = checkFile(file, previous).then(async (result) => {
      if (chosen.current !== file) return check.current;
      let url;
      if (result.step !== "refused") {
        // The CMS saves the file with the entry, under the fixed name, in
        // place of the file that is there.
        try {
          url = await addFile(file, { name: WORKBOOK_NAME, replace: true });
        } catch (error) {
          console.error(error);
          result = {
            step: "refused",
            problems: [],
            text: `The CMS cannot take this file: ${error.message}`,
          };
        }
      }
      if (url) {
        const { figures } = result;
        onChange({
          file: url,
          name: file.name,
          date: now(),
          ...(figures && {
            rows: figures.rows,
            organisations: figures.organisations,
            years: `${figures.firstYear} to ${figures.lastYear}`,
          }),
        });
      } else {
        // Refused: the entry goes back to the file that was saved last. So
        // a good file that the person chose before this one is not saved in
        // its place, and the entry has nothing to save.
        onChange(opened.current);
      }
      setState(result);
      return url
        ? true
        : {
            error: {
              message:
                "The chosen file has defects: see the list in the field.",
            },
          };
    });
    // An error in the steps above must not leave the field at "Reading …".
    check.current = check.current.catch((error) => {
      console.error(error);
      const text = `The field stopped on this file (${error.message}). Tell the site team.`;
      if (chosen.current === file)
        setState({ step: "refused", text, problems: [] });
      return { error: { message: text } };
    });
  };

  const saved = opened.current?.toJS?.() ?? opened.current;
  const savedText =
    saved?.name &&
    `The file that was saved here last: ${saved.name}, ${saved.date}` +
      (saved.rows
        ? ` (${number(saved.rows)} rows, ${number(saved.organisations)} organisations, ${saved.years}).`
        : ".");
  const downloadSaved = async () => {
    setDownloadState("busy");
    try {
      const asset = getAsset(saved.file);
      if (!asset) throw new Error("the CMS does not find the file");
      await download(asset, saved.name);
      setDownloadState("");
    } catch (error) {
      console.error(error);
      setDownloadState(`The download did not work (${error.message}).`);
    }
  };
  const refused = state.step === "refused";
  // The message is a live region: a screen reader says the result and its
  // reasons when they come. It is in the page from the start, empty.
  return html`
    <div style="display: grid; gap: 0.75em;">
      <input
        id=${forID}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        aria-invalid=${refused ? "true" : "false"}
        aria-describedby="${forID}-status"
        onChange=${choose}
      />
      <div id="${forID}-status" role="status">
        ${
          state.step !== "idle" &&
          html`<div style=${boxStyle(state.step)}>
            <p style="margin: 0;">
              ${HEADINGS[state.step] && html`<strong>${HEADINGS[state.step]} </strong>`}${state.text}
            </p>
            ${
              state.problems.length > 0 &&
              html`<ul
                style="margin: 0.5em 0 0; padding-inline-start: 1.25em; display: grid; gap: 0.35em;"
              >
                ${state.problems.map((problem) => html`<li key=${problem}>${problem}</li>`)}
              </ul>`
            }
          </div>`
        }
      </div>
      ${
        savedText &&
        html`<div style="display: grid; gap: 0.5em; justify-items: start;">
          <p style="margin: 0;">${savedText}</p>
          <button
            type="button"
            style=${BUTTON_STYLE}
            disabled=${downloadState === "busy"}
            onClick=${downloadSaved}
          >
            ${downloadState === "busy" ? "Preparing the download…" : "Download this file"}
          </button>
          ${downloadState !== "" && downloadState !== "busy" && html`<p role="alert" style="margin: 0;">${downloadState}</p>`}
        </div>`
      }
    </div>
  `;
}

/** @param {object} CMS the CMS object of the page */
export function registerDatasetField(CMS) {
  CMS.registerFieldType("dataset-upload", DatasetControl);
}
