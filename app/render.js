// Draws a diff in one of the two layouts. Needs diff.js loaded first.
//
// Both layouts show exactly the same information: line numbers, a − / + sign
// on changed lines, red / green background, and the full line text. No
// word-level highlighting. The only thing that differs is the arrangement.

// "paired" (Figure 1 of the assignment) or "grouped" (git / GitHub style).
// See unifiedRows in diff.js.
const UNIFIED_GROUPING = "paired";

const SIGN = { del: "−", add: "+", same: "" };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// The number, sign and text cells for one line (or empty cells for a gap).
function lineCells(op, side) {
  if (!op) {
    return [el("td", "num gap"), el("td", "sign gap"), el("td", "line gap")];
  }
  const no = side === "left" ? op.oldNo : op.newNo;
  return [
    el("td", "num " + op.type, no),
    el("td", "sign " + op.type, SIGN[op.type]),
    el("td", "line " + op.type, op.text),
  ];
}

function legend() {
  const box = el("div", "diff-legend");
  box.append(
    el("span", "legend-item del", "− removed"),
    el("span", "legend-item add", "+ added")
  );
  return box;
}

// Fixes the column widths: narrow number and sign columns, and the text
// columns share the remaining space equally.
function columns(names) {
  const group = el("colgroup");
  for (const name of names) group.append(el("col", "col-" + name));
  return group;
}

function renderUnified(ops) {
  const table = el("table", "diff diff-unified");
  table.append(columns(["num", "num", "sign", "line"]));
  for (const op of unifiedRows(ops, UNIFIED_GROUPING)) {
    const tr = el("tr");
    tr.append(
      el("td", "num " + op.type, op.oldNo),
      el("td", "num " + op.type, op.newNo),
      el("td", "sign " + op.type, SIGN[op.type]),
      el("td", "line " + op.type, op.text)
    );
    table.append(tr);
  }
  return table;
}

function renderSplit(ops) {
  const table = el("table", "diff diff-split");
  table.append(columns(["num", "sign", "line", "num", "sign", "line"]));
  const head = el("tr", "diff-head");
  const before = el("th", null, "Before");
  const after = el("th", "right-side", "After");
  before.colSpan = 3;
  after.colSpan = 3;
  head.append(before, after);
  table.append(head);
  for (const row of splitRows(ops)) {
    const tr = el("tr");
    const right = lineCells(row.right, "right");
    right[0].classList.add("right-side");
    tr.append(...lineCells(row.left, "left"), ...right);
    table.append(tr);
  }
  return table;
}

// layout: "unified" | "side_by_side"      track: "code" | "text"
function renderDiff(container, before, after, layout, track) {
  const ops = diffLines(before, after);
  const box = el("div", "diff-box track-" + track);
  const bar = el("div", "diff-bar");
  bar.append(
    el("span", "diff-title", layout === "side_by_side" ? "Side-by-side" : "Unified"),
    legend()
  );
  box.append(bar, layout === "side_by_side" ? renderSplit(ops) : renderUnified(ops));
  container.replaceChildren(box);
}
