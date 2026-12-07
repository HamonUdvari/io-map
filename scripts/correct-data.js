#!/usr/bin/env node
// Applies our corrections to the dataset of the partners.
//
//   docs/data/io-map-v3.source.csv   the sheet as the partners sent it, cleaned by
//                                    clean-data.js. Never edit it by hand.
// + docs/data/corrections.csv        our rules. Each rule has a reason.
// = docs/data/io-map-v3.csv          the file that the site runs on
// + docs/data/corrections-report.csv each changed row with its rule and its reason,
//                                    for the partners (opens as a sheet)
// + docs/data/relations-check.csv    each link between two entries, with a test
//                                    (the "second sheet" for the partners)
//
// Usage: node scripts/correct-data.js   (make correct-data)
//    or: node scripts/correct-data.js --lenient [--summary file.json]
// The summary of each rule goes to stderr. `make data-diff` shows the plain diff.
// --lenient is for an upload of the partners (issue #77): a rule that does not
// apply to the new data is skipped and listed, and the script goes on. Without
// it, such a rule stops the script, so that we delete it.
// --summary writes the counts, the links with a defect and the skipped rules
// to a JSON file.
//
// Actions of a rule (column `action`):
//   setIdentifier  the rows that match get the identifier `newUniqueName`
//   dropRows       the rows that match go away: a second copy of the entry
//                  `newUniqueName`, which stays and must have the same years
//   addEvent       one more row for `uniqueName` in `year`, with `event` and
//                  `eventDetail` (a link to the entry before it, issue #68)
// setIdentifier and dropRows match on `uniqueName`, and on `nameEN` when the
// rule has one. addEvent matches on `uniqueName` and `year`.
//
// The script stops on a rule that matches no row. After a new delivery the
// partners may have corrected the case: then delete the rule.
import {readFileSync, writeFileSync} from "node:fs";
import {csvParse, csvFormat} from "d3-dsv";

const SOURCE = "docs/data/io-map-v3.source.csv";
const RULES = "docs/data/corrections.csv";
const OUTPUT = "docs/data/io-map-v3.csv";
const REPORT = "docs/data/corrections-report.csv";
const CHECK = "docs/data/relations-check.csv";
const ACTIONS = new Set(["setIdentifier", "dropRows", "addEvent"]);
// A relation is on the entry that follows: `eventDetail` holds the uniqueName
// of ONE entry before it. A merger of two is two rows. `absorbed`: the entry
// takes in an entry and goes on under its own identifier.
const RELATION_EVENTS = new Set(["succeeds", "splitFrom", "mergedFrom", "absorbed"]);
// free text belongs to the row of the sheet, not to its copy with the event
const FREE_TEXT = ["notesEN", "notesFR", "description"];

const fail = (message) => {
  process.stderr.write(`correct-data: ${message}\n`);
  process.exit(1);
};

const lenient = process.argv.includes("--lenient");
const summaryFile = process.argv.includes("--summary") ? process.argv[process.argv.indexOf("--summary") + 1] : null;
const skipped = [];
// A rule that does not apply to the data (the data changed, the rule did
// not). Strict: stop. Lenient: skip the rule; the caller goes to the next one.
const stale = (rule, message) => {
  if (!lenient) fail(`${rule.id}: ${message}`);
  skipped.push({id: rule.id, message});
  return true;
};

const source = csvParse(readFileSync(SOURCE, "utf8"));
const rules = csvParse(readFileSync(RULES, "utf8"));
// the sheet has no column for the detail of an event yet: it goes after `event`
const columns = source.columns.includes("eventDetail")
  ? source.columns
  : source.columns.flatMap((column) => (column === "event" ? [column, "eventDetail"] : [column]));

// "1973-1989" or "1920-1923, 1925" for a list of years
function spans(years) {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const parts = [];
  let start = sorted[0];
  let previous = sorted[0];
  for (const year of sorted.slice(1)) {
    if (year !== previous + 1) {
      parts.push([start, previous]);
      start = year;
    }
    previous = year;
  }
  parts.push([start, previous]);
  return parts.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(", ");
}

let rows = source.map((row) => ({eventDetail: "", ...row}));
const changes = [];
const summary = [];
const ids = new Set();

