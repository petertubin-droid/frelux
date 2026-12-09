#!/usr/bin/env python3
"""Draw a dimensioned ground floor plan for a two bedroom bungalow.

Every wall, opening and room is generated from one coordinate table, so the
drawing cannot drift from its own dimensions: the room rectangles tile the
interior exactly, the walls are what remains between them, and the dimension
strings are read off the same numbers that place the walls.
"""

from __future__ import annotations

EXT = 0.23  # external wall, metres
INT = 0.115  # internal wall

# Overall envelope. Interior width 11.13, interior depth 9.03.
W = 11.59
H = 9.49

# Scale: 1:50 on A3. One metre = 20 mm of paper; one SVG unit = 0.1 mm.
M = 200.0
OX, OY = 700.0, 480.0


def X(m: float) -> float:
    return OX + m * M


def Y(m: float) -> float:
    return OY + m * M


def S(m: float) -> float:
    return m * M


# ---------------------------------------------------------------- rooms
# (name, x, y, width, depth) all interior faces, metres.
ROOMS = [
    ("MASTER BEDROOM", 0.23, 0.23, 3.90, 3.60),
    ("STORE", 4.245, 0.23, 1.95, 2.00),
    ("TOILET & BATH", 4.245, 2.345, 1.95, 1.485),
    ("V.W.C.", 6.31, 0.23, 1.40, 1.20),
    ("BEDROOM 2", 7.825, 0.23, 3.535, 3.60),
    ("HALL", 0.23, 3.945, 8.015, 1.20),
    ("", 6.31, 1.545, 1.40, 2.40),  # hall arm to bedroom 2 and the vwc
    ("PANTRY", 8.36, 3.945, 3.00, 1.20),
    ("LIVING ROOM", 0.23, 5.26, 4.90, 4.00),
    ("DINING", 5.245, 5.26, 3.00, 4.00),
    ("KITCHEN", 8.36, 5.26, 3.00, 4.00),
]

# Openings cut out of walls: (kind, orientation, x, y, length)
# kind: door (leaf + swing), opening (cased, no leaf), window, slider
DOORS = [
    # front door, south wall into the living room
    ("door", "h", 1.60, 9.26, 1.00, "in", "left"),
    # living to hall, a cased opening
    ("opening", "h", 2.20, 5.145, 2.00, "", ""),
    # living to dining, wide cased opening
    ("opening", "v", 5.13, 6.20, 2.00, "", ""),
    # hall to master bedroom
    ("door", "h", 2.60, 3.83, 0.90, "in", "left"),
    # hall to toilet and bath
    ("door", "h", 4.80, 3.83, 0.80, "in", "right"),
    # hall arm to v.w.c.
    ("door", "h", 6.70, 1.43, 0.70, "in", "left"),
    # hall arm to bedroom 2
    ("door", "v", 7.71, 2.45, 0.90, "in", "left"),
    # master to store
    ("door", "v", 4.13, 1.00, 0.80, "in", "left"),
    # hall to pantry
    ("door", "v", 8.245, 4.10, 0.90, "in", "right"),
    # dining to kitchen
    ("door", "v", 8.245, 7.00, 0.90, "in", "right"),
    # kitchen back door, south wall
    ("door", "h", 9.40, 9.26, 0.90, "in", "left"),
]

WINDOWS = [
    ("h", 1.20, 0.0, 1.80),  # master, north
    ("v", 0.0, 1.20, 1.50),  # master, west
    ("h", 4.60, 0.0, 1.00),  # store, north, high level
    ("h", 6.60, 0.0, 0.80),  # vwc, north
    ("h", 8.60, 0.0, 1.80),  # bedroom 2, north
    ("v", 11.36, 1.20, 1.50),  # bedroom 2, east
    ("v", 0.0, 6.20, 1.80),  # living, west
    ("h", 3.20, 9.26, 1.80),  # living, south
    ("h", 6.00, 9.26, 1.50),  # dining, south
    ("h", 9.00, 9.26, 1.20),  # kitchen, south
    ("v", 11.36, 6.00, 0.90),  # kitchen, east
    ("v", 11.36, 4.15, 0.80),  # pantry, east
]

