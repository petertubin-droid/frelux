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

## Remaining work, honestly

- **Draw a wall by dragging on the board.** Today "Add wall" places a wall you
  then drag into position. A press-drag-release draw mode would be quicker on a
  phone and is the obvious next step.
- **Wall height per wall** is modelled (`heightMm`) and clamped, but the panel
  does not expose it yet, and the costing does not read it.
- **Partitions and the takeoff engines.** The hand-drawn walls are drawn,
  measured by `wallIssues` and printed, but the quantity engines still price the
  rooms' own walls. A partition adds plaster and paint that is not yet counted.
- **Floors.** Partitions carry a `floor`, and the board and sheet filter by it,
  but `copyFloor` and `removeFloor` do not yet move partitions between floors.
- **Merging collinear partitions** with the room walls, so two walls in line are
  drawn as one, is not done. They are drawn separately and overlap cleanly.
- A wall can currently be dragged outside the building outline; `wallIssues`
  reports it as `wall-outside` rather than refusing the drag.

## Notes for whoever picks this up

- The wall layer sits between the room fills and the furniture, so a bed drawn
  over a partition reads correctly.
- Wall openings are millimetres, like the room openings; positions are metres.
- `addWall` refuses a wall shorter than `WALL_MIN_LENGTH_M` (300 mm) by returning
  the document untouched, so the caller can say why without undoing anything.
