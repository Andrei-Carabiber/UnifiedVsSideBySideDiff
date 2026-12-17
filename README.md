# Unified vs. side-by-side diff

Experiment 2, Experimentation & Evaluation 2026.

Does the layout of a diff (unified or side-by-side) affect how accurately and
how quickly people spot an unintended modification?

This repository is the reproduction package of the report. It contains the
experiment application, the raw data, the analysis scripts, and every table
and figure of the report.

## Contents

| Path | What it is |
| --- | --- |
| `app/` | The experiment: a static web application (plain HTML, CSS, JavaScript, no build step). |
| `app/scenarios.js` | The 16 measured scenarios and 2 practice scenarios, each as Python code and as plain text. |
| `app/experiment.js` | Counterbalancing (lists A and B) and randomisation of the task order. |
| `app/diff.js`, `app/render.js` | The line diff and the two layouts. |
| `app/storage.js`, `app/config.js` | Saving every answer to a Supabase database. |
| `tests/` | Unit tests of the diff, the design logic and the saving. |
| `data/` | Raw data, exactly as exported from the database. |
| `analysis/analyze.py` | Cleans the data and produces all tables and figures of the results section. |
| `analysis/design_figure.py` | Draws the design diagram (Figure 1 of the report). |
| `results/` | Output of the two scripts, as used in the report. |
| `requirements.txt` | Python packages for the analysis, with versions. |

## Reproduce the results of the report

Needs Python 3.11 or newer (run with 3.14).

```bash
git clone https://github.com/Andrei-Carabiber/UnifiedVsSideBySideDiff.git
cd UnifiedVsSideBySideDiff
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python analysis/analyze.py           # tables, Figures 2 and 3, summary.txt
python analysis/design_figure.py     # Figure 1
```

`analyze.py` prints every number of the report and writes the same text to
`results/summary.txt`. It takes a few seconds. Running it again overwrites the
files in `results/` with identical content.

| Report | File in `results/` |
| --- | --- |
| Figure 1 (design) | `fig_design.png` |
| Figure 2 (accuracy and time per layout) | `fig_layout_comparison.png` |
| Figure 3 (accuracy per scenario) | `fig_accuracy_by_scenario.png` |
| Table 1 (participants) | `participants_experience.csv`, `participants_diff_familiarity.csv` |
| Table 2 (descriptive statistics) | `descriptive.csv`, `per_participant.csv` |
| Table 3 (accuracy by kind of modification) | `accuracy_by_modification.csv` |
| Table 4 (tests) | `inferential.csv` |
| Counterbalancing check (section 4.2) | `difference_by_list.csv` |
| Section 2.3 and 2.5 (numbers of sessions, exclusions, durations) | `summary.txt` |

## Data

`data/sessions_rows.csv`: one row per sitting (21 rows).

| Column | Meaning |
| --- | --- |
| `session_id` | Random ID of the sitting. |
| `participant_id` | Random ID kept in the browser. It identifies a browser, not a person. |
| `attempt_no` | How many sittings were started in this browser so far. |
| `is_test` | `true` if the page was opened with `?test=1` (my own test runs). |
| `track` | `code` or `text`, from the answer to "Can you easily read code like this?". |
| `list` | Counterbalancing list `A` or `B`, picked at random. |
| `programming_experience` | `none`, `lt1`, `1to3`, `3to5`, `gt5` (years). |
| `diff_familiarity` | `never`, `rarely`, `monthly`, `weekly`. |
| `reads_code` | The answer that decides the track. |
| `start_window_w`, `start_window_h` | Browser window size in pixels at the start. |
| `user_agent` | Browser and operating system. |
| `app_version` | Version of the application and materials (always 1.1). |
| `started_at` | Time on the participant's computer when the three questions were submitted (UTC). |
| `received_at` | Time the database stored the row. |

`data/responses_rows.csv`: one row per answer (326 rows).

| Column | Meaning |
| --- | --- |
| `response_id`, `session_id`, `participant_id` | IDs. `session_id` links to the sessions file. |
| `phase` | `practice` (2 tasks with feedback) or `main` (16 measured tasks). |
| `trial_index` | Position of the task in its phase, starting at 1. |
| `scenario_id` | `s01`–`s16` or `p01`–`p02`, see `app/scenarios.js`. |
| `track` | `code` or `text`. |
| `layout` | `unified` or `side_by_side`: the independent variable. |
| `scenario_correct` | `true` if the modification only does what was requested (right answer: Yes). |
| `changed_lines` | Number of lines that differ between before and after. |
| `answer` | `yes` or `no`. |
| `is_correct` | Whether the answer is right: first dependent variable. |
| `rt_ms` | Milliseconds from the task being painted to the click: second dependent variable. |
| `hidden_ms`, `hidden_count` | How long and how often the browser tab was hidden during the task. |
| `window_w` | Browser window width at the time of the answer. |
| `answered_at`, `received_at` | Time of the answer on the participant's computer, and when the database stored it. |

The files contain everything that was collected, including test, unfinished
and excluded sessions. `analyze.py` applies these rules, in this order:

1. Sessions with `is_test = true` are dropped (1 session).
2. Only `phase = main` answers are analysed.
3. A session counts only if all 16 measured tasks were answered (3 sessions
   stopped before the first measured task).
4. One complete session is one participant. `participant_id` identifies a
   browser: several people did the study on my laptop (ID starting with
   `8611e752`), so its sessions are different participants.
5. A session with a median response time under 2 seconds is dropped, because
   the tasks cannot be read that fast (1 session: median 0.7 s, 9 of 16
   correct). The tests are also reported with this session included.
6. Accuracy uses all answers. Response time uses only correct answers given
   without hiding the tab, summarised per participant and layout by the median.

This leaves 16 participants and 256 answers.

## Run the experiment

The deployed version is at
<https://andrei-carabiber.github.io/UnifiedVsSideBySideDiff/>.
Add `?test=1` to the address to mark a run as a test.

To run it locally, serve the `app/` folder with any static web server, then
open the printed address in a window at least 1140 pixels wide:

```bash
python3 -m http.server 8000 --directory app
# open http://localhost:8000/?test=1
```

Answers go to the Supabase project named in `app/config.js`. The key in that
file is the public key: the database only accepts new rows from it and does
not allow reading, changing or deleting. To collect data in your own project,
create two tables `sessions` and `responses` with the columns listed above,
allow inserts only, and put your project URL and public key in `config.js`.
The data was taken out through the Supabase dashboard as CSV.

## Run the tests

Needs Node.js 18 or newer. No packages to install.

```bash
node tests/diff.test.js
node tests/experiment.test.js
node tests/storage.test.js
```