# ------------------------------------------------------------- helpers
def wall_band(o: str, x: float, y: float, length: float) -> tuple[float, float, float, float]:
    """Return the wall rectangle an opening of this orientation cuts through."""
    if o == "h":
        return (x, y, length, EXT if y < 1 or y > H - 1 else INT)
    return (x, y, EXT if x < 1 or x > W - 1 else INT, length)


def svg_rect(x, y, w, h, **kw):
    attrs = " ".join(f'{k.rstrip("_")}="{v}"' for k, v in kw.items())
    return f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" {attrs}/>'


def cut_hole(x, y, w, h):
    """Clear a wall band so a door or window can sit in it."""
    return svg_rect(x, y, w, h, fill="#ffffff")


def door_symbol(o, x, y, length, swing, hinge):
    out = []
    if o == "h":
        leaf_len = length
        if swing == "in":
            hinge_y = y + (EXT if y < 1 else INT)
            arc_end_y = hinge_y - leaf_len
        else:
            hinge_y = y
            arc_end_y = hinge_y + leaf_len
        hinge_x = x if hinge == "left" else x + length
        far_x = x + length if hinge == "left" else x
        out.append(
            f'<line x1="{X(hinge_x):.1f}" y1="{Y(hinge_y):.1f}" '
            f'x2="{X(hinge_x):.1f}" y2="{Y(arc_end_y):.1f}" stroke="#111" stroke-width="7"/>'
        )
        sweep = 1 if (hinge == "left") == (swing == "in") else 0
        out.append(
            f'<path d="M {X(far_x):.1f} {Y(hinge_y):.1f} '
            f'A {S(leaf_len):.1f} {S(leaf_len):.1f} 0 0 {sweep} '
            f'{X(hinge_x):.1f} {Y(arc_end_y):.1f}" fill="none" stroke="#111" stroke-width="4" stroke-dasharray="10 8"/>'
        )
    else:
        if swing == "in":
            hinge_x = x + (EXT if x < 1 else INT)
            arc_end_x = hinge_x + length
        else:
            hinge_x = x
            arc_end_x = hinge_x - length
        hinge_y = y if hinge == "left" else y + length
        far_y = y + length if hinge == "left" else y
        out.append(
            f'<line x1="{X(hinge_x):.1f}" y1="{Y(hinge_y):.1f}" '
            f'x2="{X(arc_end_x):.1f}" y2="{Y(hinge_y):.1f}" stroke="#111" stroke-width="7"/>'
        )
        sweep = 0 if (hinge == "left") == (swing == "in") else 1
        out.append(
            f'<path d="M {X(hinge_x):.1f} {Y(far_y):.1f} '
            f'A {S(length):.1f} {S(length):.1f} 0 0 {sweep} '
            f'{X(arc_end_x):.1f} {Y(hinge_y):.1f}" fill="none" stroke="#111" stroke-width="4" stroke-dasharray="10 8"/>'
        )
    return "".join(out)


def window_symbol(o, x, y, length):
    out = []
    if o == "h":
        y0 = y
        out.append(cut_hole(X(x), Y(y0), S(length), S(EXT)))
        for frac in (0.3, 0.5, 0.7):
            yy = y0 + EXT * frac
            out.append(
                f'<line x1="{X(x):.1f}" y1="{Y(yy):.1f}" x2="{X(x + length):.1f}" '
                f'y2="{Y(yy):.1f}" stroke="#111" stroke-width="3"/>'
            )
        out.append(
            f'<line x1="{X(x):.1f}" y1="{Y(y0):.1f}" x2="{X(x):.1f}" y2="{Y(y0 + EXT):.1f}" stroke="#111" stroke-width="5"/>'
        )
        out.append(
            f'<line x1="{X(x + length):.1f}" y1="{Y(y0):.1f}" x2="{X(x + length):.1f}" y2="{Y(y0 + EXT):.1f}" stroke="#111" stroke-width="5"/>'
        )
    else:
        x0 = x
        out.append(cut_hole(X(x0), Y(y), S(EXT), S(length)))
        for frac in (0.3, 0.5, 0.7):
            xx = x0 + EXT * frac
            out.append(
                f'<line x1="{X(xx):.1f}" y1="{Y(y):.1f}" x2="{X(xx):.1f}" '
                f'y2="{Y(y + length):.1f}" stroke="#111" stroke-width="3"/>'
            )
        out.append(
            f'<line x1="{X(x0):.1f}" y1="{Y(y):.1f}" x2="{X(x0 + EXT):.1f}" y2="{Y(y):.1f}" stroke="#111" stroke-width="5"/>'
        )
        out.append(
            f'<line x1="{X(x0):.1f}" y1="{Y(y + length):.1f}" x2="{X(x0 + EXT):.1f}" y2="{Y(y + length):.1f}" stroke="#111" stroke-width="5"/>'
        )
    return "".join(out)


