"""Draws the design diagram of the report (results/fig_design.png).

Run from the repository root:   python analysis/design_figure.py
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

OUT = Path(__file__).resolve().parent.parent / "results"
OUT.mkdir(exist_ok=True)

fig, ax = plt.subplots(figsize=(13, 6.2))
ax.set_xlim(0, 13)
ax.set_ylim(0, 6.2)
ax.axis("off")


def box(x, y, w, h, text, color="#F2F2F2", size=13, bold=False):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.04,rounding_size=0.12",
                                facecolor=color, edgecolor="black", linewidth=1.3))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=size,
            fontweight="bold" if bold else "normal")


def arrow(x1, y1, x2, y2):
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1), arrowprops={"arrowstyle": "-|>", "linewidth": 1.4, "color": "black"})


UNI, SBS = "#C9D5EA", "#F5D5C3"

box(0.1, 2.5, 2.0, 1.2, "Participants", bold=True)
box(2.8, 4.2, 2.3, 1.2, "Code track\n(reads code: yes)")
box(2.8, 0.8, 2.3, 1.2, "Text track\n(reads code: no)")
arrow(2.1, 3.3, 2.8, 4.6)
arrow(2.1, 2.9, 2.8, 1.6)
ax.text(2.25, 3.1, "blocking", fontsize=11, style="italic", ha="left", va="center")

for y_track in (4.2, 0.8):
    for dy, name, first, second in ((0.75, "List A", UNI, SBS), (-0.75, "List B", SBS, UNI)):
        y = y_track + dy
        box(6.2, y + 0.2, 1.3, 0.8, name, size=12)
        arrow(5.1, y_track + 0.6, 6.2, y + 0.6)
        box(7.8, y + 0.2, 2.1, 0.8, "Scenarios X (8)", color=first, size=12)
        box(10.0, y + 0.2, 2.1, 0.8, "Scenarios Y (8)", color=second, size=12)
ax.text(5.65, 3.1, "random\nallocation", fontsize=11, style="italic", ha="center", va="center")

box(7.8, 2.72, 2.1, 0.5, "Unified diff", color=UNI, size=12)
box(10.0, 2.72, 2.1, 0.5, "Side-by-side diff", color=SBS, size=12)
ax.text(12.25, 3.1, "16 tasks in\nrandom order\n\nmeasure:\ncorrectness,\nresponse time", fontsize=11, ha="left", va="center")

fig.savefig(OUT / "fig_design.png", dpi=200, bbox_inches="tight")
