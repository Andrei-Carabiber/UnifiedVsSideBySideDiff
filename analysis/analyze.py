"""Analysis for the diff-layout experiment.

Reads   data/sessions_rows.csv and data/responses_rows.csv  (CSV exports of
        the two Supabase tables, see README.md)
Writes  results/*.csv   the tables of the report
        results/*.png   the figures of the report
        results/summary.txt   everything printed below

Run from the repository root:   python analysis/analyze.py

Rules applied to the raw data (also listed in the report, section 2.5):
  1. Sessions opened with ?test=1 (is_test) are dropped.
  2. Only the measured tasks count (phase == "main"), not the practice.
  3. A session counts only if all 16 measured tasks were answered.
  4. One complete session = one participant. participant_id identifies a
     browser, not a person: several people did the study on the
     experimenter's laptop (SHARED_BROWSER), so its sessions are different
     participants. For any other browser only the first complete session
     would be used (this never happened).
  5. A session whose median response time is below MIN_MEDIAN_RT_S is
     dropped: the tasks cannot be read that fast, so the answers are guesses.
     The tests are also reported with these sessions included.
  6. Accuracy uses every answer of the kept sessions.
  7. Response time uses only correct answers given without leaving the
     browser tab (hidden_ms == 0), and each participant is summarised by the
     median time per layout, so single very long times have little weight.
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "results"
OUT.mkdir(exist_ok=True)

N_TASKS = 16
MIN_MEDIAN_RT_S = 2.0
SHARED_BROWSER = "8611e752-5042-400f-9be9-0d8ddb50bb32"  # the experimenter's laptop
LAYOUTS = ["unified", "side_by_side"]
LAYOUT_NAME = {"unified": "Unified", "side_by_side": "Side-by-side"}
COLOR = {"unified": "#4C72B0", "side_by_side": "#DD8452"}
TRACK_MARKER = {"code": "o", "text": "s"}

plt.rcParams.update(
    {
        "font.size": 15,
        "axes.titlesize": 16,
        "axes.labelsize": 15,
        "xtick.labelsize": 14,
        "ytick.labelsize": 14,
        "legend.fontsize": 13,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "savefig.dpi": 200,
        "savefig.bbox": "tight",
    }
)

lines = []


def say(text=""):
    print(text)
    lines.append(str(text))


def as_bool(series):
    return series.astype(str).str.strip().str.lower().isin(["true", "t", "1"])


# ---------------------------------------------------------------- load

sessions = pd.read_csv(DATA / "sessions_rows.csv")
responses = pd.read_csv(DATA / "responses_rows.csv")
for col in ["is_test", "reads_code"]:
    sessions[col] = as_bool(sessions[col])
for col in ["is_correct", "scenario_correct"]:
    responses[col] = as_bool(responses[col])
sessions["started_at"] = pd.to_datetime(sessions["started_at"], utc=True, format="mixed")

say("RAW DATA")
say(f"sessions: {len(sessions)}   responses: {len(responses)}")

# ---------------------------------------------------------------- clean

real = sessions[~sessions["is_test"]]
main = responses[(responses["phase"] == "main") & responses["session_id"].isin(real["session_id"])]
main = main.drop_duplicates(["session_id", "scenario_id"])
answered = main.groupby("session_id").size()
complete_ids = answered[answered == N_TASKS].index
complete = real[real["session_id"].isin(complete_ids)].sort_values("started_at")
repeat = complete.duplicated("participant_id", keep="first") & (complete["participant_id"] != SHARED_BROWSER)
candidates = complete[~repeat]
median_rt = main.groupby("session_id")["rt_ms"].median() / 1000
too_fast = candidates["session_id"].map(median_rt) < MIN_MEDIAN_RT_S
kept = candidates[~too_fast]

say(f"test sessions dropped: {int(sessions['is_test'].sum())}")
say(f"real sessions: {len(real)}, of which complete (16 answers): {len(complete)}")
say(f"repeat sessions from the same (not shared) browser dropped: {int(repeat.sum())}")
for sid in candidates.loc[too_fast, "session_id"]:
    m = main[main["session_id"] == sid]
    say(f"session dropped for guessing: median time {m['rt_ms'].median() / 1000:.2f} s, "
        f"{int(m['is_correct'].sum())}/16 correct, track {m['track'].iloc[0]}")
say(f"participants analysed: {len(kept)}")


def prepare(session_table):
    """Answers of the given sessions, with a short participant label."""
    t = main[main["session_id"].isin(session_table["session_id"])].copy()
    t["rt_s"] = t["rt_ms"] / 1000
    t["rt_ok"] = t["is_correct"] & (t["hidden_ms"] == 0)
    labels = {sid: f"P{i + 1:02d}" for i, sid in enumerate(session_table["session_id"])}
    t["p"] = t["session_id"].map(labels)
    return t, session_table.assign(p=session_table["session_id"].map(labels))


d_with_fast, _ = prepare(candidates)
d, kept = prepare(kept)

say(f"answers analysed: {len(d)}")
say(f"answers with the tab hidden at some point: {int((d['hidden_ms'] > 0).sum())}")
say(f"answers used for response time (correct, tab never hidden): {int(d['rt_ok'].sum())}")
say(f"answers longer than 60 s: {int((d['rt_s'] > 60).sum())}, longest {d['rt_s'].max():.0f} s")

# ---------------------------------------------------------------- participants

say("\nPARTICIPANTS")
EXP = ["none", "lt1", "1to3", "3to5", "gt5"]
FAM = ["never", "rarely", "monthly", "weekly"]
say(kept["track"].value_counts().to_string())
say("\nlist (counterbalancing) by track")
say(pd.crosstab(kept["track"], kept["list"]).to_string())
say("\nprogramming experience by track")
exp_table = pd.crosstab(kept["programming_experience"], kept["track"]).reindex(EXP, fill_value=0)
say(exp_table.to_string())
say("\ndiff familiarity by track")
fam_table = pd.crosstab(kept["diff_familiarity"], kept["track"]).reindex(FAM, fill_value=0)
say(fam_table.to_string())
exp_table.to_csv(OUT / "participants_experience.csv")
fam_table.to_csv(OUT / "participants_diff_familiarity.csv")

duration = d.groupby("p")["rt_s"].sum() / 60
say(f"\ntime spent on the 16 tasks, minutes: median {duration.median():.1f}, "
    f"min {duration.min():.1f}, max {duration.max():.1f}")
last_answer = pd.to_datetime(d.groupby("p")["answered_at"].max(), utc=True, format="mixed")
whole = (last_answer - kept.set_index("p")["started_at"]).dt.total_seconds() / 60
say(f"whole session (questions to last answer), minutes: median {whole.median():.1f}, "
    f"min {whole.min():.1f}, max {whole.max():.1f}")
say(f"window width, px: min {d['window_w'].min()}, median {d['window_w'].median():.0f}")

# ---------------------------------------------------------------- per participant

acc = d.pivot_table(index="p", columns="layout", values="is_correct", aggfunc="mean")[LAYOUTS]
rt = d[d["rt_ok"]].pivot_table(index="p", columns="layout", values="rt_s", aggfunc="median")[LAYOUTS]
rt_all = d.pivot_table(index="p", columns="layout", values="rt_s", aggfunc="median")[LAYOUTS]
acc_fast = d_with_fast.pivot_table(index="p", columns="layout", values="is_correct", aggfunc="mean")[LAYOUTS]
rt_fast = d_with_fast[d_with_fast["rt_ok"]].pivot_table(index="p", columns="layout", values="rt_s", aggfunc="median")[LAYOUTS]
track = kept.set_index("p")["track"]

per_participant = pd.DataFrame(
    {
        "track": track,
        "list": kept.set_index("p")["list"],
        "accuracy_unified": acc["unified"],
        "accuracy_side_by_side": acc["side_by_side"],
        "median_rt_s_unified": rt["unified"],
        "median_rt_s_side_by_side": rt["side_by_side"],
    }
).sort_index()
per_participant.to_csv(OUT / "per_participant.csv", float_format="%.3f")
say("\nPER PARTICIPANT (accuracy = share of 8 tasks correct, time = median seconds)")
say(per_participant.round(3).to_string())

# ---------------------------------------------------------------- descriptive


def describe(values):
    v = pd.Series(values).dropna()
    return {
        "n": len(v),
        "min": v.min(),
        "q1": v.quantile(0.25),
        "median": v.median(),
        "q3": v.quantile(0.75),
        "max": v.max(),
        "mean": v.mean(),
        "sd": v.std(ddof=1) if len(v) > 1 else np.nan,
    }


GROUPS = {"all": track.index, "code": track.index[track == "code"], "text": track.index[track == "text"]}

rows = []
for measure, table in [("accuracy", acc), ("median_rt_s", rt)]:
    for group, members in GROUPS.items():
        for layout in LAYOUTS:
            rows.append(
                {"measure": measure, "participants": group, "layout": layout}
                | describe(table.loc[table.index.isin(members), layout])
            )
descriptive = pd.DataFrame(rows)
descriptive.to_csv(OUT / "descriptive.csv", index=False, float_format="%.3f")
say("\nDESCRIPTIVE STATISTICS (one value per participant and layout)")
say(descriptive.round(3).to_string(index=False))

# Accuracy split by the kind of modification: a wrong answer on an incorrect
# modification is a missed unintended change, on a correct one a false alarm.
kind = d.assign(modification=np.where(d["scenario_correct"], "correct (answer Yes)", "incorrect (answer No)"))
by_kind = kind.groupby(["modification", "layout"])["is_correct"].agg(["sum", "count", "mean"])
by_kind.columns = ["correct_answers", "answers", "accuracy"]
by_kind.to_csv(OUT / "accuracy_by_modification.csv", float_format="%.3f")
say("\nACCURACY BY KIND OF MODIFICATION (all answers pooled)")
say(by_kind.round(3).to_string())

by_scenario = d.pivot_table(index="scenario_id", columns="layout", values="is_correct", aggfunc=["mean", "count"])
by_scenario.to_csv(OUT / "accuracy_by_scenario.csv", float_format="%.3f")
say("\nACCURACY BY SCENARIO")
say(by_scenario.round(2).to_string())

# ---------------------------------------------------------------- inferential


def paired(table, members, label):
    """Paired comparison side-by-side minus unified, one pair per participant."""
    t = table.loc[table.index.isin(members)].dropna()
    diff = t["side_by_side"] - t["unified"]
    n = len(diff)
    out = {"comparison": label, "n": n, "mean_unified": t["unified"].mean(),
           "mean_side_by_side": t["side_by_side"].mean(), "mean_diff": diff.mean()}
    if n < 3 or diff.std(ddof=1) == 0:
        return out
    sd = diff.std(ddof=1)
    se = sd / np.sqrt(n)
    half = stats.t.ppf(0.975, n - 1) * se
    t_res = stats.ttest_rel(t["side_by_side"], t["unified"])
    # Cohen's d as defined in the lectures: difference of the two means in
    # units of the pooled standard deviation of the two conditions.
    pooled_sd = np.sqrt((t["side_by_side"].var(ddof=1) + t["unified"].var(ddof=1)) / 2)
    out |= {
        "sd_diff": sd,
        "ci95_low": diff.mean() - half,
        "ci95_high": diff.mean() + half,
        "t": t_res.statistic,
        "df": n - 1,
        "p_two_tailed": t_res.pvalue,
        # one-tailed, for the directional hypothesis "side-by-side is lower"
        "p_one_tailed_sbs_lower": stats.t.cdf(t_res.statistic, n - 1),
        "cohen_d": diff.mean() / pooled_sd,
        "n_sbs_higher": int((diff > 0).sum()),
        "n_equal": int((diff == 0).sum()),
        "n_sbs_lower": int((diff < 0).sum()),
    }
    return out


tests = pd.DataFrame(
    [
        paired(acc, GROUPS["all"], "accuracy, all participants"),
        paired(acc, GROUPS["code"], "accuracy, code track"),
        paired(rt, GROUPS["all"], "response time (s), all participants"),
        paired(rt, GROUPS["code"], "response time (s), code track"),
        paired(rt_all, GROUPS["all"], "response time (s), wrong answers included, all participants"),
        paired(acc_fast, acc_fast.index, "accuracy, guessing session included"),
        paired(rt_fast, rt_fast.index, "response time (s), guessing session included"),
    ]
)
tests.to_csv(OUT / "inferential.csv", index=False, float_format="%.4f")
say("\nINFERENTIAL STATISTICS (paired t-tests, difference = side-by-side minus unified)")
say(tests.round(4).T.to_string())

# Counterbalancing check: the two lists show different scenarios in each
# layout, so the difference should point the same way in both lists.
by_list = pd.DataFrame(
    {
        "n": per_participant.groupby("list").size(),
        "accuracy_diff": (acc["side_by_side"] - acc["unified"]).groupby(per_participant["list"]).mean(),
        "rt_diff_s": (rt["side_by_side"] - rt["unified"]).groupby(per_participant["list"]).mean(),
    }
)
by_list.to_csv(OUT / "difference_by_list.csv", float_format="%.3f")
say("\nMEAN DIFFERENCE (side-by-side minus unified) BY LIST")
say(by_list.round(3).to_string())

# ---------------------------------------------------------------- figures

rng = np.random.default_rng(1)


def paired_plot(ax, table, ylabel, title):
    """Box plot per layout, with one dot per participant and a line joining
    the two values of the same participant."""
    data = [table[layout].dropna() for layout in LAYOUTS]
    box = ax.boxplot(data, positions=[0, 1], widths=0.45, patch_artist=True, showfliers=False,
                     medianprops={"color": "black", "linewidth": 2})
    for patch, layout in zip(box["boxes"], LAYOUTS):
        patch.set_facecolor(COLOR[layout])
        patch.set_alpha(0.35)
    for p, row in table.dropna().iterrows():
        jitter = rng.uniform(-0.06, 0.06)
        xs = [0.3 + jitter, 0.7 + jitter]
        ax.plot(xs, [row["unified"], row["side_by_side"]], color="grey", linewidth=1, alpha=0.6, zorder=2)
        ax.scatter(xs, [row["unified"], row["side_by_side"]], marker=TRACK_MARKER[track[p]],
                   s=55, color="white" if track[p] == "text" else "dimgrey", edgecolor="black", zorder=3)
    ax.set_xticks([0, 1], [LAYOUT_NAME[x] for x in LAYOUTS])
    ax.set_xlim(-0.45, 1.45)
    ax.set_ylabel(ylabel)
    ax.set_title(title)


fig, axes = plt.subplots(1, 2, figsize=(12, 5.5))
paired_plot(axes[0], acc * 100, "Correct answers (%)", "Accuracy")
axes[0].set_ylim(-3, 105)
paired_plot(axes[1], rt, "Median response time (s)", "Response time (correct answers)")
axes[1].set_ylim(bottom=0)
handles = [
    plt.Line2D([], [], marker="o", linestyle="", color="dimgrey", markeredgecolor="black", markersize=9,
               label=f"Code track (n = {len(GROUPS['code'])})"),
    plt.Line2D([], [], marker="s", linestyle="", color="white", markeredgecolor="black", markersize=9,
               label=f"Text track (n = {len(GROUPS['text'])})"),
]
fig.legend(handles=handles, loc="lower center", ncol=2, frameon=False, bbox_to_anchor=(0.5, -0.06))
fig.tight_layout()
fig.savefig(OUT / "fig_layout_comparison.png")
plt.close(fig)

# Accuracy per scenario and layout: are some scenarios much harder, and does
# the layout matter for the incorrect modifications in particular?
sc = d.groupby(["scenario_id", "scenario_correct", "layout"])["is_correct"].mean().unstack("layout") * 100
sc = sc.reset_index().sort_values(["scenario_correct", "scenario_id"], ascending=[False, True]).reset_index(drop=True)
fig, ax = plt.subplots(figsize=(12, 5))
x = np.arange(len(sc))
ax.bar(x - 0.2, sc["unified"], 0.4, color=COLOR["unified"], label="Unified")
ax.bar(x + 0.2, sc["side_by_side"], 0.4, color=COLOR["side_by_side"], label="Side-by-side")
n_correct = int(sc["scenario_correct"].sum())
ax.axvline(n_correct - 0.5, color="black", linewidth=1.5)
ax.text((n_correct - 1) / 2, 108, "Correct modifications (answer: Yes)", ha="center")
ax.text(n_correct + (len(sc) - n_correct - 1) / 2, 108, "Incorrect modifications (answer: No)", ha="center")
ax.set_xticks(x, sc["scenario_id"])
ax.set_ylim(0, 118)
ax.set_yticks(range(0, 101, 20))
ax.set_ylabel("Correct answers (%)")
ax.set_xlabel("Scenario")
ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, -0.16), ncol=2)
fig.tight_layout()
fig.savefig(OUT / "fig_accuracy_by_scenario.png")
plt.close(fig)

(OUT / "summary.txt").write_text("\n".join(lines) + "\n")
print(f"\nWritten to {OUT}/")