def text(x, y, s, size=26, anchor="middle", weight="400", fill="#111", spacing=None, family="Helvetica, Arial, sans-serif"):
    extra = f' letter-spacing="{spacing}"' if spacing else ""
    return (
        f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" '
        f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{extra}>{s}</text>'
    )


def dim_h(x1, x2, y, label=None, size=24):
    out = [
        f'<line x1="{X(x1):.1f}" y1="{Y(y):.1f}" x2="{X(x2):.1f}" y2="{Y(y):.1f}" stroke="#555" stroke-width="3"/>'
    ]
    for xx in (x1, x2):
        out.append(
            f'<line x1="{X(xx):.1f}" y1="{Y(y) - 12:.1f}" x2="{X(xx):.1f}" y2="{Y(y) + 12:.1f}" stroke="#555" stroke-width="3"/>'
        )
    label = label if label is not None else f"{x2 - x1:.2f}"
    lx, ly = X((x1 + x2) / 2), Y(y) - 14
    w = len(label) * size * 0.58
    out.append(
        svg_rect(lx - w / 2 - 4, ly - size + 2, w + 8, size + 6, fill="#ffffff")
    )
    out.append(text(lx, ly, label, size=size, fill="#333"))
    return "".join(out)


def dim_v(y1, y2, x, label=None, size=24):
    out = [
        f'<line x1="{X(x):.1f}" y1="{Y(y1):.1f}" x2="{X(x):.1f}" y2="{Y(y2):.1f}" stroke="#555" stroke-width="3"/>'
    ]
    for yy in (y1, y2):
        out.append(
            f'<line x1="{X(x) - 12:.1f}" y1="{Y(yy):.1f}" x2="{X(x) + 12:.1f}" y2="{Y(yy):.1f}" stroke="#555" stroke-width="3"/>'
        )
    label = label if label is not None else f"{y2 - y1:.2f}"
    cx, cy = X(x), Y((y1 + y2) / 2)
    w = len(label) * size * 0.58
    out.append(
        f'<g transform="rotate(-90 {cx:.1f} {cy:.1f})">'
        + svg_rect(cx - w / 2 - 4, cy - size + 2, w + 8, size + 6, fill="#ffffff")
        + f'<text x="{cx:.1f}" y="{cy:.1f}" font-family="Helvetica, Arial, sans-serif" font-size="{size}" '
        f'fill="#333" text-anchor="middle">{label}</text></g>'
    )
    return "".join(out)


def furniture(x, y, w, h, label="", dashed=False):
    dash = ' stroke-dasharray="12 8"' if dashed else ""
    out = [
        f'<rect x="{X(x):.1f}" y="{Y(y):.1f}" width="{S(w):.1f}" height="{S(h):.1f}" fill="none" stroke="#8d939b" stroke-width="3"{dash} rx="6"/>'
    ]
    if label:
        out.append(text(X(x + w / 2), Y(y + h / 2) + 8, label, size=18, fill="#8d939b"))
    return "".join(out)


def circle_fixture(x, y, r):
    return (
        f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="{S(r):.1f}" fill="none" stroke="#8d939b" stroke-width="3"/>'
    )


# --------------------------------------------------------------- build
parts: list[str] = []

