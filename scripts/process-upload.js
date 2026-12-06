#!/usr/bin/env node
// Processes a dataset that the partners put into docs/data/upload/ with the
// CMS (issue #77): clean, apply our corrections, get the positions of new
// addresses, check. The workflow .github/workflows/dataset.yml runs it.
//
//   docs/data/upload/<one file>.csv    the upload
// = docs/data/io-map-v3.source.csv     the upload, cleaned (clean-data.js)
// + docs/data/io-map-v3.csv            the file that the site runs on (correct-data.js)
// + docs/data/geocode-v3.json          with the positions of the new addresses
// + docs/data/dataset-status.json      what happened, for the partners (the CMS shows it)
//
// Usage: node scripts/process-upload.js [--from-git] [--no-positions]
//    or: node scripts/process-upload.js --refuse "the reason"
//   --from-git      take the uploaded file from the last commit (the workflow)
//   --no-positions  do not ask for positions (a local test without the network)
//   --refuse        only write the status "Refused" with this reason
//
// Exit 0: accepted, the data files are the new ones. Exit 1: refused, the
// data files are as before. The status file is written in both cases.
import {readFileSync, writeFileSync, readdirSync, existsSync, renameSync, rmSync, mkdtempSync, mkdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {csvParse} from "d3-dsv";

const UPLOAD = "docs/data/upload";
const TARGET = `${UPLOAD}/dataset.csv`;
const SOURCE = "docs/data/io-map-v3.source.csv";
const OUTPUT = "docs/data/io-map-v3.csv";
const CACHE = "docs/data/geocode-v3.json";
const STATUS = "docs/data/dataset-status.json";
// the files that this script changes; a refusal puts them back
const DATA_FILES = [SOURCE, OUTPUT, "docs/data/corrections-report.csv", "docs/data/relations-check.csv", CACHE];
// An upload with fewer rows or organisations than this part of the last
// accepted file is not the whole dataset (an export of a filtered sheet).
const SMALLEST_PART = 0.9;
// More new addresses than this: we look at the upload ourselves. Each address
// is one request to the position service, one each second.
const MOST_NEW_ADDRESSES = 300;

const args = process.argv.slice(2);
const number = (n) => n.toLocaleString("en-GB");

function writeStatus(result, summary, problems = []) {
  const updated = `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;
  writeFileSync(STATUS, JSON.stringify({updated, result, summary, problems: problems.join("\n")}, null, 2) + "\n");
  process.stderr.write(`process-upload: ${result}. ${summary}\n${problems.map((p) => `  - ${p}\n`).join("")}`);
}

if (args.includes("--refuse")) {
  writeStatus("Refused", "The site has the data of the last accepted file.", [args[args.indexOf("--refuse") + 1]]);
  process.exit(1);
}

const before = new Map(DATA_FILES.filter(existsSync).map((file) => [file, readFileSync(file)]));
function refuse(problems) {
  for (const [file, content] of before) writeFileSync(file, content);
  writeStatus("Refused", "The site has the data of the last accepted file. Correct the file and replace it again.", problems);
  process.exit(1);
}

// --- 1. the uploaded file
const isCsv = (name) => name.toLowerCase().endsWith(".csv");
const csvs = existsSync(UPLOAD) ? readdirSync(UPLOAD).filter(isCsv) : [];
// The files of the folder that the last commit added or changed. The CMS
// makes one commit for each upload, so the last commit is the upload.
let changed = [];
let notCsv = [];
if (args.includes("--from-git")) {
  const diff = spawnSync("git", ["diff", "--name-only", "-z", "--diff-filter=AMR", "HEAD~1", "HEAD", "--", UPLOAD], {encoding: "utf8"});
  const names = (diff.stdout ?? "").split("\0").filter(Boolean).map((path) => path.slice(UPLOAD.length + 1));
  changed = names.filter((name) => isCsv(name) && csvs.includes(name));
  notCsv = names.filter((name) => !isCsv(name));
}
// A file of another kind (a workbook of a spreadsheet program, for example):
// the site reads only CSV. Without this test the script takes the old
// dataset.csv, and the status says "Published" for a file that it did not read.
if (changed.length === 0 && notCsv.length > 0)
  refuse([`${notCsv.join(", ")}: this is not a CSV file. In the spreadsheet program, save the sheet with the data as "CSV UTF-8", and use “Replace” on dataset.csv with that file. Delete this file from the folder.`]);
if (csvs.length === 0) {
  // Someone deleted the file: the last accepted one comes back. Git keeps
  // no empty folder, so the folder can be gone, too.
  mkdirSync(UPLOAD, {recursive: true});
  writeFileSync(TARGET, before.get(SOURCE));
  writeStatus("Refused", "The folder had no CSV file. The last accepted file is back in the folder.", ["Use “Replace” on dataset.csv to give a new file."]);
  process.exit(1);
}
const name = changed.length === 1 ? changed[0] : csvs.length === 1 ? csvs[0] : changed.length === 0 && csvs.includes("dataset.csv") ? "dataset.csv" : null;
if (name == null) refuse([`The folder has more than one new CSV file: ${(changed.length > 0 ? changed : csvs).join(", ")}. Delete the files that are not the dataset.`]);
const input = `${UPLOAD}/${name}`;

// --- 2. clean
const node = (script, ...scriptArgs) => spawnSync(process.execPath, [script, ...scriptArgs], {encoding: "utf8", maxBuffer: 1 << 28});
const errorLine = (run) => (run.stderr ?? "").split("\n").find((line) => /^(error|correct-data):/.test(line))?.replace(/^(error|correct-data): */, "") ?? "The step stopped.";
const clean = node("scripts/clean-data.js", input);
if (clean.status !== 0) refuse([`${name}: ${errorLine(clean)}`]);
writeFileSync(SOURCE, clean.stdout);
const report = clean.stderr.split("\n").map((line) => line.trim());
const problems = [
  // a value of the columns event or filterCategory that the site does not know
  ...report.filter((line) => /^unmapped value kept as-is: (event|filterCategory):/.test(line)).map((line) => line.replace("unmapped value kept as-is: ", "A value that the site does not know, in the column ")),
  ...report.filter((line) => line.startsWith("incomplete row")).slice(0, 10).map((line) => `A row has no year or no uniqueName: ${line.replace("incomplete row ", "row ").replace(" (kept)", "")}`),
];

// --- 3. our corrections; a rule that does not apply to the new data is skipped
const summaryFile = join(mkdtempSync(join(tmpdir(), "io-map-upload-")), "corrections.json");
const correct = node("scripts/correct-data.js", "--lenient", "--summary", summaryFile);
if (correct.status !== 0) refuse([`Our corrections stopped: ${errorLine(correct)}`]);
const corrections = JSON.parse(readFileSync(summaryFile, "utf8"));

// --- 4. check the result against the last accepted file
const rows = csvParse(readFileSync(OUTPUT, "utf8"));
const previous = before.has(OUTPUT) ? csvParse(before.get(OUTPUT).toString("utf8")) : [];
const organisations = (list) => new Set(list.map((row) => row.uniqueName)).size;
const thisYear = new Date().getUTCFullYear();
const wrongYear = rows.filter((row) => !/^\d{4}$/.test(row.year) || +row.year < 1900 || +row.year > thisYear + 1);
if (wrongYear.length > 0) problems.push(`${number(wrongYear.length)} rows have a year that is not possible. The first: ${JSON.stringify(wrongYear[0].year)} for ${JSON.stringify(wrongYear[0].uniqueName)}.`);
for (const [what, now, then] of [["rows", rows.length, previous.length], ["organisations", organisations(rows), organisations(previous)]])
  if (now < then * SMALLEST_PART) problems.push(`The file has ${number(now)} ${what}. The last accepted file has ${number(then)}. This looks like a part of the dataset only.`);
if (corrections.linksWithDefect > 0) problems.push(`${corrections.linksWithDefect} links between entries have a defect (events succeeds, splitFrom, mergedFrom, absorbed): see docs/data/relations-check.csv.`);

// --- 5. positions for the addresses that are new
const cached = () => JSON.parse(readFileSync(CACHE, "utf8"));
const addresses = [...new Set(rows.map((row) => (row.addressOSM ?? "").trim()).filter(Boolean))];
const fresh = addresses.filter((address) => !(address in cached()));
if (fresh.length > MOST_NEW_ADDRESSES) problems.push(`The file has ${number(fresh.length)} new addresses. More than ${MOST_NEW_ADDRESSES} need a check by the site team.`);
if (problems.length > 0) refuse(problems);
if (fresh.length > 0 && !args.includes("--no-positions")) {
  const positions = node("scripts/geocode.js");
  if (positions.status !== 0) refuse(["The position service did not answer. Replace the file again later."]);
}
const cache = cached();
const noPosition = fresh.filter((address) => cache[address] == null);

// --- 6. accepted: the folder keeps one file, with the fixed name
if (input !== TARGET) renameSync(input, TARGET);
for (const other of csvs) if (other !== name && other !== "dataset.csv") rmSync(`${UPLOAD}/${other}`);
const years = rows.map((row) => +row.year);
writeStatus(
  "Published",
  [
    `${number(rows.length)} rows, ${number(organisations(rows))} organisations, ${Math.min(...years)} to ${Math.max(...years)}.`,
    `New addresses: ${fresh.length}${fresh.length > 0 ? `, of which without a position (no marker on the map): ${noPosition.length}` : ""}.`,
    corrections.skipped.length > 0 ? `Corrections of the site team that the new file does not need: ${corrections.skipped.map((rule) => rule.id).join(", ")}.` : "",
    "The site shows the new data some minutes after this time.",
  ].filter(Boolean).join(" "),
  noPosition.slice(0, 20).map((address) => `No position found for the address: ${address}`),
);
