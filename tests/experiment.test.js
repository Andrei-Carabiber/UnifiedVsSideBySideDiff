// Run with: node tests/experiment.test.js
const assert = require("node:assert/strict");
const { shuffle, pickList, buildTrials, buildPractice, toCsv } = require("../app/experiment.js");
const { SCENARIOS, PRACTICE } = require("../app/scenarios.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

test("shuffle keeps every item exactly once and leaves the input alone", () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = shuffle(input);
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(out.slice().sort(), input);
});

test("shuffle actually changes the order", () => {
  const input = Array.from({ length: 16 }, (_, i) => i);
  const orders = new Set();
  for (let i = 0; i < 50; i++) orders.add(shuffle(input).join(","));
  assert.ok(orders.size > 40);
});

test("pickList gives both lists", () => {
  assert.equal(pickList(() => 0.1), "A");
  assert.equal(pickList(() => 0.9), "B");
});

test("each list is balanced: 8 tasks per layout, 4 correct and 4 incorrect in each", () => {
  for (const list of ["A", "B"]) {
    const trials = buildTrials(SCENARIOS, list);
    assert.equal(trials.length, 16);
    assert.equal(new Set(trials.map((t) => t.scenario.id)).size, 16);
    for (const layout of ["unified", "side_by_side"]) {
      const group = trials.filter((t) => t.layout === layout);
      assert.equal(group.length, 8, list + " " + layout);
      assert.equal(group.filter((t) => t.scenario.correct).length, 4, list + " " + layout);
    }
  }
});

test("the two lists show every scenario in opposite layouts", () => {
  const layoutOf = (list) =>
    Object.fromEntries(buildTrials(SCENARIOS, list).map((t) => [t.scenario.id, t.layout]));
  const a = layoutOf("A");
  const b = layoutOf("B");
  for (const s of SCENARIOS) assert.notEqual(a[s.id], b[s.id], s.id);
});

test("practice uses each layout once", () => {
  const practice = buildPractice(PRACTICE);
  assert.equal(practice.length, 2);
  assert.deepEqual(practice.map((t) => t.layout).sort(), ["side_by_side", "unified"]);
  assert.deepEqual(practice.map((t) => t.scenario.id), ["p01", "p02"]);
});

test("toCsv escapes commas, quotes and line breaks", () => {
  const csv = toCsv([
    { a: 1, b: "plain", c: true },
    { a: null, b: 'say "hi", ok', c: "two\nlines" },
  ]);
  assert.equal(csv, 'a,b,c\r\n1,plain,true\r\n,"say ""hi"", ok","two\nlines"\r\n');
  assert.equal(toCsv([]), "");
});

console.log("\n" + passed + " tests passed");
