// The page "Publication" of the CMS.
//
// Each save in the CMS is a commit to the main branch, and a workflow then
// publishes the site (deploy.yml). A workbook of the entry "Dataset" first
// gets its full check (dataset.yml). This page shows the state of the two,
// so that an editor does not have to look at GitHub.
//
// The page asks GitHub with the key of the person who is signed in. The
// GitHub App of the sign-in service can read this state. One request gives
// all of it, and the page makes it again every 30 seconds while it shows.
//
// This file is plain JavaScript for the browser: the CMS page is a static
// page, with no build step. `html` is the template function that the CMS
// gives (HTM): https://sveltiacms.app/docs/api#using-htm

// The names of the jobs of the two workflows, as GitHub reports them.
const DEPLOY_JOBS = ["build", "deploy"]; // .github/workflows/deploy.yml
const CHECK_JOB = "process"; // .github/workflows/dataset.yml
// The file of the entry "Dataset": its last commit is the last upload.
const ENTRY_PATH = "docs/data/dataset-upload.json";

const MINUTE = 60_000;
// GitHub shows a new run within some seconds. After this time with no run,
// the page does not say "in progress" any more.
const START_TIME = 3 * MINUTE;
// After an accepted workbook, the workflow commits the data and starts the
// publication. Longer than this with no publication is not normal.
const CHECK_TO_DEPLOY_TIME = 10 * MINUTE;
// The time between two requests.
const INTERVAL = 30_000;
// The longest time that the page waits for an answer of GitHub.
const REQUEST_TIME = 15_000;

const RUNS = `checkSuites(first: 20) {
  nodes { checkRuns(first: 20) { nodes { name status conclusion startedAt detailsUrl } } }
}`;
// - the newest commit of the branch, with the jobs that ran for it;
// - the last commit of the file of the entry "Dataset", with its jobs;
// - the last publications (the newest one that passed is the site online);
// - the file of the entry "Dataset".
const QUERY = `query ($owner: String!, $name: String!, $branch: String!, $entry: String!, $entryPath: String!) {
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: $branch) {
      target {
        ... on Commit {
          oid
          committedDate
          ${RUNS}
          history(first: 1, path: $entryPath) {
            nodes { oid committedDate ${RUNS} }
          }
        }
      }
    }
    deployments(first: 5, environments: ["github-pages"], orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { commitOid latestStatus { state createdAt } }
    }
    entry: object(expression: $entry) { ... on Blob { text } }
  }
}`;

/**
 * The newest run of each job for a commit. A job that a person started
 * again has more than one run.
 * @param {object | undefined} commit
 * @returns {Map<string, {name: string, status: string, conclusion: string | null, startedAt: string | null, detailsUrl: string | null}>}
 */
function jobsOf(commit) {
  const jobs = new Map();
  for (const suite of commit?.checkSuites?.nodes ?? []) {
    for (const run of suite?.checkRuns?.nodes ?? []) {
      const before = jobs.get(run.name);
      if (!before || (run.startedAt ?? "") >= (before.startedAt ?? "")) {
        jobs.set(run.name, run);
      }
    }
  }
  return jobs;
}

const NOT_PASSED = new Set([
  "FAILURE",
  "TIMED_OUT",
  "CANCELLED",
  "STARTUP_FAILURE",
  "ACTION_REQUIRED",
  "STALE",
]);
const runs = (job) => Boolean(job) && job.status !== "COMPLETED";
const stopped = (job) =>
  job?.status === "COMPLETED" && NOT_PASSED.has(job.conclusion);
// The address of a job ends with "/job/<number>". The page of the run has
// the summary, with the reasons of a refusal.
const runPage = (job) => job?.detailsUrl?.replace(/\/job\/\d+.*$/, "") ?? null;

/**
 * The state of the site and of the dataset, from the answer of GitHub.
 * A pure function: the tests give it an answer and a time.
 *
 * site.state:
 * - "online": the site has the newest change. With `unchanged`, the newest
 *   commit is a workbook that was refused, so the site stays as it was.
 * - "progress": a publication runs or starts.
 * - "failed": the publication of the newest change stopped.
 * - "waiting": the newest change is not online and nothing runs.
 * dataset.state: "none", "progress", "accepted", "refused", "waiting".
 *
 * @param {object} repository the `repository` of the answer
 * @param {number} [now] the time, in milliseconds
 */