# sheet
parts.append(svg_rect(0, 0, 4200, 2970, fill="#ffffff"))
parts.append(svg_rect(60, 60, 4080, 2850, fill="none", stroke="#111", stroke_width="6"))
parts.append(svg_rect(80, 80, 4040, 2810, fill="none", stroke="#111", stroke_width="2"))

# walls: the envelope is solid, the rooms are punched out of it.
parts.append(svg_rect(X(0), Y(0), S(W), S(H), fill="#1f1f1f"))
for name, x, y, w, h in ROOMS:
    parts.append(svg_rect(X(x), Y(y), S(w), S(h), fill="#ffffff"))

# porch outside the south wall, roofed but open
parts.append(
    svg_rect(X(1.20), Y(9.49), S(2.20), S(1.60), fill="#f2efe9", stroke="#8d939b", stroke_width="3", stroke_dasharray="14 10")
)
parts.append(text(X(2.30), Y(10.45), "PORCH", size=22, fill="#6b7078"))
parts.append(text(X(2.30), Y(10.75), "2.20 x 1.60", size=18, fill="#8d939b"))
for i in range(3):
    yy = 10.62 + i * 0.14
    parts.append(
        f'<line x1="{X(1.60):.1f}" y1="{Y(yy):.1f}" x2="{X(3.00):.1f}" y2="{Y(yy):.1f}" stroke="#b9bcc1" stroke-width="2"/>'
    )

# openings
for kind, o, x, y, length, swing, hinge in DOORS:
    if kind == "door":
        bx, by, bw, bh = wall_band(o, x, y, length)
        parts.append(cut_hole(X(bx), Y(by), S(bw), S(bh)))
        parts.append(door_symbol(o, x, y, length, swing, hinge))
    else:
        bx, by, bw, bh = wall_band(o, x, y, length)
        parts.append(cut_hole(X(bx), Y(by), S(bw), S(bh)))
        if o == "h":
            parts.append(
                f'<line x1="{X(x):.1f}" y1="{Y(y):.1f}" x2="{X(x):.1f}" y2="{Y(y + bh):.1f}" stroke="#111" stroke-width="5"/>'
            )
            parts.append(
                f'<line x1="{X(x + length):.1f}" y1="{Y(y):.1f}" x2="{X(x + length):.1f}" y2="{Y(y + bh):.1f}" stroke="#111" stroke-width="5"/>'
            )
        else:
            parts.append(
                f'<line x1="{X(x):.1f}" y1="{Y(y):.1f}" x2="{X(x + bw):.1f}" y2="{Y(y):.1f}" stroke="#111" stroke-width="5"/>'
            )
            parts.append(
                f'<line x1="{X(x):.1f}" y1="{Y(y + length):.1f}" x2="{X(x + bw):.1f}" y2="{Y(y + length):.1f}" stroke="#111" stroke-width="5"/>'
            )

for o, x, y, length in WINDOWS:
    parts.append(window_symbol(o, x, y, length))

# ------------------------------------------------------------ furniture
# master bedroom: 1.5 x 2.0 bed on the north wall, wardrobe on the east
parts.append(furniture(0.45, 0.45, 1.50, 2.00))
parts.append(furniture(0.45, 0.45, 1.50, 0.42, "BED"))
parts.append(furniture(0.45, 3.12, 1.90, 0.48, dashed=True))
parts.append(text(X(1.40), Y(3.46), "WARDROBE", size=14, fill="#8d939b"))

# bedroom 2
parts.append(furniture(8.45, 0.45, 1.40, 1.90))
parts.append(furniture(8.45, 0.45, 1.40, 0.40, "BED"))
parts.append(furniture(10.68, 0.45, 0.52, 1.90, dashed=True))

# living room
parts.append(furniture(0.55, 6.10, 0.85, 2.20))
parts.append(text(X(0.98), Y(7.60), "SOFA", size=16, fill="#8d939b"))
parts.append(furniture(2.40, 7.60, 1.30, 0.70, "TABLE"))
parts.append(furniture(3.55, 6.05, 1.20, 0.45, "TV", dashed=True))

