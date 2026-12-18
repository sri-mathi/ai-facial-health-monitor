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


def save_pca_svg(
    points: list[dict[str, float | int]],
    out_path: Path,
    title: str,
) -> None:
    if not points:
        return
    w, h, pad = 520, 340, 50
    xs = [float(p["pc1"]) for p in points]
    ys = [float(p["pc2"]) for p in points]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    span_x = (max_x - min_x) or 1.0
    span_y = (max_y - min_y) or 1.0
    colors = {2: "#22d3ee", 3: "#fbbf24", 4: "#f472b6"}

    def sx(v: float) -> float:
        return pad + ((v - min_x) / span_x) * (w - 2 * pad)

    def sy(v: float) -> float:
        return h - pad - ((v - min_y) / span_y) * (h - 2 * pad)

    circles = "\n".join(
        f'<circle cx="{sx(float(p["pc1"])):.1f}" cy="{sy(float(p["pc2"])):.1f}" r="3.5" fill="{colors.get(int(p["cuvette"]), "#94a3b8")}" opacity="0.8" />'
        for p in points
    )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  {circles}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">PC1 (Cyan=Cuvette 2, Amber=Cuvette 3, Pink=Cuvette 4)</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">PC2</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)


def save_cuvette_spectra_svg(
    cuvette_curves: dict[int, list[float]],
    out_path: Path,
    title: str,
) -> None:
    if not cuvette_curves:
        return
    w, h, pad = 520, 340, 50
    all_vals = [v for curve in cuvette_curves.values() for v in curve]
    min_y, max_y = min(all_vals), max(all_vals)
    span_y = (max_y - min_y) or 1.0
    colors = {2: "#22d3ee", 3: "#fbbf24", 4: "#f472b6"}

    polylines = []
    for cuv, curve in sorted(cuvette_curves.items()):
        n = max(len(curve) - 1, 1)
        pts_str = " ".join(
            f"{pad + (i / n) * (w - 2 * pad):.1f},{h - pad - ((v - min_y) / span_y) * (h - 2 * pad):.1f}"
            for i, v in enumerate(curve)
        )
        polylines.append(
            f'<polyline fill="none" stroke="{colors.get(cuv, "#94a3b8")}" stroke-width="1.8" points="{pts_str}" />'
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  {"".join(polylines)}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">Subsampled NIR Wavelength Index (Cyan=Cuv 2, Amber=Cuv 3, Pink=Cuv 4)</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">Mean Raw Absorbance</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)


def save_residual_svg(
    points: list[dict[str, float]],
    out_path: Path,
    title: str,
    x_label: str,
    y_label: str = "Residual (Predicted - Actual, mg/dL)",
) -> None:
    if not points:
        return
    w, h, pad = 520, 340, 54
    xs = [p["actual"] for p in points]
    rs = [p["predicted"] - p["actual"] for p in points]
    min_x, max_x = min(xs), max(xs)
    span_x = (max_x - min_x) or 1.0
    max_abs_r = max(abs(r) for r in rs) or 1.0

    def sx(v: float) -> float:
        return pad + ((v - min_x) / span_x) * (w - 2 * pad)

    def sy(r: float) -> float:
        return h / 2 - (r / max_abs_r) * ((h - 2 * pad) / 2)

    circles = "\n".join(
        f'<circle cx="{sx(p["actual"]):.1f}" cy="{sy(p["predicted"] - p["actual"]):.1f}" r="4" fill="#f97316" opacity="0.85" />'
        for p in points
    )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h/2:.1f}" x2="{w-pad}" y2="{h/2:.1f}" stroke="#fbbf24" stroke-dasharray="4 4" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  {circles}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">{x_label}</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">{y_label}</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)


def save_pca_svg(
    points: list[dict[str, float | int]],
    out_path: Path,
    title: str,
) -> None:
    if not points:
        return
    w, h, pad = 520, 340, 50
    xs = [float(p["pc1"]) for p in points]
    ys = [float(p["pc2"]) for p in points]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    span_x = (max_x - min_x) or 1.0
    span_y = (max_y - min_y) or 1.0
    colors = {2: "#22d3ee", 3: "#fbbf24", 4: "#f472b6"}

    def sx(v: float) -> float:
        return pad + ((v - min_x) / span_x) * (w - 2 * pad)

    def sy(v: float) -> float:
        return h - pad - ((v - min_y) / span_y) * (h - 2 * pad)

    circles = "\n".join(
        f'<circle cx="{sx(float(p["pc1"])):.1f}" cy="{sy(float(p["pc2"])):.1f}" r="3.5" fill="{colors.get(int(p["cuvette"]), "#94a3b8")}" opacity="0.8" />'
        for p in points
    )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  {circles}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">PC1 (Cyan=Cuvette 2, Amber=Cuvette 3, Pink=Cuvette 4)</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">PC2</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)


def save_cuvette_spectra_svg(
    cuvette_curves: dict[int, list[float]],
    out_path: Path,
    title: str,
) -> None:
    if not cuvette_curves:
        return
    w, h, pad = 520, 340, 50
    all_vals = [v for curve in cuvette_curves.values() for v in curve]
    min_y, max_y = min(all_vals), max(all_vals)
    span_y = (max_y - min_y) or 1.0
    colors = {2: "#22d3ee", 3: "#fbbf24", 4: "#f472b6"}

    polylines = []
    for cuv, curve in sorted(cuvette_curves.items()):
        n = max(len(curve) - 1, 1)
        pts_str = " ".join(
            f"{pad + (i / n) * (w - 2 * pad):.1f},{h - pad - ((v - min_y) / span_y) * (h - 2 * pad):.1f}"
            for i, v in enumerate(curve)
        )
        polylines.append(
            f'<polyline fill="none" stroke="{colors.get(cuv, "#94a3b8")}" stroke-width="1.8" points="{pts_str}" />'
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="background:#040814;font-family:sans-serif">
  <text x="{w/2}" y="24" fill="#f8fafc" font-size="13" text-anchor="middle" font-weight="bold">{title}</text>
  <line x1="{pad}" y1="{h-pad}" x2="{w-pad}" y2="{h-pad}" stroke="#475569" />
  <line x1="{pad}" y1="{pad}" x2="{pad}" y2="{h-pad}" stroke="#475569" />
  {"".join(polylines)}
  <text x="{w/2}" y="{h-12}" fill="#94a3b8" font-size="11" text-anchor="middle">Subsampled NIR Wavelength Index (Cyan=Cuv 2, Amber=Cuv 3, Pink=Cuv 4)</text>
  <text x="16" y="{h/2}" fill="#94a3b8" font-size="11" text-anchor="middle" transform="rotate(-90 16 {h/2})">Mean Raw Absorbance</text>
</svg>"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg)

