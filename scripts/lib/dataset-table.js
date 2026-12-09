// The rules for the table of the dataset: its columns, how a cell is cleaned,
// and the defects that refuse a file.
//
// Two programs load this file, so the check before a save in the CMS and the
// check of the workflow use the same rules:
// - the scripts of the data pipeline (clean-data.js, process-upload.js), in Node;
// - the field "Excel file" of the CMS (public/admin/dataset-field.js), in the
//   browser. The page src/pages/admin/dataset-table.js.js serves this file.
// For that reason this file has no import, and uses no interface that only
// Node or only a browser has.

// The CMS saves the workbook under this name in docs/data/upload/, whatever
// the name of the file was.
export const WORKBOOK_NAME = "dataset.xlsx";

// The sheet with the data has this name. A workbook with one sheet can have
// another name for it.
const SHEET = "ALL";

/**
 * The sheet to read.
 * @param {string[]} names the names of the sheets of the workbook
 * @returns {{sheet: string, problem: null} | {sheet: null, problem: string}}
 */
export function sheetChoice(names) {
  if (names.includes(SHEET)) return {sheet: SHEET, problem: null};
  if (names.length === 1) return {sheet: names[0], problem: null};
  return {sheet: null, problem: `The workbook has ${names.length} sheets (${names.join(", ")}), and none has the name ${SHEET}. Give the name ${SHEET} to the sheet with the data.`};
}

// Explicit allowlist (input header → output header). Cells in any other column
// are dropped and listed in the report.
export const COLUMNS = new Map([
  ["year", "year"],
  ["filterCategory", "filterCategory"],
  ["filterRegion", "filterRegion"],
  ["filterAffiliation", "filterAffiliation"],
  ["filterIOType", "filterIOType"],
  ["uniqueName", "uniqueName"],
  ["nameEN", "nameEN"],
  ["nameFR", "nameFR"],
  ["addressOSM", "addressOSM"],
  ["addressInfoboxDisplay", "addressInfoboxDisplay"],
  ["location/building", "locationBuilding"],
  ["city", "city"],
  ["country", "country"],
  ["representativeName", "representativeName"],
  ["event", "event"],
  ["eventDetail", "eventDetail"],
  ["notesEN", "notesEN"],
  ["notesFR", "notesFR"],
  ["description", "description"]
]);

// Columns that the sheet can lack. The output has them, empty: the corrections
// (correct-data.js) fill `eventDetail`, and a plain diff of the two files stays
// readable.
const OPTIONAL = new Set(["eventDetail"]);

// Free-text columns keep their inner line breaks; every other column is one line.
const MULTILINE = new Set(["notesEN", "notesFR", "description"]);

// Normalization maps; keys are lowercased + trimmed input values.
const EVENTS = new Map([
  ["addresschange", "addressChange"],
  ["address change", "addressChange"],
  ["namechange", "nameChange"],
  ["representativechange", "representativeChange"],
  ["closed", "closed"],
  ["established", "established"],
  ["reopened", "reopened"],
  ["informationunavailable", "informationUnavailable"],
  // a link to the entry before this one; `eventDetail` holds its uniqueName
  ["succeeds", "succeeds"],
  ["splitfrom", "splitFrom"],
  ["mergedfrom", "mergedFrom"],
  ["absorbed", "absorbed"],
  ["nochange", ""]
]);

const CATEGORIES = new Map([
  ["permanent representation", "Permanent Representation"],
  ["international organisation", "International Organisation"],
  ["non-governmental organisation", "Non-governmental Organisation"],
  ["special category", "Special Category"]
]);

const IO_TYPES = new Map([
  ["un system", "UN System"],
  ["un-related", "UN-related"],
  ["special status", "Special Status"],
  ["mixed", "Mixed"]
]);

// The sheet writes this placeholder where an address is unknown; it is not an address.
const NO_ADDRESS = "informationunavailable";

// An upload with fewer rows or organisations than this part of the last
// accepted file is not the whole dataset (a filtered sheet, for example).
const SMALLEST_PART = 0.9;

const number = (n) => n.toLocaleString("en-GB");
const quoted = (value) => JSON.stringify(value);

