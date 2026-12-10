// Experimental design logic: which scenario is shown in which layout, and in
// what order. Pure functions, no DOM, so they can be tested with Node.

// Counterbalancing. Each scenario belongs to half X or Y (see scenarios.js).
// List A shows half X as unified and half Y as side-by-side; list B swaps
// them. Across the two lists every scenario is seen in both layouts.
const LISTS = {
  A: { X: "unified", Y: "side_by_side" },
  B: { X: "side_by_side", Y: "unified" },
};

// Returns a shuffled copy (Fisher-Yates).
function shuffle(items, random) {
  const rand = random || Math.random;
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickList(random) {
  return (random || Math.random)() < 0.5 ? "A" : "B";
}

// The measured tasks for one session, in random order.
function buildTrials(scenarios, list, random) {
  const trials = scenarios.map((scenario) => ({
    scenario,
    layout: LISTS[list][scenario.half],
  }));
  return shuffle(trials, random);
}

// The practice tasks: fixed order, the two layouts alternate, and which
// layout comes first is random.
function buildPractice(practice, random) {
  const layouts = shuffle(["unified", "side_by_side"], random);
  return practice.map((scenario, i) => ({ scenario, layout: layouts[i % 2] }));
}

// Turns a list of flat objects into CSV text. Columns are taken from the
// first row.
function toCsv(rows) {
  if (rows.length === 0) return "";
  const columns = Object.keys(rows[0]);
  const cell = (value) => {
    if (value === null || value === undefined) return "";
    const text = String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const lines = [columns.join(",")];
  for (const row of rows) lines.push(columns.map((c) => cell(row[c])).join(","));
  return lines.join("\r\n") + "\r\n";
}

if (typeof module !== "undefined") {
  module.exports = { LISTS, shuffle, pickList, buildTrials, buildPractice, toCsv };
}
