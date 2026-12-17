# Wall editing in the plan drawer and studio

**Status:** built and green. 773 plan tests pass, typecheck clean, `npm run build` OK.

## What a person can now do

- **Add a wall.** The Walls panel in the studio drawer has "Add wall". It drops a
  3 m wall down the middle of the current floor, already selected. Pressing it
  twice gives two walls: the newcomer steps aside instead of stacking on the
  first, because a button that sometimes does nothing reads as broken.
- **Move a wall.** Drag its body on the board. Snapped to the 50 mm grid, and the
  whole drag is one undo step.
- **Move one end.** Drag either end handle. The other end stays exactly where it
  was, which is the rule a draughtsman expects.
- **Turn a wall.** Buttons for −15°, +15° and 90°, plus `R` on the keyboard.
  Angles snap to 15° detents unless an odd angle is typed into the angle field.
  A quarter turn of an axis-aligned wall lands it exactly on the axis.
- **Edit a wall.** Length, angle and thickness are typed fields in the visitor's
  own units. Length is held about the centre, so both ends move equally.
- **Cut openings into a wall.** "Add a door", "Add a window" and "Add an opening"
  on the selected wall. Each opening has its own width and offset, is kept
  inside the wall with a 50 mm nib at each end, and cannot overlap its
  neighbour. Openings are drawn cut through the poché with the door leaf, the
  window glazing or the plain reveal.
- **Delete.** `Delete` on the keyboard or the button in the panel.
- **Undo.** Every wall edit goes through the page's history, so one undo puts a
  wall back where it was.

## Where the code is

