// The categories of the organisations: one place for the keys, the order and
// the labels. The colours are the tokens --color-io-<key>-500 in
// src/styles/global.css. Labels and colours become parameters of the CMS
// (issue #53).

// filterCategory (the value in the dataset) -> the key in the code;
// a value that is not here has no category
export const CATEGORY_KEYS = {
  "Permanent Representation": "pr",
  "International Organisation": "io",
  "Non-governmental Organisation": "ngo",
  "Special Category": "special", // the Graduate Institute and its predecessors
};

// every category key, in display order — iterate this instead of listing keys
export const CATEGORY_ORDER = ["pr", "ngo", "io", "special"];

// The label of each category. The first three are the category values of the
// dataset, letter for letter: the data is the reference for spelling. The
// fourth is "Special Category" in the data; its label is a choice of the team.
/** @type {Record<string, string>} */
export const CATEGORY_LABELS = {
  pr: "Permanent Representation",
  ngo: "Non-governmental Organisation",
  io: "International Organisation",
  special: "Graduate Institute",
};
