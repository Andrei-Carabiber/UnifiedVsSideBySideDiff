// The screens of the experiment, in order:
// welcome -> three questions -> instructions -> practice -> tasks -> end
//
// Needs config.js, scenarios.js, diff.js, render.js, experiment.js and
// storage.js loaded first.

const QUESTION =
  "Does this modification implement the request without introducing any unintended changes?";
const REQUEST_SUFFIX = " Everything else must stay the same.";

// Clicks in the first moments of a task are ignored, so a double click on
// the previous answer cannot answer the next task by accident.
const MIN_ANSWER_MS = 400;

const app = document.getElementById("app");

const state = {
  participantId: null, // stays the same for this browser
  sessionId: null, // new for every sitting
  attemptNo: null, // 1 for the first sitting in this browser, 2 for the next...
  isTest: new URLSearchParams(location.search).get("test") === "1",
  track: null,
  list: null,
  inTask: false,
  breakRequested: false,
};

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

// ---------- small building blocks ----------

function box(className, ...nodes) {
  const node = el("div", className);
  node.append(...nodes);
  return node;
}

function button(label, onClick, className) {
  const b = el("button", className || "primary", label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function bulletList(items) {
  const ul = el("ul");
  for (const item of items) ul.append(el("li", null, item));
  return ul;
}

// The study name.
function brand() {
  return box("brand", el("span", null, "Review study"));
}

// Text screens sit in a narrow card; task screens use the full width.
function show(kind, ...nodes) {
  const screen = el("div", "screen " + kind);
  screen.append(...nodes);
  app.replaceChildren(screen);
  window.scrollTo(0, 0);
}

function showCard(...nodes) {
  show("narrow", brand(), box("card", ...nodes));
}

// ---------- 1. welcome ----------

function welcomeScreen() {
  const wide = () => window.innerWidth >= CONFIG.MIN_WIDTH;

  const consent = el("input");
  consent.type = "checkbox";
  consent.id = "consent";
  const consentLabel = el("label", "consent");
  consentLabel.append(consent, el("span", null, "I am at least 18 years old and I agree to take part."));

  const start = button("Start", questionsScreen);
  const narrow = el(
    "p",
    "warning",
    "This study needs a laptop or desktop screen. Please make this window wider, or open the page on a computer."
  );

  function update() {
    narrow.hidden = wide();
    start.disabled = !(consent.checked && wide());
  }
  consent.addEventListener("change", update);
  window.addEventListener("resize", update);

  const data = [
    "Anonymous: no name, no email. A random ID is kept in this browser to recognise a repeat visit.",
    "Your answers to the 3 questions.",
    "For each task: your answer, how long it took, and whether you switched to another tab.",
    "Your browser type and window size, and the time of each answer.",
    "Used only for a university course report.",
    "Voluntary. Close the page to stop; answers given so far are kept.",
  ];

  showCard(
    el("h1", null, "Can you spot what changed?"),
    el(
      "p",
      "lead",
      "A short study on how people check changes made to small pieces of code and text. No programming knowledge needed."
    ),
    box(
      "columns",
      box(
        "panel",
        el("h2", null, "What you will do"),
        bulletList([
          "Answer 3 quick questions.",
          "Check " + SCENARIOS.length + " small changes.",
          "About 10 minutes, in one go, on a laptop or desktop.",
        ])
      ),
      box("panel", el("h2", null, "Your data"), bulletList(data))
    ),
    consentLabel,
    narrow,
    box("actions", start)
  );
  update();
}

// ---------- 2. three questions ----------

// A question answered by picking one of a few options.
function choiceField(name, question, options) {
  const field = el("fieldset", "field");
  field.dataset.name = name;
  field.append(el("legend", null, question));
  const chips = el("div", "chips");
  for (const [value, label] of options) {
    const input = el("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    const chip = el("label", "chip");
    chip.append(input, el("span", null, label));
    chips.append(chip);
  }
  field.append(chips);
  return field;
}

function questionsScreen() {
  const form = el("form");
  form.noValidate = true;

  const readsCode = choiceField("reads_code", "Can you easily read code like this?", [
    ["yes", "Yes"],
    ["no", "No"],
  ]);
  readsCode
    .querySelector("legend")
    .after(el("pre", "sample", "def price(age):\n    if age < 12: return 5\n    return 10"));

  const fields = [
    choiceField("programming_experience", "How much programming experience do you have?", [
      ["none", "None"],
      ["lt1", "Less than 1 year"],
      ["1to3", "1 to 3 years"],
      ["3to5", "3 to 5 years"],
      ["gt5", "More than 5 years"],
    ]),
    choiceField(
      "diff_familiarity",
      "How often do you review \"diffs\", i.e. views that highlight what changed between two versions of a file?",
      [
        ["never", "Never"],
        ["rarely", "A few times ever"],
        ["monthly", "About every month"],
        ["weekly", "Every week or more"],
      ]
    ),
    readsCode,
  ];

  const missing = el("p", "warning", "Please answer all three questions.");
  missing.hidden = true;
  const submit = el("button", "primary", "Continue");
  submit.type = "submit";
  form.append(...fields, missing, box("actions", submit));

  // Clear the "please answer" marks as soon as a question gets answered.
  form.addEventListener("change", (event) => {
    event.target.closest(".field").classList.remove("missing");
    if (!form.querySelector(".field.missing")) missing.hidden = true;
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const answers = Object.fromEntries(new FormData(form));
    let complete = true;
    for (const field of fields) {
      const answered = field.dataset.name in answers;
      field.classList.toggle("missing", !answered);
      if (!answered) complete = false;
    }
    missing.hidden = complete;
    if (!complete) return;
    startSession(answers);
    instructionsScreen();
  });

  showCard(el("h1", null, "Three quick questions"), form);
}

// Creates the session and saves it. A session is one sitting: reloading the
// page or coming back later starts a new one, with the same participant id.
function startSession(answers) {
  state.participantId = Store.read("ee_participant_id", null);
  if (!state.participantId) {
    state.participantId = uuid();
    Store.write("ee_participant_id", state.participantId);
  }
  state.attemptNo = Store.read("ee_attempts", 0) + 1;
  Store.write("ee_attempts", state.attemptNo);

  state.sessionId = uuid();
  state.track = answers.reads_code === "yes" ? "code" : "text";
  state.list = pickList();

  Store.save("sessions", {
    session_id: state.sessionId,
    participant_id: state.participantId,
    attempt_no: state.attemptNo,
    is_test: state.isTest,
    track: state.track,
    list: state.list,
    programming_experience: answers.programming_experience,
    diff_familiarity: answers.diff_familiarity,
    reads_code: answers.reads_code === "yes",
    start_window_w: window.innerWidth,
    start_window_h: window.innerHeight,
    user_agent: navigator.userAgent,
    app_version: CONFIG.APP_VERSION,
    started_at: new Date().toISOString(),
  });
}

// ---------- 3. instructions ----------

function step(number, title, text) {
  return box("step", el("span", "step-number", number), el("h2", null, title), el("p", null, text));
}

function instructionsScreen() {
  const practice = buildPractice(PRACTICE);
  showCard(
    el("h1", null, "How it works"),
    box(
      "steps",
      step("1", "Read the request", "It says what should change."),
      step("2", "Check the change", "− red is the old version, + green is the new one."),
      step("3", "Answer", "Yes if only the request was done. No if anything else changed too.")
    ),
    el("p", "note", "Each task is timed and answers are final, so be accurate but do not linger."),
    box(
      "actions",
      button("Try " + practice.length + " practice tasks", () => runTrials(practice, "practice", practiceDoneScreen))
    )
  );
}

// The real tasks only start once the server has stored everything this
// session has saved so far (the three questions and the practice answers).
// That shows saving works for this participant before any answer that counts
// is given.
function practiceDoneScreen() {
  const trials = buildTrials(SCENARIOS, state.list);

  const start = button("Start", () => {
    stopWatching();
    runTrials(trials, "main", endScreen);
  });
  const waiting = el(
    "p",
    "warning",
    "Waiting for the connection to our server. Please check your internet connection. The Start button unlocks by itself."
  );

  // The message only appears when storing takes more than a moment.
  let slow = false;
  function update() {
    const stored = Store.pending(state.sessionId) === 0;
    start.disabled = !stored;
    waiting.hidden = stored || !slow;
  }
  const stopWatching = Store.onChange(update);
  setTimeout(() => {
    slow = true;
    update();
  }, 2000);
  update();
  Store.flush();

  showCard(
    el("h1", null, "Ready?"),
    el(
      "p",
      "lead",
      "Now the " + trials.length + " real tasks. You will no longer be told whether you were right."
    ),
    waiting,
    box("actions", start)
  );
}

// ---------- 4. tasks ----------

// Shows the trials one after the other, then calls done(). In the main
// phase, a break the participant asked for is taken between two tasks.
function runTrials(trials, phase, done) {
  let index = 0;

  function next() {
    if (index >= trials.length) {
      done();
      return;
    }
    if (state.breakRequested) {
      state.breakRequested = false;
      breakScreen(index, trials.length, next);
      return;
    }
    const trial = trials[index];
    index++;
    taskScreen(trial, phase, index, trials.length, next);
  }
  next();
}

// The break button never stops the clock of the task on screen. It only
// asks for a pause before the next task, so response times stay clean.
function breakButton() {
  const b = el("button", "ghost");
  b.type = "button";
  function update() {
    b.textContent = state.breakRequested ? "Break after this task ✓" : "Take a break";
    b.classList.toggle("on", state.breakRequested);
    b.title = state.breakRequested
      ? "Click to cancel the break"
      : "Pause after you answer this task";
  }
  b.addEventListener("click", () => {
    state.breakRequested = !state.breakRequested;
    update();
  });
  update();
  return b;
}

function taskScreen(trial, phase, number, total, next) {
  const s = trial.scenario;
  const practice = phase === "practice";

  const diffSlot = el("div", "diff-slot");
  renderDiff(diffSlot, s[state.track].before, s[state.track].after, trial.layout, state.track);

  const request = box(
    "request",
    el("span", "request-label", "Change request"),
    el("p", null, s.request + REQUEST_SUFFIX)
  );

  const yes = button("Yes", () => answer("yes"), "answer");
  const no = button("No", () => answer("no"), "answer");
  yes.disabled = true;
  no.disabled = true;
  const question = box("question", el("p", null, QUESTION), box("answers", yes, no));

  const side = box("top-side", el("span", "progress-text", (practice ? "Practice " : "Task ") + number + " of " + total));
  if (!practice && number < total) side.append(breakButton());
  const fill = el("i");
  fill.style.width = ((number - 1) / total) * 100 + "%";

  show("wide", box("topbar", brand(), side), box("progress-bar", fill), request, diffSlot, question);

  // Timing. The clock starts once the task has actually been painted.
  let startedAt = null;
  let hiddenSince = null;
  let hiddenMs = 0;
  let hiddenCount = 0;

  function onVisibility() {
    if (document.hidden) {
      hiddenSince = performance.now();
      hiddenCount++;
    } else if (hiddenSince !== null) {
      hiddenMs += performance.now() - hiddenSince;
      hiddenSince = null;
    }
  }
  document.addEventListener("visibilitychange", onVisibility);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      startedAt = performance.now();
      state.inTask = true;
      yes.disabled = false;
      no.disabled = false;
    })
  );

  function answer(value) {
    if (startedAt === null) return;
    const rt = performance.now() - startedAt;
    if (rt < MIN_ANSWER_MS) return;
    startedAt = null;
    state.inTask = false;
    document.removeEventListener("visibilitychange", onVisibility);
    yes.disabled = true;
    no.disabled = true;

    const isCorrect = (value === "yes") === s.correct;
    Store.save("responses", {
      response_id: uuid(),
      session_id: state.sessionId,
      participant_id: state.participantId,
      phase,
      trial_index: number,
      scenario_id: s.id,
      track: state.track,
      layout: trial.layout,
      scenario_correct: s.correct,
      changed_lines: s.changedLines,
      answer: value,
      is_correct: isCorrect,
      rt_ms: Math.round(rt),
      hidden_ms: Math.round(hiddenMs),
      hidden_count: hiddenCount,
      window_w: window.innerWidth,
      answered_at: new Date().toISOString(),
    });

    if (practice) {
      showFeedback(value, isCorrect);
    } else {
      next();
    }
  }

  // Practice only: keeps the task on screen and explains the right answer.
  function showFeedback(value, isCorrect) {
    const explanation = s.correct
      ? "Only the requested change was made, so the right answer is Yes."
      : "The request was done, but something else changed too: " +
        s.unintended.charAt(0).toLowerCase() +
        s.unintended.slice(1) +
        " So the right answer is No.";
    const text = box(
      "feedback-text",
      el("p", "feedback-title", (isCorrect ? "Right. " : "Not quite. ") + "You answered " + (value === "yes" ? "Yes" : "No") + "."),
      el("p", null, explanation)
    );
    question.replaceWith(box("feedback " + (isCorrect ? "good" : "bad"), text, button("Next", next)));
  }
}