// The reasons of a refusal say where the defect is: the row numbers of the
// sheet, as the spreadsheet program shows them. One sentence lists no more
// rows or values than this.
const MOST_LISTED = 10;
const andMore = (count, what) => (count > MOST_LISTED ? ` and ${number(count - MOST_LISTED)} more${what}` : "");
/** "row 12" or "rows 12, 48 and 3 more" */
const rowList = (rows) =>
  rows.length === 1 ? `row ${rows[0]}` : `rows ${rows.slice(0, MOST_LISTED).join(", ")}${andMore(rows.length, "")}`;

/**
 * The years between the first and the last year of `years` that are not in
 * `years`. The list also has the two ends, as `first` and `last`.
 * @param {number[]} years
 * @returns {number[] & {first: number, last: number}}
 */
export function yearsWithNoRow(years) {
  const present = new Set(years);
  let first = Infinity;
  let last = -Infinity;
  for (const year of present) {
    if (year < first) first = year;
    if (year > last) last = year;
  }
  const empty = [];
  for (let year = first; year <= last; year++) if (!present.has(year)) empty.push(year);
  return Object.assign(empty, {first, last});
}

// The columns with a fixed list of values: a value out of the list refuses
// the file. An empty value in a list is "no value": the sheet writes it as
// noChange.
const possibleValues = (map) => [...new Set(map.values())].map((value) => value || "noChange").join(", ");

const clean = (value, column) =>
  MULTILINE.has(column)
    ? (value ?? "").trim()
    : (value ?? "").replace(/\s+/g, " ").trim();

/**
 * Cleans the table of the sheet. The result is the sheet as the partners
 * sent it: our corrections are a second step (correct-data.js).
 * @param {{columns: string[], rows: Record<string, string | undefined>[]}} raw
 *   the names of the first row, and one object for each row after it
 * @param {{thisYear: number}} context
 * @returns {{stop: string} | {stop: null, rows: Record<string, string>[], summary: string[], report: string[], problems: string[]}}
 *   stop: the table cannot be used, with the reason. If not: the clean rows,
 *   the figures of the cleaning, each thing that it changed or could not
 *   resolve, and the defects that refuse the file (sentences for the person
 *   who made the upload; an empty list is "no defect").
 */