for (const rule of rules) {
  if (!rule.id || ids.has(rule.id)) fail(`rule id missing or used two times: ${JSON.stringify(rule.id)}`);
  ids.add(rule.id);
  if (!ACTIONS.has(rule.action)) fail(`${rule.id}: unknown action ${JSON.stringify(rule.action)}`);
  if (!rule.reason) fail(`${rule.id}: a rule needs a reason`);
  // a value in a column that the action does not read is a rule that does
  // something other than what its author thinks
  const unused = rule.action === "addEvent" ? ["nameEN", "newUniqueName"] : ["year", "event", "eventDetail"];
  for (const column of unused) if (rule[column]) fail(`${rule.id}: ${rule.action} does not use the column ${column}`);

  const change = (row, extra = {}) =>
    changes.push({
      correction: rule.id,
      action: rule.action,
      year: row.year,
      uniqueName: row.uniqueName,
      nameEN: row.nameEN,
      newUniqueName: "",
      event: "",
      eventDetail: "",
      ...extra,
      reason: rule.reason
    });

  if (rule.action === "addEvent") {
    if (!RELATION_EVENTS.has(rule.event)) fail(`${rule.id}: unknown event ${JSON.stringify(rule.event)}`);
    if (!rule.eventDetail || rule.eventDetail === rule.uniqueName) fail(`${rule.id}: addEvent needs the identifier of another entry in eventDetail`);
    if (!rows.some((row) => row.uniqueName === rule.eventDetail) && stale(rule, `no entry ${JSON.stringify(rule.eventDetail)} (eventDetail)`)) continue;
    // the partners wrote the link in their sheet: the rule would add it a second time
    const same = (row) => row.uniqueName === rule.uniqueName && row.year === rule.year && row.event === rule.event && row.eventDetail === rule.eventDetail;
    if (rows.some(same) && stale(rule, "the data has this link already. Delete the rule.")) continue;
    const ofYear = rows.filter((row) => row.uniqueName === rule.uniqueName && row.year === rule.year);
    if (ofYear.length === 0 && stale(rule, `${JSON.stringify(rule.uniqueName)} has no row in ${rule.year}. Delete the rule if the sheet is correct now.`)) continue;
    // the copy becomes the last row of the year, and the last row is the state
    // of the year on the site: it must be the same state
    const state = ofYear.at(-1);
    if (state.event === "closed" && stale(rule, `the last row of ${rule.year} closes ${JSON.stringify(rule.uniqueName)}`)) continue;
    const copy = {...state, event: rule.event, eventDetail: rule.eventDetail};
    for (const column of FREE_TEXT) copy[column] = "";
    rows.splice(rows.indexOf(state) + 1, 0, copy);
    change(copy, {event: rule.event, eventDetail: rule.eventDetail});
    summary.push(`  ${rule.id} addEvent: ${rule.year} ${JSON.stringify(rule.uniqueName)} ${rule.event} ${JSON.stringify(rule.eventDetail)}`);
    continue;
  }

  const matches = (row) =>
    row.uniqueName === rule.uniqueName && (rule.nameEN === "" || row.nameEN === rule.nameEN);
  const hit = rows.filter(matches);
  if (hit.length === 0 && stale(rule, `no row matches ${JSON.stringify(rule.uniqueName)}${rule.nameEN ? ` / ${JSON.stringify(rule.nameEN)}` : ""}. Delete the rule if the sheet is correct now.`)) continue;
  const hitYears = hit.map((row) => +row.year);

  if (rule.action === "setIdentifier") {
    if (!rule.newUniqueName) fail(`${rule.id}: setIdentifier needs newUniqueName`);
    // two sets of rows for one year under one identifier are the defect that
    // these rules repair: a rule must not make a new one
    const taken = new Set(rows.filter((row) => row.uniqueName === rule.newUniqueName).map((row) => +row.year));
    const clash = [...new Set(hitYears)].filter((year) => taken.has(year));
    if (clash.length > 0 && stale(rule, `${JSON.stringify(rule.newUniqueName)} has rows for ${spans(clash)} already`)) continue;
  }

  if (rule.action === "dropRows") {
    // The rows are a second copy of the entry `newUniqueName`. That entry
    // must be there for each of the years. Without this test, the rule takes
    // the entity off the site when the partners delete the other copy.
    if (!rule.newUniqueName) fail(`${rule.id}: dropRows needs the entry that stays in newUniqueName`);
    const kept = new Set(rows.filter((row) => row.uniqueName === rule.newUniqueName && !hit.includes(row)).map((row) => +row.year));
    const missing = [...new Set(hitYears)].filter((year) => !kept.has(year));
    if (missing.length > 0 && stale(rule, `the entry that stays, ${JSON.stringify(rule.newUniqueName)}, has no row for ${spans(missing)}`)) continue;
  }

  // a typing error in newUniqueName makes a new entry: the summary shows it
  const isNew = !rows.some((row) => row.uniqueName === rule.newUniqueName && !hit.includes(row));
  for (const row of hit) change(row, {newUniqueName: rule.newUniqueName});
  if (rule.action === "setIdentifier") for (const row of hit) row.uniqueName = rule.newUniqueName;
  if (rule.action === "dropRows") rows = rows.filter((row) => !hit.includes(row));
  // A rule for the whole identifier: the links to it go to the new identifier,
  // or to the entry that stays. Without this, a link in the sheet to the old
  // identifier has no entry, and the site leaves it out. (A rule with a name
  // moves only a part of the rows. The old identifier is still an entry, so
  // its links stay.)
  if (rule.nameEN === "") {
    for (const row of rows) {
      if (row.eventDetail !== rule.uniqueName) continue;
      row.eventDetail = rule.newUniqueName;
      change(row, {eventDetail: rule.newUniqueName});
    }
  }

  const target =
    rule.action === "setIdentifier"
      ? ` -> ${JSON.stringify(rule.newUniqueName)}${isNew ? " (new entry)" : ""}`
      : `, a copy of ${JSON.stringify(rule.newUniqueName)}`;
  summary.push(`  ${rule.id} ${rule.action}: ${hit.length} rows (${spans(hitYears)}) of ${JSON.stringify(rule.uniqueName)}${target}`);
}

