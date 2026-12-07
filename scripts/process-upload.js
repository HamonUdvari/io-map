#!/usr/bin/env node
// Processes the Excel workbook that the partners give in the CMS (the entry
// "Dataset", issue #77): read the sheet, clean, apply our corrections, get
// the positions of new addresses, check. The workflow
// .github/workflows/dataset.yml runs it.
//
//   docs/data/upload/dataset.xlsx      the upload
// = docs/data/io-map-v3.source.csv     its sheet, cleaned (in2csv, clean-data.js)
// + docs/data/io-map-v3.csv            the file that the site runs on (correct-data.js)
// + docs/data/geocode-v3.json          with the positions of the new addresses
//
// Usage: node scripts/process-upload.js [--from-git] [--no-positions]
//   --from-git      look at the files that the last commit changed (the workflow)
//   --no-positions  do not ask for positions (a local test without the network)
//
// It needs the program in2csv (the package csvkit), as `make clean-data` does.
//
// Exit 0: accepted, the data files are the new ones. Exit 1: refused, the
// data files are as before. In both cases it prints what happened, with the
// reasons of a refusal: the workflow shows this in the summary of its run.
import {readFileSync, writeFileSync, existsSync, mkdtempSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {csvParse, csvFormat} from "d3-dsv";
import {COLUMNS, WORKBOOK_NAME, sheetChoice, cleanTable, sizeProblems, countsOf} from "./lib/dataset-table.js";

const UPLOAD = "docs/data/upload";
const WORKBOOK = `${UPLOAD}/${WORKBOOK_NAME}`;
const SOURCE = "docs/data/io-map-v3.source.csv";
const OUTPUT = "docs/data/io-map-v3.csv";
const CACHE = "docs/data/geocode-v3.json";
// the files that this script changes; a refusal puts them back
const DATA_FILES = [SOURCE, OUTPUT, "docs/data/corrections-report.csv", "docs/data/relations-check.csv", CACHE];
// More new addresses than this: we look at the upload ourselves. Each address
// is one request to the position service, one each second.
const MOST_NEW_ADDRESSES = 300;

const KEPT = "The site has the data of the last accepted file.";
const AGAIN = "Correct the workbook in Excel, and give it again in the entry “Dataset”.";

const args = process.argv.slice(2);
const number = (n) => n.toLocaleString("en-GB");

// What happened, as text for a person (the form of a Markdown list).
function say(result, summary, problems = []) {
  process.stdout.write(`${result}. ${summary}\n\n${problems.map((p) => `- ${p}\n`).join("")}`);
}

const before = new Map(DATA_FILES.filter(existsSync).map((file) => [file, readFileSync(file)]));
function refuse(problems, summary = `${KEPT} ${AGAIN}`) {
  for (const [file, content] of before) writeFileSync(file, content);
  say("Refused", summary, problems);
  process.exit(1);
}

// --- 1. the workbook
// A file that came into the folder through the page "Assets" of the CMS, and
// not through the entry: the site does not read it. Without this test the
// script takes the workbook that is there, and says "Published" for a file
// that it did not read. The CMS makes one commit for each save, so the last
// commit is the upload.
if (args.includes("--from-git")) {
  const diff = spawnSync("git", ["diff", "--name-only", "-z", "--diff-filter=AMR", "HEAD~1", "HEAD", "--", UPLOAD], {encoding: "utf8"});
  const names = (diff.stdout ?? "").split("\0").filter(Boolean).map((path) => path.slice(UPLOAD.length + 1));
  if (names.length > 0 && !names.includes(WORKBOOK_NAME))
    refuse([`${names.join(", ")}: the site reads only the workbook of the entry “Dataset”. Give the Excel file there, and delete this file on the page “Assets”.`], KEPT);
}
if (!existsSync(WORKBOOK)) refuse(["The site has no workbook. Choose the Excel file in the entry “Dataset”, and save."], KEPT);

// --- 2. read the sheet (in2csv, as `make clean-data` does) and clean it
const run = (program, ...programArgs) => spawnSync(program, programArgs, {encoding: "utf8", maxBuffer: 1 << 28});
const lastLine = (text) => (text ?? "").trim().split("\n").at(-1) ?? "";
const sheets = run("in2csv", "--names", WORKBOOK);
if (sheets.error) refuse([`The check cannot start: the program in2csv is not there (${sheets.error.code}). The site team must look at it.`], KEPT);
if (sheets.status !== 0)
  refuse(["The site cannot read the file as an Excel workbook. In Excel, save it as “Excel Workbook (.xlsx)”, and give it again in the entry “Dataset”."], KEPT);
const {sheet, problem} = sheetChoice(sheets.stdout.split("\n").filter((name) => name.trim() !== ""));
if (problem) refuse([problem]);
const table = run("in2csv", "--sheet", sheet, WORKBOOK);
if (table.status !== 0) refuse([`The site cannot read the sheet ${JSON.stringify(sheet)}: ${lastLine(table.stderr)}`]);
// The same cleaning as scripts/clean-data.js, with the same rules as the
// check of the CMS before the save. Its defects: a column that is not
// there, a value of the columns event or filterCategory that the site does
// not know, a row without a year or a uniqueName, a year that is not possible.
const raw = csvParse(table.stdout);
const cleaned = cleanTable({columns: raw.columns, rows: raw}, {thisYear: new Date().getUTCFullYear()});
if (cleaned.stop) refuse([cleaned.stop]);
writeFileSync(SOURCE, csvFormat(cleaned.rows, [...COLUMNS.values()]) + "\n");
const problems = [...cleaned.problems];

// --- 3. our corrections; a rule that does not apply to the new data is skipped
const node = (script, ...scriptArgs) => run(process.execPath, script, ...scriptArgs);
const errorLine = (result) => (result.stderr ?? "").split("\n").find((line) => /^(error|correct-data):/.test(line))?.replace(/^(error|correct-data): */, "") ?? "The step stopped.";
const summaryFile = join(mkdtempSync(join(tmpdir(), "io-map-upload-")), "corrections.json");
const correct = node("scripts/correct-data.js", "--lenient", "--summary", summaryFile);
if (correct.status !== 0) refuse([`Our corrections stopped: ${errorLine(correct)}`]);
const corrections = JSON.parse(readFileSync(summaryFile, "utf8"));

// --- 4. check the result against the last accepted file
const rows = csvParse(readFileSync(OUTPUT, "utf8"));
const previous = before.has(OUTPUT) ? csvParse(before.get(OUTPUT).toString("utf8")) : [];
const counts = countsOf(rows);
problems.push(...sizeProblems(counts, countsOf(previous)));
if (corrections.linksWithDefect > 0) problems.push(`${corrections.linksWithDefect} links between entries have a defect (events succeeds, splitFrom, mergedFrom, absorbed): see docs/data/relations-check.csv.`);

// --- 5. positions for the addresses that are new
const cached = () => JSON.parse(readFileSync(CACHE, "utf8"));
const addresses = [...new Set(rows.map((row) => (row.addressOSM ?? "").trim()).filter(Boolean))];
const fresh = addresses.filter((address) => !(address in cached()));
if (fresh.length > MOST_NEW_ADDRESSES) problems.push(`The file has ${number(fresh.length)} new addresses. More than ${MOST_NEW_ADDRESSES} need a check by the site team.`);
if (problems.length > 0) refuse(problems);
if (fresh.length > 0 && !args.includes("--no-positions")) {
  const positions = node("scripts/geocode.js");
  if (positions.status !== 0) refuse(["The position service did not answer. Give the workbook again later."], KEPT);
}
const cache = cached();
const noPosition = fresh.filter((address) => cache[address] == null);

// --- 6. accepted
const years = rows.map((row) => +row.year);
say(
  "Published",
  [
    `${number(counts.rows)} rows, ${number(counts.organisations)} organisations, ${Math.min(...years)} to ${Math.max(...years)}.`,
    `New addresses: ${fresh.length}${fresh.length > 0 ? `, of which without a position (no marker on the map): ${noPosition.length}` : ""}.`,
    corrections.skipped.length > 0 ? `Corrections of the site team that the new file does not need: ${corrections.skipped.map((rule) => rule.id).join(", ")}.` : "",
    "The site shows the new data some minutes after the deploy starts.",
  ].filter(Boolean).join(" "),
  noPosition.slice(0, 20).map((address) => `No position found for the address: ${address}`),
);