export function cleanTable(raw, {thisYear}) {
  // The result of the cleaning has the column locationBuilding. A person who
  // gives such a file back has that name.
  const renamed = !raw.columns.includes("location/building") && raw.columns.includes("locationBuilding");
  const columns = raw.columns.map((column) => (renamed && column === "locationBuilding" ? "location/building" : column));
  const cell = (row, column) => row[renamed && column === "location/building" ? "locationBuilding" : column];

  const missing = [...COLUMNS.keys()].filter((column) => !columns.includes(column) && !OPTIONAL.has(column));
  // Most names are not there: the first row is not the row of the names.
  if (missing.length > 5)
    return {stop: `The first row of the sheet does not have the column names of the dataset (${missing.slice(0, 3).join(", ")}, …). The column names must be in row 1.`};
  if (missing.length > 0) {
    // a name with other capitals or with a space at its end: say what the sheet has
    const names = missing.map((column) => {
      const near = columns.find((name) => name.trim().toLowerCase() === column.toLowerCase());
      return near == null ? quoted(column) : `${quoted(column)} (the sheet has ${quoted(near)})`;
    });
    const one = missing.length === 1;
    return {stop: `${one ? "This column name is" : "These column names are"} not in row 1 of the sheet: ${names.join(", ")}. The site needs ${one ? "this column" : "each of these columns"}, with this exact spelling.`};
  }

  const report = [];
  const note = (line) => report.push(line);
  const unmapped = new Map();
  // for the reasons of a refusal: the rows of each defect
  const unknown = new Map(); // column -> value -> rows
  const noYear = [];
  const noName = [];
  const wrongYear = [];
  function normalize(map, value, column, sheetRow) {
    const key = value.toLowerCase();
    if (!key) return "";
    if (map.has(key)) return map.get(key);
    const id = `${column}: ${JSON.stringify(value)}`;
    unmapped.set(id, (unmapped.get(id) ?? 0) + 1);
    if (!unknown.has(column)) unknown.set(column, new Map());
    const rowsOfValue = unknown.get(column);
    if (!rowsOfValue.has(value)) rowsOfValue.set(value, []);
    rowsOfValue.get(value).push(sheetRow);
    return value;
  }

  const extraColumns = columns.filter((c) => !COLUMNS.has(c));
  const rows = [];
  const seen = new Set();
  let blank = 0;
  let duplicates = 0;
  let respaced = 0;
  let recased = 0;
  let placeholderAddresses = 0;

  raw.rows.forEach((row, i) => {
    const sheetRow = i + 2; // 1-based, after the header row
    for (const column of extraColumns) {
      const value = (cell(row, column) ?? "").trim();
      if (value) note(`stray cell: row ${sheetRow}, column ${JSON.stringify(column)}: ${JSON.stringify(value)} (${clean(row.uniqueName, "uniqueName")}, ${parseInt(row.year)})`);
    }

    const out = {};
    for (const [from, to] of COLUMNS) {
      out[to] = clean(cell(row, from), to);
      if (!MULTILINE.has(to) && out[to] !== (cell(row, from) ?? "")) respaced++;
    }
    if (Object.values(out).every((v) => v === "")) return void blank++;

    const yearText = out.year;
    out.year = out.year ? String(parseInt(out.year)) : ""; // in2csv emits floats (1936.0)
    if (!out.year || !out.uniqueName) note(`incomplete row ${sheetRow}: year ${JSON.stringify(out.year)}, uniqueName ${JSON.stringify(out.uniqueName)} (kept)`);
    if (!out.year) noYear.push(sheetRow);
    else if (!/^\d{4}$/.test(out.year) || +out.year < 1900 || +out.year > thisYear + 1) wrongYear.push({row: sheetRow, text: yearText.replace(/\.0+$/, "")}); // the cell as the person wrote it
    if (!out.uniqueName) noName.push(sheetRow);

    const event = normalize(EVENTS, out.event, "event", sheetRow);
    if (event !== out.event) recased++;
    out.event = event;
    out.filterCategory = normalize(CATEGORIES, out.filterCategory, "filterCategory", sheetRow);
    out.filterIOType = normalize(IO_TYPES, out.filterIOType, "filterIOType", sheetRow);

    if (out.addressOSM.toLowerCase() === NO_ADDRESS) {
      out.addressOSM = "";
      placeholderAddresses++;
    }

    const signature = JSON.stringify(Object.values(out));
    if (seen.has(signature)) return void duplicates++;
    seen.add(signature);
    rows.push(out);
  });

  // uniqueName is the identifier: spellings that differ only by letter case are one
  // organisation. The most frequent spelling wins (first seen on a tie).
  const spellings = new Map();
  for (const row of rows) {
    const key = row.uniqueName.toLowerCase();
    if (!spellings.has(key)) spellings.set(key, new Map());
    const counts = spellings.get(key);
    counts.set(row.uniqueName, (counts.get(row.uniqueName) ?? 0) + 1);
  }
  const canonical = new Map();
  for (const [key, counts] of spellings) {
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    canonical.set(key, ranked[0][0]);
    if (ranked.length > 1) note(`uniqueName merged by letter case: ${ranked.map(([name, n]) => `${JSON.stringify(name)} (${n} rows)`).join(" + ")} -> ${JSON.stringify(ranked[0][0])}`);
  }
  for (const row of rows) row.uniqueName = canonical.get(row.uniqueName.toLowerCase());

  for (const [id, count] of unmapped) note(`unmapped value kept as-is: ${id} (${count} rows)`);

  const years = rows.map((d) => +d.year).filter(Boolean);
  const organisations = new Set(rows.map((d) => d.uniqueName));
  const summary = [
    `clean-data: ${raw.rows.length} input rows -> ${rows.length} rows`,
    `  organisations (uniqueName): ${organisations.size}`,
    `  years: ${Math.min(...years)}-${Math.max(...years)}`,
    `  dropped: ${blank} blank rows, ${duplicates} exact duplicate rows`,
    `  cells with stray or repeated spaces fixed: ${respaced}`,
    `  event values with a corrected spelling: ${recased}`,
    `  addressOSM placeholders ("informationUnavailable") emptied: ${placeholderAddresses}`,
    `  columns ignored: ${extraColumns.length ? extraColumns.join(", ") : "none"}`
  ];

  const problems = [];
  for (const [column, map] of [["event", EVENTS], ["filterCategory", CATEGORIES]]) {
    const values = [...(unknown.get(column) ?? [])];
    if (values.length === 0) continue;
    const list = values.slice(0, MOST_LISTED).map(([value, rowsOfValue]) => `${quoted(value)} (${rowList(rowsOfValue)})`);
    problems.push(`The column ${column} has ${values.length === 1 ? "a value" : "values"} that the site does not know: ${list.join(", ")}${andMore(values.length, " values")}. The possible values are: ${possibleValues(map)}.`);
  }
  if (noYear.length > 0) problems.push(`Each row needs a year. It is not there in ${rowList(noYear)}.`);
  if (noName.length > 0) problems.push(`Each row needs a uniqueName. It is not there in ${rowList(noName)}.`);
  if (wrongYear.length > 0)
    problems.push(`The year is not possible in ${wrongYear.slice(0, MOST_LISTED).map(({row, text}) => `row ${row} (${quoted(text)})`).join(", ")}${andMore(wrongYear.length, " rows")}. A year is a number from 1900 to ${thisYear + 1}.`);
  // The year slider of the site goes from the first to the last year of the
  // data (src/lib/orgs.js, yearRange). A year between them with no row is a
  // year with nothing in it. One row with a wrong year (1902 for 1920) makes
  // the slider long, and gives such years too: the file is refused in the
  // two cases. The test counts rows: a year that has only `closed` rows
  // passes, and shows an empty map.
  const emptyYears = yearsWithNoRow(years.filter((year) => year >= 1900 && year <= thisYear + 1));
  if (emptyYears.length > 0)
    problems.push(`The sheet has no row for the ${emptyYears.length === 1 ? "year" : "years"} ${emptyYears.slice(0, MOST_LISTED).join(", ")}${andMore(emptyYears.length, " years")}. The year slider of the site goes from the first year of the sheet (${emptyYears.first}) to its last year (${emptyYears.last}), and each year between them needs a row. If ${emptyYears.first} or ${emptyYears.last} is not correct, correct the year of that row.`);
  return {stop: null, rows, summary, report, problems};
}

