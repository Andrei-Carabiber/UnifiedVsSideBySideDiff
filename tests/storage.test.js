// Run with: node tests/storage.test.js
//
// Loads storage.js with stand-ins for localStorage and for the server, to
// check what happens to a row when sending goes wrong. No real request is
// made.
const assert = require("node:assert/strict");

// ---------- stand-ins for the browser and the server ----------

let stored = {}; // what localStorage holds
let storageFull = false; // true = localStorage refuses to write
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => (key in stored ? stored[key] : null),
    setItem: (key, value) => {
      if (storageFull) throw new Error("QuotaExceededError");
      stored[key] = String(value);
    },
  },
});

global.CONFIG = { SUPABASE_URL: "https://db.example", SUPABASE_KEY: "public-key" };

let requests = []; // every request that reached the stand-in server
let server; // decides the answer to a request
global.fetch = (url, options) => {
  const request = { url, table: url.split("/").pop(), row: JSON.parse(options.body), options };
  requests.push(request);
  return server(request);
};

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body || {},
});
const accept = async () => reply(201);
const unreachable = async () => {
  throw new TypeError("Failed to fetch");
};
const answer = (status, code) => async () => reply(status, { code });

console.warn = () => {}; // storage.js reports refused rows; not needed here

// A fresh copy of storage.js, like a page load. localStorage is kept.
function loadStore() {
  const path = require.resolve("../app/storage.js");
  delete require.cache[path];
  return require(path).Store;
}

const session = (id) => ({ session_id: id, track: "text" });
const response = (id, sessionId) => ({ response_id: id, session_id: sessionId, answer: "yes" });
const sentIds = () => requests.map((r) => r.row.response_id || r.row.session_id);

// ---------- tests ----------

const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

test("a row is sent to its table and leaves the outbox once the server confirms", async () => {
  const Store = loadStore();
  server = accept;
  Store.save("sessions", session("s1"));
  assert.equal(Store.pending(), 1);
  await Store.flush();
  assert.equal(Store.pending(), 0);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "https://db.example/rest/v1/sessions");
  assert.deepEqual(requests[0].row, session("s1"));
  assert.equal(requests[0].options.method, "POST");
  assert.equal(requests[0].options.headers.apikey, "public-key");
  assert.equal(requests[0].options.keepalive, true);
});

test("rows are sent in the order they were saved", async () => {
  const Store = loadStore();
  server = accept;
  Store.save("sessions", session("s1"));
  Store.save("responses", response("r1", "s1"));
  Store.save("responses", response("r2", "s1"));
  await Store.flush();
  assert.deepEqual(sentIds(), ["s1", "r1", "r2"]);
  assert.equal(Store.pending(), 0);
});

test("nothing is lost while the server cannot be reached", async () => {
  const Store = loadStore();
  server = unreachable;
  Store.save("sessions", session("s1"));
  Store.save("responses", response("r1", "s1"));
  Store.save("responses", response("r2", "s1"));
  await Store.flush();
  assert.equal(Store.pending(), 3);
  // sending stops at the first failure, so the session still goes first later
  assert.deepEqual(sentIds(), ["s1"]);

  requests = [];
  server = accept;
  await Store.flush();
  assert.deepEqual(sentIds(), ["s1", "r1", "r2"]);
  assert.equal(Store.pending(), 0);
});

test("a server error (5xx) or 'too many requests' is tried again", async () => {
  for (const status of [500, 503, 429]) {
    stored = {};
    requests = [];
    const Store = loadStore();
    server = answer(status);
    Store.save("sessions", session("s1"));
    await Store.flush();
    assert.equal(Store.pending(), 1, "kept after " + status);
    server = accept;
    await Store.flush();
    assert.equal(Store.pending(), 0, "stored after " + status);
  }
});

test("a row that is already in the database counts as stored", async () => {
  const Store = loadStore();
  server = answer(409, "23505"); // duplicate key
  Store.save("responses", response("r1", "s1"));
  await Store.flush();
  assert.equal(Store.pending(), 0);
});

