// The screens of the experiment, in order:
// welcome -> background form -> instructions -> practice -> tasks -> end
//
// Needs config.js, scenarios.js, diff.js, render.js, experiment.js and
// storage.js loaded first.

const QUESTION =
  "Does this modification implement the request without introducing any unintended changes?";
const REQUEST_SUFFIX = " Everything else must stay the same.";

const app = document.getElementById("app");

const state = {
  participantId: null, // stays the same for this browser
  sessionId: null, // new for every sitting
  attemptNo: null, // 1 for the first sitting in this browser, 2 for the next...
  isTest: new URLSearchParams(location.search).get("test") === "1",
  track: null,
  list: null,
  inTask: false,
};

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

function show(...nodes) {
  const screen = el("div", "screen");
  screen.append(...nodes);
  app.replaceChildren(screen);
  window.scrollTo(0, 0);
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

// ---------- 1. welcome ----------

function welcomeScreen() {
  const wide = () => window.innerWidth >= CONFIG.MIN_WIDTH;

  const consent = el("input");
  consent.type = "checkbox";
  consent.id = "consent";
  const consentLabel = el("label", "check");
  consentLabel.append(consent, " I am at least 18 years old and I agree to take part.");

  const start = button("Start", backgroundScreen);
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
    "It is anonymous: we do not ask for your name or email.",
    "We record your answers, how long each one takes, and a few background questions.",
    "The data is used only for a university course report.",
    "Taking part is voluntary. You can stop at any time by closing the page; answers given up to that point are kept.",
  ];
  if (CONFIG.CONTACT) data.push("Questions? Contact " + CONFIG.CONTACT + ".");

  show(
    el("h1", null, "Reviewing changes: a short study"),
    el(
      "p",
      null,
      "Thank you for your interest. This study is part of a university course project. It looks at how people check changes made to short pieces of code or text."
    ),
    el("h2", null, "What you will do"),
    bulletList([
      "Answer a few background questions.",
      "Look at " + SCENARIOS.length + " short changes and say, for each one, whether it does what was asked.",
      "It takes about 10 minutes. No programming knowledge is needed.",
      "Please do it in one go, on a laptop or desktop, without interruptions.",
    ]),
    el("h2", null, "Your data"),
    bulletList(data),
    consentLabel,
    narrow,
    el("div", "actions", null)
  );
  app.querySelector(".actions").append(start);
  update();
}

// ---------- 2. background form ----------

function choiceField(name, question, options) {
  const field = el("fieldset", "field");
  field.append(el("legend", null, question));
  for (const [value, label] of options) {
    const input = el("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.required = true;
    const row = el("label", "check");
    row.append(input, " " + label);
    field.append(row);
  }
  return field;
}

function backgroundScreen() {
  const form = el("form");

  const ageField = el("div", "field");
  const age = el("input");
  age.type = "number";
  age.name = "age";
  age.id = "age";
  age.min = 18;
  age.max = 99;
  age.required = true;
  const ageLabel = el("label", "legend", "How old are you?");
  ageLabel.htmlFor = "age";
  ageField.append(ageLabel, age);

  const sample = el("pre", "sample", "def price(age):\n    if age < 12: return 5\n    return 10");
  const readsCode = choiceField(
    "reads_code",
    "Can you comfortably read simple code like the example below?",
    [
      ["yes", "Yes"],
      ["no", "No"],
    ]
  );
  readsCode.append(sample);

  form.append(
    ageField,
    choiceField("gender", "What is your gender?", [
      ["female", "Female"],
      ["male", "Male"],
      ["other", "Non-binary or other"],
      ["no_answer", "Prefer not to say"],
    ]),
    choiceField("occupation", "What do you do?", [
      ["student_cs", "Student in computer science or a related field"],
      ["student_other", "Student in another field"],
      ["professional_it", "I work in software or IT"],
      ["professional_other", "I work in another field"],
      ["other", "Other"],
    ]),
    choiceField("programming_experience", "How much programming experience do you have?", [
      ["none", "None"],
      ["lt1", "Less than 1 year"],
      ["1to3", "1 to 3 years"],
      ["3to5", "3 to 5 years"],
      ["gt5", "More than 5 years"],
    ]),
    choiceField(
      "diff_familiarity",
      "How often do you look at views that highlight the changes between two versions of a file or document (for example a \"diff\" on GitHub, or tracked changes in a text editor)?",
      [
        ["never", "Never"],
        ["rarely", "A few times ever"],
        ["monthly", "About every month"],
        ["weekly", "Every week or more"],
      ]
    ),
    readsCode
  );

  const submit = el("button", "primary", "Continue");
  submit.type = "submit";
  const actions = el("div", "actions");
  actions.append(submit);
  form.append(actions);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const answers = Object.fromEntries(new FormData(form));
    startSession(answers);
    instructionsScreen();
  });

  show(el("h1", null, "About you"), form);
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
    age: Number(answers.age),
    gender: answers.gender,
    occupation: answers.occupation,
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

