/**
 * The static copy for /drywall-calculator.
 *
 * One calculator covers partitions and ceilings in every market, so the page a
 * crawler reads has to say that plainly: the same takeoff, the packs each
 * country actually sells, and what happens when a pack has no recorded price.
 * The pack rows are the same ones src/lib/estimation/drywall-sku.ts uses;
 * src/lib/estimation/__tests__/drywall-page-parity.test.ts fails if they drift.
 */

export const PACK_ROWS = [
  {
    market: "United States",
    board: "4 ft x 8 ft sheet",
    framing: "10 ft steel stud and U-track",
    fixings: "1,000-count box",
    jointing: "4.5 gal pail",
  },
  {
    market: "Canada",
    board: "4 ft x 8 ft sheet",
    framing: "10 ft stud, 12 ft track",
    fixings: "1,000-count box",
    jointing: "4.5 gal pail",
  },
  {
    market: "United Kingdom",
    board: "2400 x 1200 mm board",
    framing: "3000 mm C-stud and U-track",
    fixings: "1,000-piece box",
    jointing: "20 kg bag",
  },
  {
    market: "Mexico",
    board: "2400 x 1200 mm board",
    framing: "3050 mm stud and channel",
    fixings: "1,000-piece box",
    jointing: "20 kg bag",
  },
  {
    market: "United Arab Emirates",
    board: "2400 x 1200 mm board",
    framing: "3000 mm stud, 3600 mm channel",
    fixings: "1,000-piece box",
    jointing: "20 kg pail",
  },
  {
    market: "China",
    board: "2400 x 1200 mm board",
    framing: "3000 mm stud and channel",
    fixings: "1,000-piece box",
    jointing: "20 kg bag",
  },
  {
    market: "Nigeria",
    board: "2400 x 1200 mm board",
    framing: "3000 mm stud and channel",
    fixings: "1,000-piece box",
    jointing: "20 kg bag",
  },
];

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export function renderDrywallPage() {
  const rows = PACK_ROWS.map(
    (row) => `<tr>
      <th scope="row">${escapeHtml(row.market)}</th>
      <td>${escapeHtml(row.board)}</td>
      <td>${escapeHtml(row.framing)}</td>
      <td>${escapeHtml(row.fixings)}</td>
      <td>${escapeHtml(row.jointing)}</td>
    </tr>`,
  ).join("\n");

  return `<h1>Drywall, framing and ceiling calculator</h1>
<p>One calculator covers the whole drywall trade: plasterboard, metal studs, top and bottom track, furring channel for a suspended ceiling, screws, joint tape and joint compound. You enter a partition run and, if there is one, a ceiling area; the takeoff does the rest in the units and packs your market sells.</p>

<h2>What the calculator takes</h2>
<p>Partition length, height and how many similar runs, stud spacing, board allowance, one or two boarded faces, one or two layers of board, and the doors and windows in the run. A ceiling is a separate input with its area, channel spacing and the channel length the local trade stocks, because a ceiling is board on channels rather than another wall.</p>

<h2>What it returns</h2>
<p>Boards to the market's own sheet size, the studs the run needs including two jamb studs and a header per opening, top and bottom track in stock lengths, furring channel for the ceiling, screws at the density the trade uses, joint tape and joint compound by finished face. Openings come off the boarded face and add framing back, so a door does not silently reduce the order.</p>

<h2>Packs by market</h2>
<p>The engineering quantities are the same everywhere. What changes is the pack on the shelf and the currency on the invoice:</p>
<table>
  <caption>Board, framing, fixing and jointing packs by market</caption>
  <thead><tr><th scope="col">Market</th><th scope="col">Board</th><th scope="col">Framing</th><th scope="col">Fixings</th><th scope="col">Jointing</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>

<h2>When a price is missing</h2>
<p>A material with no recorded price in your market still shows its exact quantity: the calculator says how many sheets, studs, channels, boxes or pails to order, marks that line "Rate pending", and leaves it out of the total. The total then names itself as the priced lines only and counts the rates still missing, so a part-priced order is never mistaken for a complete one and a missing rate is never shown as zero.</p>

<h2>What it does not do</h2>
<p>Engineered lintels, cripple studs, deflection heads, bracing, service penetrations and fire-rated assemblies are outside the takeoff. Confirm the local framing specification and the board manufacturer's datasheet before you buy.</p>`;
}