test("a refused row is kept, the rows after it still go out, and it is sent again later", async () => {
  const Store = loadStore();
  server = async (request) => (request.row.response_id === "r1" ? reply(400, { code: "23514" }) : reply(201));
  Store.save("responses", response("r1", "s1"));
  Store.save("responses", response("r2", "s1"));
  await Store.flush();
  assert.deepEqual(sentIds(), ["r1", "r2"]);
  assert.equal(Store.pending(), 1);

  // not sent again straight away...
  requests = [];
  await Store.flush();
  assert.deepEqual(sentIds(), []);

  // ...but again after the wait, and stored once the server takes it
  const realNow = Date.now;
  Date.now = () => realNow() + 31000;
  try {
    server = accept;
    await Store.flush();
  } finally {
    Date.now = realNow;
  }
  assert.deepEqual(sentIds(), ["r1"]);
  assert.equal(Store.pending(), 0);
});

test("an answer whose session is missing (409, foreign key) is not taken for stored", async () => {
  const Store = loadStore();
  server = answer(409, "23503");
  Store.save("responses", response("r1", "s1"));
  await Store.flush();
  assert.equal(Store.pending(), 1);
});

test("unsent rows survive closing the page and go out on the next visit", async () => {
  let Store = loadStore();
  server = unreachable;
  Store.save("sessions", session("s1"));
  Store.save("responses", response("r1", "s1"));
  await Store.flush();

  Store = loadStore(); // the page is opened again
  requests = [];
  server = accept;
  assert.equal(Store.pending(), 2);
  await Store.flush();
  assert.deepEqual(sentIds(), ["s1", "r1"]);
  assert.equal(Store.pending(), 0);
});

test("rows are still sent when localStorage cannot be written", async () => {
  storageFull = true;
  const Store = loadStore();
  server = unreachable;
  Store.save("sessions", session("s1"));
  Store.save("responses", response("r1", "s1"));
  await Store.flush();
  assert.equal(Store.pending(), 2);
  server = accept;
  await Store.flush();
  assert.equal(Store.pending(), 0);
  assert.equal(Store.read("anything", "fallback"), "fallback");
  Store.write("ee_attempts", 2);
  assert.equal(Store.read("ee_attempts", 0), 2);
});

test("a request that never gets an answer is given up and sent again", async () => {
  const Store = loadStore();
  // the server never answers; the request only ends when it is aborted
  server = (request) =>
    new Promise((resolve, reject) => {
      request.options.signal.addEventListener("abort", () => reject(new Error("aborted")));
    });
  // make the 15 second limit pass at once
  const realSetTimeout = global.setTimeout;
  global.setTimeout = (fn, ms) => realSetTimeout(fn, ms >= 1000 ? 0 : ms);
  try {
    Store.save("sessions", session("s1"));
    await Store.flush();
  } finally {
    global.setTimeout = realSetTimeout;
  }
  assert.equal(Store.pending(), 1);
  server = accept;
  await Store.flush();
  assert.equal(Store.pending(), 0);
});

test("pending can count the rows of one session only", async () => {
  const Store = loadStore();
  server = unreachable;
  Store.save("sessions", session("old"));
  Store.save("sessions", session("new"));
  Store.save("responses", response("r1", "new"));
  await Store.flush();
  assert.equal(Store.pending(), 3);
  assert.equal(Store.pending("new"), 2);
  assert.equal(Store.pending("old"), 1);
  assert.equal(Store.pending("other"), 0);
});

test("listeners hear about saving and storing, and can stop listening", async () => {
  const Store = loadStore();
  server = accept;
  const seen = [];
  const stop = Store.onChange(() => seen.push(Store.pending()));
  Store.save("sessions", session("s1"));
  await Store.flush();
  assert.deepEqual(seen, [1, 0]);
  stop();
  Store.save("sessions", session("s2"));
  await Store.flush();
  assert.deepEqual(seen, [1, 0]);
});

(async () => {
  for (const [name, fn] of tests) {
    stored = {};
    storageFull = false;
    requests = [];
    await fn();
    console.log("ok - " + name);
  }
  console.log("\n" + tests.length + " tests passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
