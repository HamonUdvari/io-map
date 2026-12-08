// The sentences of the information box: one template for each event of the
// timeline, for each status, and for the empty seat of a representation in
// the facts. The words are settings (group "sentences" in
// src/data/text.en.json and src/data/text.fr.json), so the team can change
// them in the CMS, without a change of the code (issues #68, #53 and #76).
//
// A template is text with placeholders in braces: "Split into {names}". This
// file says which placeholders each sentence has, fills a template, and stops
// the build when a saved template has a placeholder that does not exist.
// It has no browser code: the map page runs it at build time, too.
import saved from "../data/text.en.json";

// The placeholders of each sentence. {names} is a list of other entries: each
// name is a link, and the list has the commas and the "and" of the language.
export const SENTENCES = {
  eventAddressChange: ["address"],
  eventAddressChangePlain: [],
  eventRepresentativeChange: ["representative"],
  eventRepresentativeChangePlain: [],
  eventRepresentativeVacant: [],
  eventNameChange: ["name"],
  eventNameChangePlain: [],
  eventEstablished: [],
  eventReopened: [],
  eventClosed: [],
  eventInformationUnavailable: [],
  // the first and the last year of an entry in the sources, for a year
  // that has no event: the site makes these, so no timeline is empty
  eventFirstYear: [],
  eventLastYear: [],
  eventOnlyYear: [],
  // a link to the entries before this one: on the rows of the sheet
  eventSucceeds: ["names"],
  eventSplitFrom: ["names"],
  eventMergedFrom: ["names"],
  // this entry takes in an entry, and goes on under its own identifier
  eventAbsorbed: ["names"],
  // the same links, seen from the entry before: the site makes these
  eventSucceededBy: ["names"],
  eventSplitInto: ["names"],
  eventMergedInto: ["names"],
  eventAbsorbedBy: ["names"],
  statusPresent: [],
  statusPresentNoAddress: [],
  statusPresentNotOnMap: [],
  statusNotYet: ["first"],
  statusClosed: ["year"],
  statusClosedBack: ["year", "back"],
  statusEnded: ["year"],
  statusNoInformation: ["year"],
  statusGap: ["before", "after"],
  // the value of the fact "Representative" when the seat is empty
  factRepresentativeVacant: ["year"],
};

const PLACEHOLDER = /(\{[^{}]*\})/;

/**
 * The problems of a set of templates: a sentence without a template, a
 * template for no sentence, a placeholder that the sentence does not have.
 * @param {Record<string, unknown>} templates
 * @returns {string[]}
 */
export function sentenceProblems(templates) {
  const problems = [];
  for (const [key, allowed] of Object.entries(SENTENCES)) {
    const template = templates?.[key];
    if (typeof template !== "string" || template.trim() === "") {
      problems.push(`"${key}" has no template`);
      continue;
    }
    for (const part of template.split(PLACEHOLDER)) {
      if (!PLACEHOLDER.test(part)) continue;
      const name = part.slice(1, -1);
      if (!allowed.includes(name))
        problems.push(
          `"${key}" has the placeholder ${part}. It can have: ${allowed.map((a) => `{${a}}`).join(", ") || "none"}`,
        );
    }
  }
  for (const key of Object.keys(templates ?? {}))
    if (!(key in SENTENCES)) problems.push(`"${key}" is not a sentence`);
  return problems;
}

// the saved templates must be correct: this stops the build, and it shows in
// the dev server and in the Storybook
// (The file of the default language. The check of all saved texts, in all
// languages, is in src/lib/settings-saved.js: there a French sentence can be
// missing, and the English one shows.)
const problems = sentenceProblems(saved.sentences);
if (problems.length > 0)
  throw new Error(
    `src/data/text.en.json, group "sentences": ${problems.join("; ")}`,
  );

/**
 * One part of a sentence: plain text, or another entry (a link).
 * @typedef {string | {id: string, name: string}} SentencePart
 */

// "A", "A and B", "A, B and C": the commas and the "and" of a language.
// (British English, as the rest of the site: no comma before "and". French:
// "A, B et C".)
const lists = new Map();
const listFormat = (tag) => {
  if (!lists.has(tag))
    lists.set(
      tag,
      new Intl.ListFormat(tag, { style: "long", type: "conjunction" }),
    );
  return lists.get(tag);
};

/**
 * A template with its values, as parts. A placeholder without a value stays
 * as it is in the text, so a wrong template shows and nothing breaks.
 * @param {string} template
 * @param {Record<string, string | number | {id: string, name: string}[]>} [values]
 * @param {string} [tag] the language tag for a list of names ("en-GB", "fr-CH")
 * @returns {SentencePart[]}
 */
export function fillSentence(template, values = {}, tag = "en-GB") {
  /** @type {SentencePart[]} */
  const parts = [];
  for (const part of template.split(PLACEHOLDER)) {
    if (part === "") continue;
    const value = PLACEHOLDER.test(part)
      ? values[part.slice(1, -1)]
      : undefined;
    if (value == null) {
      parts.push(part);
      continue;
    }
    if (!Array.isArray(value)) {
      parts.push(String(value));
      continue;
    }
    // formatToParts keeps the order of the names: the nth element is the nth name
    let n = 0;
    for (const piece of listFormat(tag).formatToParts(value.map((d) => d.name)))
      parts.push(piece.type === "element" ? value[n++] : piece.value);
  }
  return parts;
}

/**
 * The plain text of a sentence.
 * @param {SentencePart[]} parts
 */
export const sentenceText = (parts) =>
  parts.map((part) => (typeof part === "string" ? part : part.name)).join("");