/** @param {{uniqueName: string}[]} rows */
export const countsOf = (rows) => ({rows: rows.length, organisations: new Set(rows.map((row) => row.uniqueName)).size});

/**
 * A defect that refuses the file: much fewer rows or organisations than the
 * data that the site has.
 * @param {{rows: number, organisations: number}} now
 * @param {{rows: number, organisations: number}} then
 * @returns {string[]} sentences for the person who made the upload
 */
export function sizeProblems(now, then) {
  return ["rows", "organisations"]
    .filter((what) => now[what] < then[what] * SMALLEST_PART)
    .map((what) => `The sheet has ${number(now[what])} ${what}. The data of the site has ${number(then[what])}. This looks like a part of the dataset only: give the workbook with the full dataset.`);
}

/**
 * All the defects that the table alone shows. This is the check of the CMS
 * before a save. The workflow makes the same checks, and more after them:
 * our corrections, the links between entries, the positions of new addresses
 * and a build of the site.
 * @param {{columns: string[], rows: Record<string, string | undefined>[]}} raw
 * @param {{previous: {rows: number, organisations: number}, thisYear: number}} context
 *   previous: the figures of the data that the site has now
 * @returns {{problems: string[], rows: number, organisations: number, firstYear: number, lastYear: number}}
 */
export function checkTable(raw, {previous, thisYear}) {
  const result = cleanTable(raw, {thisYear});
  if (result.stop) return {problems: [result.stop], rows: 0, organisations: 0, firstYear: NaN, lastYear: NaN};
  const counts = countsOf(result.rows);
  const years = result.rows.map((row) => +row.year).filter(Boolean);
  return {
    problems: [...result.problems, ...sizeProblems(counts, previous)],
    ...counts,
    firstYear: Math.min(...years),
    lastYear: Math.max(...years)
  };
}