// The list of the links, from the result: it also reads the relation events
// that the partners write in their sheet. A defect here does not stop the
// step: the site leaves a link without an entry out, and the partners see it.
const yearsOf = new Map();
for (const row of rows) {
  if (!yearsOf.has(row.uniqueName)) yearsOf.set(row.uniqueName, []);
  yearsOf.get(row.uniqueName).push(+row.year);
}
const relations = rows.filter((row) => RELATION_EVENTS.has(row.event));
const eventsOf = new Map();
for (const row of relations) {
  const key = `${row.uniqueName}\n${row.year}`;
  if (!eventsOf.has(key)) eventsOf.set(key, new Set());
  eventsOf.get(key).add(row.event);
}
const copies = new Map();
for (const row of relations) {
  const key = [row.uniqueName, row.year, row.event, row.eventDetail].join("\n");
  copies.set(key, (copies.get(key) ?? 0) + 1);
}
const check = relations.map((row) => {
  const problems = [];
  if (copies.get([row.uniqueName, row.year, row.event, row.eventDetail].join("\n")) > 1) problems.push("the same link two times");
  if (!row.eventDetail) problems.push("no identifier in eventDetail");
  else if (!yearsOf.has(row.eventDetail)) problems.push("the identifier in eventDetail does not exist");
  else if (row.eventDetail === row.uniqueName) problems.push("the entry names itself");
  if (eventsOf.get(`${row.uniqueName}\n${row.year}`).size > 1) problems.push("two different relation events for this entry and year");
  return {
    year: row.year,
    uniqueName: row.uniqueName,
    event: row.event,
    eventDetail: row.eventDetail,
    yearsOfTheEntry: spans(yearsOf.get(row.uniqueName)),
    yearsOfTheEntryBefore: yearsOf.has(row.eventDetail) ? spans(yearsOf.get(row.eventDetail)) : "",
    check: problems.length === 0 ? "ok" : problems.join("; ")
  };
});

writeFileSync(OUTPUT, csvFormat(rows, columns) + "\n");
writeFileSync(REPORT, csvFormat(changes, ["correction", "action", "year", "uniqueName", "nameEN", "newUniqueName", "event", "eventDetail", "reason"]) + "\n");
writeFileSync(CHECK, csvFormat(check, ["year", "uniqueName", "event", "eventDetail", "yearsOfTheEntry", "yearsOfTheEntryBefore", "check"]) + "\n");

const count = (list) => new Set(list.map((row) => row.uniqueName)).size;
const notOk = check.filter((line) => line.check !== "ok");
process.stderr.write(
  [
    `correct-data: ${source.length} rows -> ${rows.length} rows, ${rules.length} rules, ${changes.length} rows changed or added`,
    `  organisations (uniqueName): ${count(source)} -> ${count(rows)}`,
    `  links between entries: ${check.length}, with a defect: ${notOk.length}`,
    ...notOk.map((line) => `  link ${line.year} ${JSON.stringify(line.uniqueName)} ${line.event} ${JSON.stringify(line.eventDetail)}: ${line.check}`),
    ...summary,
    ...skipped.map((rule) => `  SKIPPED ${rule.id}: ${rule.message}`),
    ""
  ].join("\n")
);
if (summaryFile != null)
  writeFileSync(
    summaryFile,
    JSON.stringify({rows: rows.length, organisations: count(rows), rules: rules.length, changes: changes.length, linksWithDefect: notOk.length, links: notOk.map(({year, uniqueName, event, eventDetail, check}) => ({year, uniqueName, event, eventDetail, check})), skipped}, null, 2) + "\n"
  );