# dining
parts.append(furniture(5.70, 8.05, 1.60, 0.95, "DINING"))
for dx in (5.90, 6.80):
    parts.append(furniture(dx, 7.68, 0.45, 0.33))

# kitchen: counters along the south and east walls
parts.append(furniture(8.40, 8.62, 2.40, 0.60, "COUNTER"))
parts.append(furniture(10.78, 5.30, 0.58, 3.25, "COUNTER"))
parts.append(circle_fixture(9.05, 8.92, 0.20))
parts.append(circle_fixture(9.95, 8.92, 0.20))
parts.append(text(X(9.05), Y(8.18), "SINK", size=15, fill="#8d939b"))
parts.append(text(X(9.95), Y(8.18), "HOB", size=15, fill="#8d939b"))

# pantry: shelves on both long walls
parts.append(furniture(8.42, 4.62, 2.30, 0.42, dashed=True))
parts.append(text(X(9.55), Y(4.36), "SHELVES", size=14, fill="#8d939b"))

# bathroom: wc, basin, shower
parts.append(furniture(4.35, 2.42, 0.60, 0.40, "WC"))
parts.append(furniture(5.05, 2.42, 0.60, 0.40, "BASIN"))
parts.append(furniture(5.75, 2.42, 0.38, 0.90, dashed=True))
parts.append(text(X(5.94), Y(3.52), "SHOWER", size=13, fill="#8d939b"))

# vwc
parts.append(furniture(6.42, 0.32, 0.52, 0.40, "WC"))
parts.append(furniture(7.02, 0.32, 0.42, 0.38, "B"))

# store
parts.append(furniture(4.35, 0.40, 0.55, 1.50, dashed=True))
parts.append(text(X(5.55), Y(1.86), "SHELVES", size=14, fill="#8d939b"))

# ------------------------------------------------------------- labels
LABEL_SHIFT = {
    "MASTER BEDROOM": (0.82, 0.0),
    "BEDROOM 2": (0.05, 0.92),
    "DINING": (0.0, -0.20),
}
NO_AREA = {"DINING"}

for name, x, y, w, h in ROOMS:
    if not name:
        continue
    dx, dy = LABEL_SHIFT.get(name, (0.0, 0.0))
    cx, cy = X(x + w / 2 + dx), Y(y + h / 2 + dy)
    area = w * h
    if area < 4.6:
        parts.append(text(cx, cy + 8, name, size=19, weight="600", spacing="1"))
        parts.append(text(cx, cy + 34, f"{area:.1f} m2", size=16, fill="#777"))
    elif name == "HALL":
        parts.append(text(cx, cy - 10, name, size=26, weight="600", spacing="2"))
        parts.append(text(cx, cy + 26, f"{area:.1f} m2", size=20, fill="#555"))
    else:
        parts.append(text(cx, cy - 12, name, size=26, weight="600", spacing="1"))
        parts.append(text(cx, cy + 22, f"{w:.2f} x {h:.2f} m", size=19, fill="#555"))
        if name not in NO_AREA:
            parts.append(text(cx, cy + 50, f"{area:.1f} m2", size=19, fill="#777"))

# --------------------------------------------------------- dimensions
# overall, top and left
parts.append(dim_h(0.0, W, -1.10, f"{W:.2f}"))
parts.append(dim_v(0.0, H, -1.10, f"{H:.2f}"))
# horizontal chain across the north band
chain_x = [0.0, 4.13, 4.245, 6.195, 6.31, 7.71, 7.825, 11.36, W]
for a, b in zip(chain_x, chain_x[1:]):
    parts.append(dim_h(a, b, -0.55, f"{(b - a):.2f}", size=18))
# horizontal chain across the south band
chain_s = [0.0, 5.13, 5.245, 8.245, 8.36, 11.36, W]
for a, b in zip(chain_s, chain_s[1:]):
    parts.append(dim_h(a, b, H + 0.55, f"{(b - a):.2f}", size=18))
# vertical chain on the west
chain_y = [0.0, 3.83, 3.945, 5.145, 5.26, 9.26, H]
for a, b in zip(chain_y, chain_y[1:]):
    parts.append(dim_v(a, b, -0.55, f"{(b - a):.2f}", size=18))

