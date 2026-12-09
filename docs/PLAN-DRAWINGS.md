# Plan drawings

Dimensioned floor plans drawn from a coordinate table, not from an image model,
so the walls, openings and dimension strings all come from the same numbers.

## What exists

- `docs/plans/2br-bungalow-ground-floor.svg` and `.png`: A3 landscape, scale
  1:50, ground floor plan of a two bedroom bungalow. 11.59 x 9.49 m, 110.0 m2
  gross, 95.4 m2 net.
- `docs/plans/draw_plan.py`: the generator. Room rectangles, doors, windows and
  furniture are tables at the top of the file; the wall poché is what remains
  when the rooms are punched out of the envelope, so a room can never be drawn
  outside a wall.

## How it is checked

The generator asserts that no two rooms overlap and that every room sits inside
the envelope. After rendering, the sheet is checked three ways: every room
centre is paper white, the walls between rooms are solid, and no text touches a
wall or a furniture symbol. Those checks caught a real void in the east middle
band on the first pass, and three labels sitting on furniture.

## Room schedule (as drawn)

| Room           | Size (m)    | Area (m2) |
| -------------- | ----------- | --------- |
| Master Bedroom | 3.90 x 3.60 | 14.0      |
| Bedroom 2      | 3.54 x 3.60 | 12.7      |
| Living Room    | 4.90 x 4.00 | 19.6      |
| Dining         | 3.00 x 4.00 | 12.0      |
| Kitchen        | 3.00 x 4.00 | 12.0      |
| Toilet & Bath  | 1.95 x 1.49 | 2.9       |
| V.W.C.         | 1.40 x 1.20 | 1.7       |
| Store          | 1.95 x 2.00 | 3.9       |
| Pantry         | 3.00 x 1.20 | 3.6       |
| Hall and lobby | 8.02 x 1.20 | 13.0      |

## Remaining work

- The generator is Python, which is the only Python in the repository. If these
  drawings are to be produced in CI, port it to TypeScript next to
  `src/lib/plans/` so it shares the catalogue room schedule instead of holding
  its own copy.
- Only the two bedroom bungalow is drawn. The catalogue holds more types
  (`3br-bungalow`, `2br-flat`, and so on) and each needs its own layout, not a
  scaled copy, because the room depths do not compose.
- The drawing is a design sample, not a construction issue: no structural
  layout, no electrical or plumbing runs, no foundation or roof plan. Those are
  separate sheets.
