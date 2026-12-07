#!/usr/bin/env node
// Cleans the raw CSV extracted from the partners' xlsx (via in2csv) for the site.
// Usage: in2csv --no-inference --sheet ALL RevisedDataset.xlsx | node scripts/clean-data.js > docs/data/io-map-v3.source.csv
//    or: node scripts/clean-data.js file.csv > docs/data/io-map-v3.source.csv
// The second form is for a file that a person saved from a spreadsheet
// program. Such a file can have ";" between the values, a byte order mark at
// its start, and the column names of this script's own result. The input
// must be UTF-8.
// The result is the sheet as the partners sent it. Our corrections are a second step
// (scripts/correct-data.js), which writes the file that the site runs on.
// The report of everything it changed or could not resolve goes to stderr.
// The rules are in scripts/lib/dataset-table.js: the CMS uses them, too.
import {buffer} from "node:stream/consumers";
import {readFileSync} from "node:fs";
import {dsvFormat, csvFormat} from "d3-dsv";
import {COLUMNS, cleanTable} from "./lib/dataset-table.js";

const stop = (message) => {
  process.stderr.write(`error: ${message}\n`);
  process.exit(1);
};

// The input as text. A file in another encoding (a plain "CSV" export of a
// spreadsheet program on some systems) has letters with accents as wrong
// bytes: stop, and say which export is correct. A byte order mark goes away.
const bytes = process.argv[2] ? readFileSync(process.argv[2]) : await buffer(process.stdin);
let input;
try {
  input = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
} catch {
  stop("the file is not in UTF-8. In the spreadsheet program, save it as \"CSV UTF-8\".");
}

// The separator of the values: the one that occurs most in the header line.
// A spreadsheet program with French or German settings writes ";".
const header = input.slice(0, input.search(/\r?\n|$/));
const separator = [",", ";", "\t"]
  .map((s) => [s, header.split(s).length])
  .sort((a, b) => b[1] - a[1])[0][0];
const raw = dsvFormat(separator).parse(input);

const result = cleanTable({columns: raw.columns, rows: raw}, {thisYear: new Date().getUTCFullYear()});
if (result.stop) stop(result.stop);
process.stderr.write([...result.summary, ...result.report.map((line) => `  ${line}`), ""].join("\n"));
process.stdout.write(csvFormat(result.rows, [...COLUMNS.values()]));
process.stdout.write("\n");