# --------------------------------------------------------- north arrow
nx, ny = 3320.0, 380.0
parts.append(f'<circle cx="{nx}" cy="{ny}" r="70" fill="none" stroke="#111" stroke-width="3"/>')
parts.append(f'<path d="M {nx} {ny - 58} L {nx + 26} {ny + 34} L {nx} {ny + 14} L {nx - 26} {ny + 34} Z" fill="#111"/>')
parts.append(text(nx, ny + 112, "N", size=30, weight="700"))

# ------------------------------------------------------------ schedule
sx = 3180.0
sy = 640.0
parts.append(text(sx, sy, "ROOM SCHEDULE", size=30, weight="700", anchor="start", spacing="2"))
parts.append(f'<line x1="{sx}" y1="{sy + 16}" x2="{sx + 760}" y2="{sy + 16}" stroke="#111" stroke-width="4"/>')
net = 0.0
rows = []
for name, x, y, w, h in ROOMS:
    if not name:
        continue
    label = "Hall" if name == "HALL" else name.title().replace("V.W.C.", "V.W.C.")
    if name == "BEDROOM 2":
        label = "Bedroom 2"
    if name == "MASTER BEDROOM":
        label = "Master Bedroom"
    if name == "LIVING ROOM":
        label = "Living Room"
    if name == "TOILET & BATH":
        label = "Toilet & Bath"
    if name == "KITCHEN":
        label = "Kitchen"
    if name == "DINING":
        label = "Dining"
    if name == "STORE":
        label = "Store"
    if name == "PANTRY":
        label = "Pantry"
    if name == "HALL":
        label = "Hall and lobby"
    rows.append((label, f"{w:.2f} x {h:.2f}", f"{w * h:.1f}"))
    net += w * h
# the hall arm is part of the hall
arm = [r for r in ROOMS if not r[0]][0]
net += arm[3] * arm[4]

yy = sy + 62
for name, size, area in rows:
    parts.append(text(sx, yy, name, size=21, anchor="start", fill="#222"))
    parts.append(text(sx + 520, yy, size, size=20, anchor="end", fill="#555"))
    parts.append(text(sx + 740, yy, area, size=20, anchor="end", fill="#555"))
    yy += 40
parts.append(f'<line x1="{sx}" y1="{yy - 18}" x2="{sx + 760}" y2="{yy - 18}" stroke="#999" stroke-width="2"/>')
parts.append(text(sx, yy + 20, "Net internal area", size=21, anchor="start", weight="700"))
parts.append(text(sx + 740, yy + 20, f"{net:.1f}", size=21, anchor="end", weight="700"))
parts.append(text(sx, yy + 62, "Gross floor area", size=21, anchor="start", weight="700"))
parts.append(text(sx + 740, yy + 62, f"{W * H:.1f}", size=21, anchor="end", weight="700"))
parts.append(text(sx, yy + 88, "m2, walls included", size=17, anchor="start", fill="#777"))

# notes
ny2 = yy + 160
parts.append(text(sx, ny2, "GENERAL NOTES", size=26, weight="700", anchor="start", spacing="2"))
parts.append(f'<line x1="{sx}" y1="{ny2 + 14}" x2="{sx + 760}" y2="{ny2 + 14}" stroke="#111" stroke-width="3"/>')
notes = [
    "1. All dimensions in metres unless noted.",
    "2. External walls 230 mm, internal walls 115 mm.",
    "3. Clear ceiling height 3.00 m throughout.",
    "4. Door openings 900 mm, front door 1000 mm.",
    "5. Windows are aluminium sliding, 1200 mm sill.",
    "6. Verify all dimensions on site before setting out.",
    "7. Wet areas fall 1:80 to floor gully.",
]
yy = ny2 + 56
for n in notes:
    parts.append(text(sx, yy, n, size=19, anchor="start", fill="#333"))
    yy += 36