function breakScreen(done, total, next) {
  showCard(
    el("h1", null, "Paused"),
    el(
      "p",
      "lead",
      done + " of " + total + " tasks done. Take your time. The next task starts when you click Continue."
    ),
    box("actions", button("Continue", next))
  );
}

// ---------- 5. end ----------

// Stays on "saving" until the server has stored every answer of this session.
function endScreen() {
  const mark = el("div", "done-mark");
  const message = el("p", "lead");

  let slow = false;
  function update() {
    const left = Store.pending(state.sessionId);
    mark.textContent = left === 0 ? "✓" : "…";
    mark.classList.toggle("saving", left > 0);
    if (left === 0) {
      message.textContent = "All your answers have been saved. You can close this page now.";
    } else {
      message.textContent =
        "Saving your answers (" + left + " left). Please keep this page open." +
        (slow
          ? " This is taking longer than usual. Please check your internet connection; saving finishes by itself."
          : "");
    }
  }
  Store.onChange(update);
  setTimeout(() => {
    slow = true;
    update();
  }, 8000);
  update();
  Store.flush();

  showCard(mark, el("h1", null, "Thank you!"), message);
}

// Warn before leaving while a task is on screen, or while answers of this
// session are not stored yet.
window.addEventListener("beforeunload", (event) => {
  const unsaved = state.sessionId !== null && Store.pending(state.sessionId) > 0;
  if (state.inTask || unsaved) event.preventDefault();
});

welcomeScreen();