export function publicationState(repository, now = Date.now()) {
  const head = repository?.ref?.target;
  if (!head?.oid) throw new Error("the answer of GitHub has no commit");

  const jobs = jobsOf(head);
  const deployJobs = DEPLOY_JOBS.map((name) => jobs.get(name)).filter(Boolean);
  const check = jobs.get(CHECK_JOB);
  const online = (repository.deployments?.nodes ?? []).find(
    (deployment) => deployment?.latestStatus?.state === "SUCCESS",
  );
  const published = online?.latestStatus.createdAt ?? null;
  const age = now - Date.parse(head.committedDate);

  let site;
  if (deployJobs.some(runs)) {
    site = { state: "progress" };
  } else if (deployJobs.some(stopped)) {
    site = { state: "failed", link: runPage(deployJobs.find(stopped)) };
  } else if (online?.commitOid === head.oid) {
    site = { state: "online" };
  } else if (runs(check)) {
    site = { state: "progress" };
  } else if (stopped(check)) {
    site = { state: "online", unchanged: true };
  } else if (check && age < CHECK_TO_DEPLOY_TIME) {
    site = { state: "progress" };
  } else if (!check && deployJobs.length === 0 && age < START_TIME) {
    site = { state: "progress" };
  } else {
    site = { state: "waiting" };
  }
  site.published = published;

  let upload = null;
  try {
    upload = JSON.parse(repository.entry?.text ?? "{}")?.upload ?? null;
  } catch {
    // a file that is not JSON: as if there is no workbook
  }
  const commit = head.history?.nodes?.[0];
  let dataset = { state: "none" };
  if (upload?.file && commit) {
    const job = jobsOf(commit).get(CHECK_JOB);
    let state = "waiting";
    if (runs(job)) state = "progress";
    else if (stopped(job)) state = "refused";
    else if (job?.conclusion === "SUCCESS") state = "accepted";
    else if (!job && now - Date.parse(commit.committedDate) < START_TIME) {
      state = "progress";
    }
    dataset = {
      state,
      name: upload.name ?? "",
      saved: commit.committedDate,
      link: runPage(job),
    };
  }
  return { site, dataset };
}

// The configuration of the CMS has the repository and the branch.
let settings;
const readSettings = () =>
  (settings ??= fetch("config.json")
    .then((response) => response.json())
    .then(({ backend }) => {
      const [owner, name] = backend.repo.split("/");
      return { owner, name, branch: backend.branch ?? "main" };
    })
    .catch((error) => {
      settings = undefined; // the next request tries again
      throw error;
    }));

// The CMS keeps the key of the signed-in person in the storage of the
// browser, and it renews the key before the key ends (Sveltia CMS 5.6.6,
// src/lib/services/user and services/additions/auth.svelte.js). The CMS has
// no function that gives the key to a page, so a new CMS version can move
// it. Then this page says that the state is not available, and nothing else
// stops.
function signedInKey() {
  try {
    return JSON.parse(localStorage.getItem("sveltia-cms.user") ?? "{}").token;
  } catch {
    return undefined;
  }
}

// A problem that the page can name to the editor.
class Problem extends Error {}

async function readState() {
  const key = signedInKey();
  if (!key) throw new Problem("Sign in again, then open this page.");
  const { owner, name, branch } = await readSettings();
  let response;
  try {
    response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      // an answer that does not come is a problem, not a wait with no end
      signal: AbortSignal.timeout(REQUEST_TIME),
      body: JSON.stringify({
        query: QUERY,
        variables: {
          owner,
          name,
          branch,
          entry: `${branch}:${ENTRY_PATH}`,
          entryPath: ENTRY_PATH,
        },
      }),
    });
  } catch {
    throw new Problem("GitHub did not answer.");
  }
  if (!response.ok) {
    throw new Problem(`GitHub refused the request (${response.status}).`);
  }
  const { data } = await response.json();
  if (!data?.repository) throw new Problem("GitHub gave no state.");
  return publicationState(data.repository);
}

// The look of each state, in the colours that the CMS has for its own
// messages (they follow its light and its dark theme).
const LOOKS = {
  online: "success",
  accepted: "success",
  progress: "info",
  none: "info",
  waiting: "warning",
  failed: "error",
  refused: "error",
};
const boxStyle = (state) => {
  const look = LOOKS[state] ?? "info";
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

/** A date and a time in the form of the language of the browser. */
function Moment({ time }) {
  if (!time) return "a time that is not known";
  const text = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(time));
  return html`<time datetime=${time}>${text}</time>`;
}

/**
 * One message: a heading and its words. The words are JavaScript strings
 * and elements in a row, not text in a template: the formatter of the code
 * moves the line breaks of a template, and a space next to a value is then
 * lost.
 */
function Message({ state, heading, words }) {
  return html`<p style=${boxStyle(state)}>
    <strong>${heading}</strong>
    ${words.map((word, index) => html`<span key=${index}>${word}</span>`)}
  </p>`;
}

const link = (address, text) =>
  address
    ? html`<a href=${address} target="_blank" rel="noopener">${text}</a>`
    : "";