| File                                     | What it holds                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/plans/partition-walls.ts`       | The model and every pure operation: `addWall`, `moveWall`, `moveWallEnd`, `rotateWallBy`, `setWallAngle`, `setWallLength`, `setWallThickness`, `setWallHeight`, `removeWall`, `addWallOpening`, `moveWallOpening`, `setWallOpeningWidth`, `removeWallOpening`, plus geometry (`wallLengthMm`, `wallAngleDeg`, `distanceToWall`), fitting (`maxOpeningWidthMm`, `clampOpeningOffset`, `fitOpeningsToWall`) and `wallIssues`. |
| `src/lib/plans/preset-document.ts`       | `PresetDocument.partitions`, restored by `parsePreset` and kept by `serializePreset`. Four new issue codes: `wall-too-short`, `wall-outside`, `wall-opening-too-wide`, `wall-opening-overlap`.                                                                                                                                                                                                                              |
| `src/components/plans/PresetCanvas.tsx`  | Draws the wall layer over the rooms with openings cut, and handles the three new drag kinds (`wall`, `wallEnd`, plus pinch-restore).                                                                                                                                                                                                                                                                                        |
| `src/components/plans/WallInspector.tsx` | The Walls panel: the list, the add button, the numbers and the opening controls.                                                                                                                                                                                                                                                                                                                                            |
| `src/lib/plans/plan-svg.ts`              | Hand-drawn walls and their openings on the exported drawing.                                                                                                                                                                                                                                                                                                                                                                |
| `src/lib/plans/plan-sheet.ts`            | Hand-drawn walls and their openings on the printable sheet, PNG and PDF.                                                                                                                                                                                                                                                                                                                                                    |

## Tests

- `src/lib/plans/partition-walls.test.ts` — 36 cases: grid snapping and squaring
  of hand-drawn walls, minimum length, no stacked duplicates, moving, moving one
  end, quarter turns and odd angles, length about the centre, thickness clamps,
  opening widths, offsets, nibs, neighbour collisions, the sheet printing a wall
  and cutting its opening.
- `src/pages/PlanStudio.walls.test.tsx` — 14 behavioural cases driving the real
  studio: add and edit, typed length, quarter turn, 15° turn, thickness, door,
  window and opening on one wall, sliding an opening without running off,
  removing an opening, deleting a wall, one-step undo, openings surviving a turn,
  and two walls drawn as two objects.

## Closed on 2026-12-14

- **Draw a wall by dragging.** "Draw wall" in the Walls panel lays a sheet over
  the board: press where the wall starts, drag, release. It is squared to the
  grid unless Shift is held, a tap draws nothing, and Esc leaves draw mode.
- **Dragging a wall on the board** used the pointer's screen pixels as the
  pickup point and plan metres for the move, so the first move threw the wall
  hundreds of metres. Both wall drags now measure in plan metres.
- **Wall height** is in the panel. A lower height prices a low wall; typing the
  ceiling back makes it full height again.
- **Opening width** is typed per opening, held inside the wall and clear of its
  neighbours.
- **Feet and inches.** Length, height, thickness, opening width and position
  are typed and read in the visitor's own units.
- **Partitions and the takeoff engines.** A partition's run and both faces of
  its area join the internal walls Build-to-Roof prices, at the wall's own
  height where one is set. Its doors and windows reach the opening schedule; a
  plain opening, which has no leaf to buy, does not.
- **Floors and transforms.** `copyFloor`, `removeFloor`, `scaleFloorPlan` and
  `shiftToOrigin` carry partitions.
- **Outside the building.** A drag of a wall or of one end stops at the outline.
- **Overlapping openings.** Placing several openings could stack two on one
  spot; placement now picks the nearest free stretch of wall.

## Walls between rooms (2026-12-14)

The walls rooms share are editable too, in `src/lib/plans/room-walls.ts` and
the "Walls between rooms" panel. They stay room edges, never partitions, so
the takeoff counts each one exactly once (the module's test checks the walls
it finds add up to `internalWallM`).

- **Select** on the board (the live stretches skip doors, so a door is still
  the door's to drag) or in the panel's list.
- **Slide** by dragging, by arrow keys (square to the wall; Shift for ten
  steps) or by typing the line. Every room on either side follows, so no gap or
  overlap opens. A move stops at the last grid step that keeps every room at its
  minimum and clear of the others. Doors across the move keep their place.
- **Door or window** centred on the shared stretch, owned by the room west or
  north of it, so it is scheduled once.
- **Divide** a chosen room across or down. Its doors and windows go with the
  part they sit in.
- **Join rooms** removes a wall with one room each side of the same depth. A
  wall that would leave an L-shaped room says so and does nothing.
- One undo per drag, typed value or nudge run. Feet and inches throughout.

Turned rooms take part. A room's stored x, y, w and h are its box before it was
turned, and the turn is applied about that box's centre, so a room's own frame is
its stored coordinates. `src/lib/plans/room-frame.ts` changes basis: rooms whose
turn is a whole number of quarter turns become plain rectangles in the frame
(with their sides swapped where the turn is a quarter), and every room comes back
with the same centre, size and angle. Finding the shared wall, sliding it,
hanging a door in it, dividing a turned room and joining two turned rooms all
run through that frame, and the board draws a turned wall on the line it actually
runs along and slides it square to itself.

## Still open

- Nothing in this area. Real-world accuracy of the quantities still needs
  checking against real bills of quantities; that is data, not code.

## Closed 2026-12-17: walls in line are one wall, priced once

Joining two hand-drawn walls (`joinWallsInLine`) makes them one wall in the
document. Until they are joined, and for a wall drawn along a room's edge
(shared or outside), the stretch they share was priced twice and drawn twice.
`partitionSharedSpans` in `preset-document.ts` finds those stretches (lines
within 25 mm, overlap over 10 mm, turned rooms included, earlier walls kept
whole), and every count uses only the rest (`partitionBuiltLengths`): the
internal run and wall area, the face above a low wall, and the off-block runs.
The board and the printed sheet draw only a wall's own stretch, so the two read
as one; a chosen wall still shows its whole length. Openings stay where they
were placed. The studio warns (`wall-on-wall`) so a duplicate drawn by mistake
can be removed. Covered by `__tests__/partition-collinear.test.ts`.

## Closed 2026-12-14

- **Turned rooms** can have their shared walls edited. See above; the divide
  buttons no longer ask for a square room.
- **A plain opening now removes its wall.** `plainOpeningDeduction` in
  `src/lib/plans/plan-costing.ts` measures every `opening`-category way through
  at its own height (or the full wall where none is given) and both takes the
  area out of `netWallAreaM2` and shortens the run the engines turn into blocks
  and paint by the equivalent length at that floor's ceiling. A plain opening is
  still never in the priced schedule: it has no leaf and no frame to buy.
- **Test count corrected.** The `9962e7de` commit message says 26 new cases; the
  true number is 25 (17 in `room-walls.test.ts`, 8 in
  `PlanStudio.room-walls.test.tsx`). The message cannot be rewritten without
  rewriting `main`, so the record is corrected here.

## Closed 2026-12-16

- **Substructure keeps the whole internal run.** Plain openings and low
  partitions used to shorten `internal_wall_length`, which also shortened the
  DPC and internal footings under them. The run is now passed whole, and the
  face nobody builds goes to the engine as `internal_wall_void_area`
  (`partitionVoidAreaM2` in `plan-costing.ts`), which comes off the internal
  wall gross area only. It is clamped to the run, validated as non-negative and
  scaled as an area in feet estimates. Covered by
  `build-to-roof-internal-void.test.ts`, `plain-openings.test.ts` and
  `partition-pricing.test.ts`.
- **Turned rooms keep their shared wall.** The room frame no longer rounds to
  the millimetre in and out, a slide sets both rooms against the same line, and
  a turned room is reopened to 0.1 mm (including a negative corner) instead of
  being snapped to the grid. Covered at nine angles for save and reopen, and
  also for division, forty nudges out and back, and the minimum size
  (`room-walls-turned-precision.test.ts`).
- **The position field of a turned wall** shows the depth of the room before it
  (`roomWallDepth`), not a frame coordinate that could be negative
  (`RoomWallPanel.test.tsx`).

## Notes for whoever picks this up

- The wall layer sits between the room fills and the furniture, so a bed drawn
  over a partition reads correctly.
- Wall openings are millimetres, like the room openings; positions are metres.
- `addWall` refuses a wall shorter than `WALL_MIN_LENGTH_M` (300 mm) by returning
  the document untouched, so the caller can say why without undoing anything.
