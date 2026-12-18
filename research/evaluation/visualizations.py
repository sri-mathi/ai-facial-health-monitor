"""Pure-Python SVG plot generation for evaluation reports (no matplotlib required)."""

from __future__ import annotations

from pathlib import Path


def save_scatter_svg(
    points: list[dict[str, float]],
    out_path: Path,
    title: str,
    x_label: str,
    y_label: str,
) -> None:
    if not points:
        return
    w, h, pad = 520, 340, 50
    xs = [p["actual"] for p in points]
    ys = [p["predicted"] for p in points]
    min_v = min(min(xs), min(ys))
    max_v = max(max(xs), max(ys))
    span = (max_v - min_v) or 1.0

    def sx(v: float) -> float:
        return pad + ((v - min_v) / span) * (w - 2 * pad)

    def sy(v: float) -> float:
        return h - pad - ((v - min_v) / span) * (h - 2 * pad)

    circles = "\n".join(
        f'<circle cx="{sx(p["actual"]):.1f}" cy="{sy(p["predicted"]):.1f}" r="4" fill="#22d3ee" opacity="0.85" />'
        for p in points
    )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{sx(min_v):.1f}" y1="{sy(min_v):.1f}" x2="{sx(max_v):.1f}" y2="{sy(max_v):.1f}" stroke="#fbbf24" stroke-dasharray="4 4" />
  {circles}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">{x_label}</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">{y_label}</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)

