// Run with: node tests/diff.test.js
const assert = require("node:assert/strict");
const { diffLines, unifiedRows, splitRows } = require("../app/diff.js");
const { SCENARIOS, PRACTICE } = require("../app/scenarios.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

const short = (rows) => rows.map((r) => r.type[0] + ":" + r.text);

// The example from Figure 1 of the assignment.
const before = ["def fare", "if age < 12", "if student: 8", "return 10"];
const after = ["def fare", "if age < 14", "if student: 9", "return 10"];

test("identical input gives only unchanged lines", () => {
  const ops = diffLines(before, before);
  assert.equal(ops.length, 4);
  assert.ok(ops.every((op) => op.type === "same"));
});

test("line numbers follow each side", () => {
  const ops = diffLines(["a", "b", "c"], ["a", "c", "d"]);
  assert.deepEqual(
    ops.map((op) => [op.type, op.oldNo, op.newNo]),
    [["same", 1, 1], ["del", 2, null], ["same", 3, 2], ["add", null, 3]]
  );
});

test("unified, grouped: removed lines first, then added lines", () => {
  assert.deepEqual(short(unifiedRows(diffLines(before, after), "grouped")), [
    "s:def fare",
    "d:if age < 12",
    "d:if student: 8",
    "a:if age < 14",
    "a:if student: 9",
    "s:return 10",
  ]);
});

test("unified, paired: matches Figure 1 of the assignment", () => {
  assert.deepEqual(short(unifiedRows(diffLines(before, after), "paired")), [
    "s:def fare",
    "d:if age < 12",
    "a:if age < 14",
    "d:if student: 8",
    "a:if student: 9",
    "s:return 10",
  ]);
});

test("side-by-side: changed lines sit next to their replacement", () => {
  const rows = splitRows(diffLines(before, after));
  assert.equal(rows.length, 4);
  assert.equal(rows[1].left.text, "if age < 12");
  assert.equal(rows[1].right.text, "if age < 14");
  assert.equal(rows[2].left.text, "if student: 8");
  assert.equal(rows[2].right.text, "if student: 9");
  assert.equal(rows[3].left.oldNo, 4);
  assert.equal(rows[3].right.newNo, 4);
});

test("side-by-side: a pure insertion leaves a gap on the left", () => {
  const rows = splitRows(diffLines(["a", "c"], ["a", "b", "c"]));
  assert.equal(rows.length, 3);
  assert.equal(rows[1].left, null);
  assert.equal(rows[1].right.text, "b");
});

test("side-by-side: a pure deletion leaves a gap on the right", () => {
  const rows = splitRows(diffLines(["a", "b", "c"], ["a", "c"]));
  assert.equal(rows[1].left.text, "b");
  assert.equal(rows[1].right, null);
});

test("empty inputs", () => {
  assert.deepEqual(diffLines([], []), []);
  assert.deepEqual(short(diffLines([], ["a"])), ["a:a"]);
  assert.deepEqual(short(diffLines(["a"], [])), ["d:a"]);
});

test("every scenario diffs as expected in both tracks and layouts", () => {
  for (const s of [...SCENARIOS, ...PRACTICE]) {
    for (const track of ["code", "text"]) {
      const ops = diffLines(s[track].before, s[track].after);
      const dels = ops.filter((op) => op.type === "del");
      const adds = ops.filter((op) => op.type === "add");
      assert.equal(dels.length, s.changedLines, s.id + " " + track);
      assert.equal(adds.length, s.changedLines, s.id + " " + track);

      // unified shows every changed line twice, side-by-side once per side
      for (const grouping of ["grouped", "paired"]) {
        assert.equal(unifiedRows(ops, grouping).length, 6 + s.changedLines);
      }
      const rows = splitRows(ops);
      assert.equal(rows.length, 6);
      assert.ok(rows.every((r) => r.left && r.right), s.id + " has a gap");
      // each side reads as the full before / after version
      assert.deepEqual(rows.map((r) => r.left.text), s[track].before);
      assert.deepEqual(rows.map((r) => r.right.text), s[track].after);
    }
  }
});

// Longer lines would wrap in the side-by-side layout but not in the unified
// one, which would be a difference between the layouts we do not want.
// Counting characters is only a rough guard, because the text track uses a
// proportional font: a 64-character line did wrap on macOS. After changing a
// line, also look at it in the side-by-side layout in a browser.
test("no line is long enough to wrap in the side-by-side layout", () => {
  const limit = { code: 52, text: 62 };
  for (const s of [...SCENARIOS, ...PRACTICE]) {
    for (const track of ["code", "text"]) {
      for (const line of [...s[track].before, ...s[track].after]) {
        assert.ok(line.length <= limit[track], s.id + " " + track + ": " + line);
      }
    }
  }
});

console.log("\n" + passed + " tests passed");