function Site({ site }) {
  const published = html`<${Moment} time=${site.published} />`;
  const messages = {
    online: [
      "Site: online.",
      " The site has the newest change. It was published on ",
      published,
      ".",
    ],
    unchanged: [
      "Site: online.",
      " The site did not change, because the last workbook was refused. It was published on ",
      published,
      ".",
    ],
    progress: [
      "Site: in progress.",
      " The newest change goes online in about 5 minutes.",
    ],
    failed: [
      "Site: not published.",
      " The publication of the newest change stopped with an error. The site online is the version of ",
      published,
      ". Please tell the site team. ",
      link(site.link, "Details on GitHub"),
    ],
    waiting: [
      "Site: waiting.",
      " The newest change is not online, and no publication runs. If this stays for 15 minutes, tell the site team.",
    ],
  };
  const kind =
    site.state === "online" && site.unchanged ? "unchanged" : site.state;
  const [heading, ...words] = messages[kind];
  return html`<${Message}
    state=${site.state}
    heading=${heading}
    words=${words}
  />`;
}

function Dataset({ dataset }) {
  // "the workbook “data.xlsx” of 7 Dec 2026, 21:48"
  const workbook = [
    dataset.name ? html`the workbook <q>${dataset.name}</q>` : "the workbook",
    " of ",
    html`<${Moment} time=${dataset.saved} />`,
  ];
  const messages = {
    none: [
      "Dataset: no workbook yet.",
      " The site uses the data that it has. To give a workbook, open the entry “Dataset”.",
    ],
    progress: ["Dataset: in progress.", " The site checks ", ...workbook, "."],
    accepted: [
      "Dataset: accepted.",
      " The site accepted ",
      ...workbook,
      ". Its data is online when the line “Site” says “online”.",
    ],
    refused: [
      "Dataset: refused.",
      " The site refused ",
      ...workbook,
      ". It keeps the data that it had. ",
      link(dataset.link, "See the reasons on GitHub"),
    ],
    waiting: [
      "Dataset: waiting.",
      " The check of ",
      ...workbook,
      " did not start. If this stays for 15 minutes, tell the site team.",
    ],
  };
  const [heading, ...words] = messages[dataset.state];
  return html`<${Message}
    state=${dataset.state}
    heading=${heading}
    words=${words}
  />`;
}

function PublicationPage() {
  const { useEffect, useState } = window.CMS.React;
  // state: the last state that GitHub gave. problem: why the last request
  // gave none. checked: the time of the last answer.
  const [result, setResult] = useState({});

  const check = async (isCurrent = () => true) => {
    try {
      const state = await readState();
      if (isCurrent()) setResult({ state, checked: Date.now() });
    } catch (error) {
      const problem =
        error instanceof Problem ? error.message : "The request stopped.";
      if (!(error instanceof Problem)) console.error(error);
      if (isCurrent()) setResult((before) => ({ ...before, problem }));
    }
  };

  useEffect(() => {
    let current = true;
    const isCurrent = () => current;
    // No requests while the tab does not show.
    const tick = () => document.hidden || check(isCurrent);
    tick();
    const timer = setInterval(tick, INTERVAL);
    document.addEventListener("visibilitychange", tick);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const { state, problem, checked } = result;
  // The two messages are in one region with the role "status": a screen
  // reader says a message when its text changes, not at each look. The time
  // of the last answer changes at each look, so it is not in the region.
  const time =
    checked &&
    new Intl.DateTimeFormat(undefined, { timeStyle: "medium" }).format(checked);
  return html`<div
    style="padding: 24px; max-width: 44rem; display: grid; gap: 16px; align-content: start;"
  >
    <p style="margin: 0">
      A save in the CMS publishes the site again. This takes about 5 minutes.
      This page shows the state, and it looks again every 30 seconds.
    </p>
    <div role="status" style="display: grid; gap: 12px;">
      ${state && html`<${Site} site=${state.site} />`}
      ${state && html`<${Dataset} dataset=${state.dataset} />`}
    </div>
    ${!state && !problem && html`<p style="margin: 0">Reading the state …</p>`}
    ${
      problem &&
      html`<p style=${boxStyle("waiting")}>
        <strong>The state is not available now. </strong>${problem}
      </p>`
    }
    <p style="margin: 0; display: flex; gap: 12px; align-items: center;">
      <button type="button" style=${BUTTON_STYLE} onClick=${() => check()}>
        Look again now
      </button>
      ${time && html`<span>Last answer of GitHub: ${time}</span>`}
    </p>
  </div>`;
}

/**
 * Adds the page "Publication" to the CMS.
 * @param {object} CMS the global object of Sveltia CMS
 */
export function registerPublicationPage(CMS) {
  CMS.registerCustomPage({
    id: "publication",
    label: "Publication",
    icon: "published_with_changes",
    component: PublicationPage,
  });
}