# ---------------------------------------------------------- title block
tb_x, tb_y, tb_w, tb_h = 1720.0, 2560.0, 2340.0, 250.0
parts.append(svg_rect(tb_x, tb_y, tb_w, tb_h, fill="none", stroke="#111", stroke_width="4"))
for frac in (0.42, 0.62, 0.78, 0.9):
    parts.append(
        f'<line x1="{tb_x + tb_w * frac:.1f}" y1="{tb_y}" x2="{tb_x + tb_w * frac:.1f}" y2="{tb_y + tb_h}" stroke="#111" stroke-width="2"/>'
    )
parts.append(text(tb_x + 24, tb_y + 48, "FRELUX PLAN STUDIO", size=22, weight="700", anchor="start", spacing="2"))
parts.append(text(tb_x + 24, tb_y + 92, "2 BEDROOM BUNGALOW", size=40, weight="700", anchor="start"))
parts.append(text(tb_x + 24, tb_y + 138, "Ground floor plan, two bedroom apartment bungalow", size=21, anchor="start", fill="#555"))
parts.append(text(tb_x + 24, tb_y + 186, "Preset: 2BR-BUNGALOW  |  Revision A", size=19, anchor="start", fill="#777"))

cells = [
    ("DRAWING", "A-101"),
    ("SCALE", "1:50 @ A3"),
    ("DATE", "10 DEC 2026"),
    ("SHEET", "1 OF 1"),
]
for i, (head, value) in enumerate(cells):
    frac = [0.42, 0.62, 0.78, 0.9][i]
    cx = tb_x + tb_w * frac
    cw = tb_w * ([0.2, 0.16, 0.12, 0.1][i])
    parts.append(text(cx + 18, tb_y + 54, head, size=16, anchor="start", fill="#777", spacing="1"))
    parts.append(text(cx + 18, tb_y + 100, value, size=26, weight="700", anchor="start"))
    if i == 0:
        parts.append(text(cx + 18, tb_y + 150, "PLAN", size=18, anchor="start", fill="#555"))
    if i == 1:
        parts.append(text(cx + 18, tb_y + 150, "METRIC", size=18, anchor="start", fill="#555"))
    if i == 2:
        parts.append(text(cx + 18, tb_y + 150, "ISSUED", size=18, anchor="start", fill="#555"))
    if i == 3:
        parts.append(text(cx + 18, tb_y + 150, "A3", size=18, anchor="start", fill="#555"))

# scale bar, bottom left of the sheet
bx, by = 700.0, 250.0
for i in range(5):
    parts.append(
        svg_rect(bx + i * 200, by, 200, 24, fill="#111" if i % 2 == 0 else "#ffffff", stroke="#111", stroke_width="2")
    )
parts.append(text(bx, by + 66, "0", size=18, fill="#333"))
parts.append(text(bx + 1000, by + 66, "5 m", size=18, fill="#333"))
parts.append(text(bx, by + 118, "SCALE 1:50", size=18, fill="#555", anchor="start"))

svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" '
    'viewBox="0 0 4200 2970">' + "".join(parts) + "</svg>"
)

with open("plan-2br-bungalow.svg", "w") as fh:
    fh.write(svg)

# geometry self check: rooms must not overlap and must sit inside the envelope
def overlaps(a, b):
    _, ax, ay, aw, ah = a
    _, bx, by, bw, bh = b
    return not (ax + aw <= bx or bx + bw <= ax or ay + ah <= by or by + bh <= ay)


for i, a in enumerate(ROOMS):
    for b in ROOMS[i + 1:]:
        assert not overlaps(a, b), f"rooms overlap: {a[0] or 'hall arm'} / {b[0] or 'hall arm'}"
    _, x, y, w, h = a
    assert x >= EXT - 1e-9 and y >= EXT - 1e-9, f"room outside envelope: {a}"
    assert x + w <= W - EXT + 1e-9 and y + h <= H - EXT + 1e-9, f"room outside envelope: {a}"

print(f"svg written: {len(svg)} bytes, {len(ROOMS)} rooms, {len(DOORS)} doors, {len(WINDOWS)} windows")
print(f"envelope {W} x {H} = {W * H:.1f} m2 gross")
