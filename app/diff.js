// Line diff and the row models for the two layouts.
// Pure functions, no DOM, so they can be tested with Node.

// Compares two lists of lines and returns one entry per line:
//   { type: "same" | "del" | "add", text, oldNo, newNo }
// oldNo / newNo are 1-based line numbers (null when the line does not exist
// on that side). Uses the longest common subsequence, like diff tools do.
function diffLines(before, after) {
  const n = before.length;
  const m = after.length;

  // lcs[i][j] = length of the longest common subsequence of
  // before[i..] and after[j..]
  const lcs = [];
  for (let i = 0; i <= n; i++) lcs.push(new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] =
        before[i] === after[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && before[i] === after[j]) {
      ops.push({ type: "same", text: before[i], oldNo: i + 1, newNo: j + 1 });
      i++;
      j++;
    } else if (i < n && (j >= m || lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ type: "del", text: before[i], oldNo: i + 1, newNo: null });
      i++;
    } else {
      ops.push({ type: "add", text: after[j], oldNo: null, newNo: j + 1 });
      j++;
    }
  }
  return ops;
}

// Splits the diff into blocks: either one unchanged line, or a run of
// consecutive removed and added lines.
function toBlocks(ops) {
  const blocks = [];
  let change = null;
  for (const op of ops) {
    if (op.type === "same") {
      change = null;
      blocks.push({ same: op });
    } else {
      if (!change) {
        change = { dels: [], adds: [] };
        blocks.push(change);
      }
      (op.type === "del" ? change.dels : change.adds).push(op);
    }
  }
  return blocks;
}

// Rows for the unified layout (one column).
//   grouping "grouped": within a run of changes, all removed lines come
//                       first and then all added lines (what git and GitHub
//                       show)
//   grouping "paired":  each removed line is directly followed by the line
//                       that replaced it (what Figure 1 of the assignment
//                       shows)
// The two only differ when changed lines are next to each other.
function unifiedRows(ops, grouping) {
  const rows = [];
  for (const block of toBlocks(ops)) {
    if (block.same) {
      rows.push(block.same);
    } else if (grouping === "paired") {
      const len = Math.max(block.dels.length, block.adds.length);
      for (let k = 0; k < len; k++) {
        if (block.dels[k]) rows.push(block.dels[k]);
        if (block.adds[k]) rows.push(block.adds[k]);
      }
    } else {
      rows.push(...block.dels, ...block.adds);
    }
  }
  return rows;
}

// Rows for the side-by-side layout (two columns).
// Each row is { left, right }; a side is null when there is nothing to show
// there. A removed line sits next to the added line that replaced it.
function splitRows(ops) {
  const rows = [];
  for (const block of toBlocks(ops)) {
    if (block.same) {
      rows.push({ left: block.same, right: block.same });
    } else {
      const len = Math.max(block.dels.length, block.adds.length);
      for (let k = 0; k < len; k++) {
        rows.push({ left: block.dels[k] || null, right: block.adds[k] || null });
      }
    }
  }
  return rows;
}

if (typeof module !== "undefined") {
  module.exports = { diffLines, unifiedRows, splitRows };
}
