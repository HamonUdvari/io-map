#!/usr/bin/env node
// Applies our corrections to the dataset of the partners.
//
//   docs/data/io-map-v3.source.csv   the sheet as the partners sent it, cleaned by
//                                    clean-data.js. Never edit it by hand.
// + docs/data/corrections.csv        our rules. Each rule has a reason.
// = docs/data/io-map-v3.csv          the file that the site runs on
// + docs/data/corrections-report.csv each changed row with its rule and its reason,
//                                    for the partners (opens as a sheet)
//
// Usage: node scripts/correct-data.js   (make correct-data)
// The summary of each rule goes to stderr. `make data-diff` shows the plain diff.
//
// Actions of a rule (column `action`):
//   setIdentifier  the rows that match get the identifier `newUniqueName`
//   dropRows       the rows that match go away: a second copy of the entry
//                  `newUniqueName`, which stays and must have the same years
// A rule matches on `uniqueName`, and on `nameEN` when the rule has one.
//
// The script stops on a rule that matches no row. After a new delivery the
// partners may have corrected the case: then delete the rule.
import {readFileSync, writeFileSync} from "node:fs";
import {csvParse, csvFormat} from "d3-dsv";

const SOURCE = "docs/data/io-map-v3.source.csv";
const RULES = "docs/data/corrections.csv";
const OUTPUT = "docs/data/io-map-v3.csv";
const REPORT = "docs/data/corrections-report.csv";
const ACTIONS = new Set(["setIdentifier", "dropRows"]);

const fail = (message) => {
  process.stderr.write(`correct-data: ${message}\n`);
  process.exit(1);
};

const source = csvParse(readFileSync(SOURCE, "utf8"));
const rules = csvParse(readFileSync(RULES, "utf8"));
const columns = source.columns;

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

let rows = source.map((row) => ({...row}));
const changes = [];
const summary = [];
const ids = new Set();

for (const rule of rules) {
  if (!rule.id || ids.has(rule.id)) fail(`rule id missing or used two times: ${JSON.stringify(rule.id)}`);
  ids.add(rule.id);
  if (!ACTIONS.has(rule.action)) fail(`${rule.id}: unknown action ${JSON.stringify(rule.action)}`);
  if (!rule.reason) fail(`${rule.id}: a rule needs a reason`);

  const matches = (row) =>
    row.uniqueName === rule.uniqueName && (rule.nameEN === "" || row.nameEN === rule.nameEN);
  const hit = rows.filter(matches);
  if (hit.length === 0) fail(`${rule.id}: no row matches ${JSON.stringify(rule.uniqueName)}${rule.nameEN ? ` / ${JSON.stringify(rule.nameEN)}` : ""}. Delete the rule if the sheet is correct now.`);
  const hitYears = hit.map((row) => +row.year);

  if (rule.action === "setIdentifier") {
    if (!rule.newUniqueName) fail(`${rule.id}: setIdentifier needs newUniqueName`);
    // two sets of rows for one year under one identifier are the defect that
    // these rules repair: a rule must not make a new one
    const taken = new Set(rows.filter((row) => row.uniqueName === rule.newUniqueName).map((row) => +row.year));
    const clash = [...new Set(hitYears)].filter((year) => taken.has(year));
    if (clash.length > 0) fail(`${rule.id}: ${JSON.stringify(rule.newUniqueName)} has rows for ${spans(clash)} already`);
  }

  if (rule.action === "dropRows") {
    // The rows are a second copy of the entry `newUniqueName`. That entry
    // must be there for each of the years. Without this test, the rule takes
    // the entity off the site when the partners delete the other copy.
    if (!rule.newUniqueName) fail(`${rule.id}: dropRows needs the entry that stays in newUniqueName`);
    const kept = new Set(rows.filter((row) => row.uniqueName === rule.newUniqueName && !hit.includes(row)).map((row) => +row.year));
    const missing = [...new Set(hitYears)].filter((year) => !kept.has(year));
    if (missing.length > 0) fail(`${rule.id}: the entry that stays, ${JSON.stringify(rule.newUniqueName)}, has no row for ${spans(missing)}`);
  }

  // a typing error in newUniqueName makes a new entry: the summary shows it
  const isNew = !rows.some((row) => row.uniqueName === rule.newUniqueName && !hit.includes(row));
  for (const row of hit) {
    changes.push({
      correction: rule.id,
      action: rule.action,
      year: row.year,
      uniqueName: row.uniqueName,
      nameEN: row.nameEN,
      newUniqueName: rule.newUniqueName,
      reason: rule.reason
    });
  }
  if (rule.action === "setIdentifier") for (const row of hit) row.uniqueName = rule.newUniqueName;
  if (rule.action === "dropRows") rows = rows.filter((row) => !hit.includes(row));

  const target =
    rule.action === "setIdentifier"
      ? ` -> ${JSON.stringify(rule.newUniqueName)}${isNew ? " (new entry)" : ""}`
      : `, a copy of ${JSON.stringify(rule.newUniqueName)}`;
  summary.push(`  ${rule.id} ${rule.action}: ${hit.length} rows (${spans(hitYears)}) of ${JSON.stringify(rule.uniqueName)}${target}`);
}

writeFileSync(OUTPUT, csvFormat(rows, columns) + "\n");
writeFileSync(REPORT, csvFormat(changes, ["correction", "action", "year", "uniqueName", "nameEN", "newUniqueName", "reason"]) + "\n");

const count = (list) => new Set(list.map((row) => row.uniqueName)).size;
process.stderr.write(
  [
    `correct-data: ${source.length} rows -> ${rows.length} rows, ${rules.length} rules, ${changes.length} rows changed`,
    `  organisations (uniqueName): ${count(source)} -> ${count(rows)}`,
    ...summary,
    ""
  ].join("\n")
);
