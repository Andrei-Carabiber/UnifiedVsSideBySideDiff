// Stores every row in Supabase, and keeps it until the server has confirmed
// that it is stored.
//
// A new row first goes into an outbox in the browser's localStorage. The
// outbox is then sent one row at a time, in the order the rows were saved.
// A row only leaves the outbox once the server says it is stored. Until then
// it is sent again: every few seconds, when the connection comes back, and
// the next time this page is opened in the same browser. A row is never
// dropped.
//
// Needs config.js loaded first.

const Store = (() => {
  const OUTBOX_KEY = "ee_outbox";
  const RETRY_MS = 5000; // how often the outbox is sent again
  const REFUSED_WAIT_MS = 30000; // a row the server refused waits this long
  const TIMEOUT_MS = 15000; // a request without an answer counts as failed

  // Primary key column of each table, used to recognise a row.
  const KEYS = { sessions: "session_id", responses: "response_id" };

  // localStorage can be unavailable or full. A value that could not be
  // written there is kept in memory, and read from there, until a later
  // write succeeds.
  const memory = {};
  function read(key, fallback) {
    if (key in memory) return memory[key];
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      delete memory[key];
    } catch (e) {
      memory[key] = value;
    }
  }

  function rowId(item) {
    return item.row[KEYS[item.table]];
  }

  function removeFromOutbox(item) {
    const id = rowId(item);
    write(OUTBOX_KEY, read(OUTBOX_KEY, []).filter((x) => rowId(x) !== id));
  }

  // Returns
  //   "saved"    the row is in the database
  //   "retry"    the server could not be reached, or is overloaded
  //   "refused"  the server answered, but did not store the row
  async function send(item) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let status;
    let problem;
    try {
      const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/" + item.table, {
        method: "POST",
        headers: {
          apikey: CONFIG.SUPABASE_KEY,
          Authorization: "Bearer " + CONFIG.SUPABASE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(item.row),
        keepalive: true,
        signal: controller.signal,
      });
      if (res.ok) return "saved";
      status = res.status;
      problem = (await res.json().catch(() => null)) || {};
    } catch (e) {
      return "retry"; // offline, server unreachable, or no answer in time
    } finally {
      clearTimeout(timer);
    }
    // 23505 = a row with this id is already stored, i.e. an earlier attempt
    // got through but its confirmation never arrived.
    if (status === 409 && problem.code === "23505") return "saved";
    if (status === 408 || status === 429 || status >= 500) return "retry";
    console.warn("Row not stored, will try again:", item.table, status, problem);
    return "refused";
  }

  // When a refused row may be sent again, by row id.
  const waitUntil = {};

  let listeners = [];
  function notify() {
    for (const fn of listeners.slice()) fn();
  }

  // Sends the outbox in order. Stops when the server cannot be reached. A
  // refused row stays in the outbox and is skipped for a while, so that the
  // rows after it are still sent.
  async function sendOutbox() {
    for (;;) {
      const now = Date.now();
      const item = read(OUTBOX_KEY, []).find((x) => !(waitUntil[rowId(x)] > now));
      if (!item) return;
      const result = await send(item);
      if (result === "retry") return;
      if (result === "saved") {
        removeFromOutbox(item);
        delete waitUntil[rowId(item)];
      } else {
        waitUntil[rowId(item)] = Date.now() + REFUSED_WAIT_MS;
      }
      notify();
    }
  }

  // Starts sending the outbox, unless that is already going on. The returned
  // promise ends when this round of sending is over.
  let sending = null;
  function flush() {
    if (!sending) {
      sending = sendOutbox().finally(() => {
        sending = null;
      });
    }
    return sending;
  }

  function save(table, row) {
    write(OUTBOX_KEY, read(OUTBOX_KEY, []).concat([{ table, row }]));
    notify();
    flush();
  }

  // How many rows are not stored yet: all of them, or only those of one
  // session.
  function pending(sessionId) {
    const outbox = read(OUTBOX_KEY, []);
    if (!sessionId) return outbox.length;
    return outbox.filter((x) => x.row.session_id === sessionId).length;
  }

  // Calls fn whenever the outbox changes. Returns a function that stops it.
  function onChange(fn) {
    listeners.push(fn);
    return () => {
      listeners = listeners.filter((x) => x !== fn);
    };
  }

  if (typeof window !== "undefined") {
    setInterval(flush, RETRY_MS);
    window.addEventListener("online", () => flush());
    window.addEventListener("pagehide", () => flush());
    flush(); // rows left over from an earlier visit
  }

  return { save, flush, pending, onChange, read, write };
})();

// Lets the same file be loaded by Node for tests.
if (typeof module !== "undefined") {
  module.exports = { Store };
}