function instructionsScreen() {
  const material =
    state.track === "code" ? "a short Python function" : "a short set of everyday rules";
  const practice = buildPractice(PRACTICE);

  show(
    el("h1", null, "How it works"),
    bulletList([
      "Each task shows a change request and a modification that was made to " + material + ".",
      "The modification is shown as a \"diff\": lines marked − on red are the old version, lines marked + on green are the new version. Unmarked lines did not change.",
      "Diffs come in two formats. In one, the old and new lines are in a single column. In the other, the old version is on the left and the new version is on the right. You will see both.",
      "Answer Yes if the modification does what was requested and nothing else. Answer No if anything else was changed as well.",
      "Answer as accurately as you can, without taking longer than you need. There is no time limit. Time is measured from the moment a task appears until you click Yes or No.",
      "An answer cannot be changed after you click. Between tasks you can pause for as long as you like.",
      "Please stay on this page while a task is open.",
    ]),
    el(
      "p",
      null,
      "First there are " + practice.length + " practice tasks. They do not count, and you will be told the right answer."
    ),
    actionsWith(button("Start practice", () => runTrials(practice, "practice", practiceDoneScreen)))
  );
}

function actionsWith(...nodes) {
  const box = el("div", "actions");
  box.append(...nodes);
  return box;
}

function practiceDoneScreen() {
  const trials = buildTrials(SCENARIOS, state.list);
  show(
    el("h1", null, "Practice finished"),
    el(
      "p",
      null,
      "The " + trials.length + " real tasks start now. From here on you will not be told whether your answer was right."
    ),
    actionsWith(button("Start", () => runTrials(trials, "main", endScreen)))
  );
}

// ---------- 4. tasks ----------

// Shows the trials one after the other, then calls done().
function runTrials(trials, phase, done) {
  let index = 0;

  function next() {
    if (index >= trials.length) {
      done();
      return;
    }
    const trial = trials[index];
    index++;
    taskScreen(trial, phase, index, trials.length, next);
  }
  next();
}

function taskScreen(trial, phase, number, total, next) {
  const s = trial.scenario;
  const label = phase === "practice" ? "Practice task " : "Task ";

  const diffSlot = el("div", "diff-slot");
  renderDiff(diffSlot, s[state.track].before, s[state.track].after, trial.layout, state.track);

  const request = el("div", "request");
  request.append(el("span", "request-label", "Change request"), el("span", null, s.request + REQUEST_SUFFIX));

  const yes = button("Yes", () => answer("yes"), "answer");
  const no = button("No", () => answer("no"), "answer");
  yes.disabled = true;
  no.disabled = true;
  const question = el("div", "question");
  question.append(el("p", null, QUESTION), actionsWith(yes, no));

  show(el("p", "progress", label + number + " of " + total), request, diffSlot, question);

  // Timing. The clock starts once the task has actually been painted, and
  // the buttons only work from that moment.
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

    if (phase === "practice") {
      showFeedback(value, isCorrect);
    } else {
      pauseScreen(number, total, next);
    }
  }

  // Practice only: keeps the task on screen and explains the right answer.
  function showFeedback(value, isCorrect) {
    const explanation = s.correct
      ? "Only the requested change was made, so the right answer is Yes."
      : "The requested change was made, but something else changed too: " +
        s.unintended +
        " So the right answer is No.";
    const box = el("div", "feedback " + (isCorrect ? "good" : "bad"));
    box.append(
      el("p", "feedback-title", "You answered " + (value === "yes" ? "Yes" : "No") + ". " + (isCorrect ? "That is right." : "That is not right.")),
      el("p", null, explanation),
      actionsWith(button("Next", next))
    );
    question.replaceWith(box);
  }
}

// Untimed break between two measured tasks.
function pauseScreen(number, total, next) {
  const last = number === total;
  show(
    el("p", "progress", "Task " + number + " of " + total + " done"),
    el("h1", null, "Answer saved"),
    el("p", null, last ? "That was the last task." : "Take a short break if you like. The next task starts as soon as you click the button."),
    actionsWith(button(last ? "Finish" : "Next task", next))
  );
}

// ---------- 5. end ----------

function downloadCsv() {
  const blob = new Blob([toCsv(Store.localRows())], { type: "text/csv" });
  const link = el("a");
  link.href = URL.createObjectURL(blob);
  link.download = "review-study-" + state.participantId.slice(0, 8) + ".csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

function endScreen() {
  const message = el("p", "save-status");
  const download = button("Download my answers (CSV)", downloadCsv, "secondary");

  function update(status) {
    if (!status.remote) {
      message.textContent =
        "Your answers are stored in this browser only. Please download the file and send it to the person who invited you.";
      download.hidden = false;
    } else if (status.rejected > 0) {
      message.textContent =
        "Some answers could not be saved online. Please download the file and send it to the person who invited you.";
      download.hidden = false;
    } else if (status.pending > 0) {
      message.textContent =
        "Saving your answers (" + status.pending + " left). Please keep this page open. If this does not finish, download the file and send it to the person who invited you.";
      download.hidden = false;
    } else {
      message.textContent = "All your answers have been saved. You can close this page now.";
      download.hidden = true;
    }
  }
  Store.onChange(update);
  update(Store.status());
  Store.flush();

  show(
    el("h1", null, "Thank you!"),
    el("p", null, "You have finished the study."),
    message,
    actionsWith(download)
  );
}

// Warn before leaving while a task is on screen.
window.addEventListener("beforeunload", (event) => {
  if (state.inTask) event.preventDefault();
});

welcomeScreen();
