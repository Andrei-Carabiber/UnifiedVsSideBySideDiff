// Saves rows as soon as they exist, so nothing is lost if a participant
// closes the page halfway.
//
// Every row goes to two places:
//   1. a log in the browser's localStorage (used for the CSV download)
//   2. an outbox that is sent to Supabase one row at a time
// A row stays in the outbox until the server confirms it, and sending is
// retried every few seconds, so a short network problem loses nothing.
//
// Needs config.js loaded first.

const Store = (() => {
  const LOG_KEY = "ee_log";
  const OUTBOX_KEY = "ee_outbox";
  const FAILED_KEY = "ee_failed";
  const RETRY_MS = 5000;

  // Primary key column of each table, used to recognise a row.
  const KEYS = { sessions: "session_id", responses: "response_id" };

  // localStorage can be unavailable (private mode); fall back to memory.
  const memory = {};
  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return key in memory ? memory[key] : fallback;
    }
  }
  function write(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // kept in memory only
    }
  }

  function remoteEnabled() {
    return Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);
  }

  function rowId(item) {
    return item.row[KEYS[item.table]];
  }

  function removeFromOutbox(item) {
    const id = rowId(item);
    write(OUTBOX_KEY, read(OUTBOX_KEY, []).filter((x) => rowId(x) !== id));
  }

  // Returns "saved", "retry" (temporary problem) or "rejected" (the server
  // refused the row and trying again will not help).
  async function send(item) {
    let res;
    try {
      res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/" + item.table, {
        method: "POST",
        headers: {
          apikey: CONFIG.SUPABASE_KEY,
          Authorization: "Bearer " + CONFIG.SUPABASE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(item.row),
        keepalive: true,
      });
    } catch (e) {
      return "retry"; // offline or server unreachable
    }
    // 409 = a row with this id already exists, i.e. an earlier attempt got
    // through but we never saw the confirmation.
    if (res.ok || res.status === 409) return "saved";
    if (res.status === 429 || res.status >= 500) return "retry";
    return "rejected";
  }

  let flushing = false;
  let listeners = [];

  function notify() {
    for (const fn of listeners) fn(status());
  }

  // Sends the outbox in order. Stops at the first temporary failure.
  async function flush() {
    if (flushing || !remoteEnabled()) return;
    flushing = true;
    try {
      for (;;) {
        const outbox = read(OUTBOX_KEY, []);
        if (outbox.length === 0) break;
        const item = outbox[0];
        const result = await send(item);
        if (result === "retry") break;
        removeFromOutbox(item);
        if (result === "rejected") {
          write(FAILED_KEY, read(FAILED_KEY, []).concat([item]));
        }
        notify();
      }
    } finally {
      flushing = false;
      notify();
    }
  }

  function save(table, row) {
    const item = { table, row };
    write(LOG_KEY, read(LOG_KEY, []).concat([item]));
    if (remoteEnabled()) {
      write(OUTBOX_KEY, read(OUTBOX_KEY, []).concat([item]));
      flush();
    }
  }

  function status() {
    return {
      remote: remoteEnabled(),
      pending: read(OUTBOX_KEY, []).length,
      rejected: read(FAILED_KEY, []).length,
    };
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  // Everything this browser has recorded, as flat rows: one per answer,
  // with the columns of its session added.
  function localRows() {
    const log = read(LOG_KEY, []);
    const sessions = {};
    for (const item of log) {
      if (item.table === "sessions") sessions[item.row.session_id] = item.row;
    }
    return log
      .filter((item) => item.table === "responses")
      .map((item) => Object.assign({}, sessions[item.row.session_id], item.row));
  }

  if (typeof window !== "undefined") {
    setInterval(flush, RETRY_MS);
    window.addEventListener("online", flush);
  }

  return { save, flush, status, onChange, localRows, read, write };
})();
