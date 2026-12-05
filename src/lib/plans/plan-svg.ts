/**
 * The floor plan drawing for a design plan.
 *
 * A plan card without a drawing is a price list; with one it is a house. The
 * drawing is generated from the same room rectangles the engines measure, so
 * what a visitor sees is what the takeoff costs. Rooms are shelved into rows in
 * schedule order, scaled to a fixed viewBox, with the overall dimensions and a
 * north arrow, which is how a Nigerian bungalow drawing is normally read.
 */

import type { PlanRoom, PlanSpecification } from "./plan-presets";

const WIDTH = 640;
const HEIGHT = 460;
const MARGIN = 28;
const GAP = 3;

interface Placed {
  room: PlanRoom;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Shelf packing: fill a row until it is full, then start the next one. */
function placeRooms(rooms: PlanRoom[]): {
  placed: Placed[];
  width: number;
  height: number;
} {
  const drawable = rooms.flatMap((room) =>
    Array.from({ length: room.quantity }, (_, index) => ({
      ...room,
      name: room.quantity > 1 ? `${room.name} ${index + 1}` : room.name,
    })),
  );
  const totalArea = drawable.reduce(
    (total, room) => total + room.lengthM * room.widthM,
    0,
  );
  const targetWidth = Math.sqrt(totalArea * 1.25);
  const placed: Placed[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  for (const room of drawable) {
    const w = room.widthM;
    const h = room.lengthM;
    if (x > 0 && x + w > targetWidth) {
      x = 0;
      y += rowHeight + GAP / 10;
      rowHeight = 0;
    }
    placed.push({ room, x, y, w, h });
    x += w + GAP / 10;
    rowHeight = Math.max(rowHeight, h);
  }
  const width = Math.max(...placed.map((p) => p.x + p.w), 1);
  const height = Math.max(...placed.map((p) => p.y + p.h), 1);
  return { placed, width, height };
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Wet rooms read darker, so the drawing shows the services at a glance. */
function fillFor(room: PlanRoom): string {
  if (room.spaceType === "bathroom" || room.spaceType === "toilet")
    return "#dbeafe";
  if (room.spaceType === "kitchen") return "#fef3c7";
  if (room.spaceType === "veranda" || room.spaceType === "balcony")
    return "#ecfdf5";
  if (room.spaceType === "corridor") return "#f1f5f9";
  return "#ffffff";
}

export function planSvg(plan: PlanSpecification): string {
  const { placed, width, height } = placeRooms(plan.rooms);
  const scale = Math.min(
    (WIDTH - MARGIN * 2) / width,
    (HEIGHT - MARGIN * 2) / height,
  );
  const offsetX = MARGIN + (WIDTH - MARGIN * 2 - width * scale) / 2;
  const offsetY = MARGIN + (HEIGHT - MARGIN * 2 - height * scale) / 2;

  const rooms = placed
    .map(({ room, x, y, w, h }) => {
      const px = offsetX + x * scale;
      const py = offsetY + y * scale;
      const pw = w * scale;
      const ph = h * scale;
      const small = pw < 92 || ph < 62;
      const label = escapeXml(room.name);
      const size = `${room.widthM.toFixed(2)} × ${room.lengthM.toFixed(2)} m`;
      return `<g>
    <rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="${fillFor(room)}" stroke="#0f172a" stroke-width="1.6" />
    <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 - (small ? 0 : 5)).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="${small ? 9 : 11}" font-weight="600" fill="#0f172a">${label}</text>
    ${
      small
        ? ""
        : `<text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 10).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="9" fill="#475569">${escapeXml(size)}</text>`
    }
  </g>`;
    })
    .join("\n");

  const dimX = offsetY + height * scale + 16;
  const dimY = offsetX + width * scale + 16;

  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(plan.name)} floor plan, ${plan.floorAreaM2} square metres" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="#f8fafc" />
${rooms}
  <g stroke="#334155" stroke-width="1" fill="none">
    <line x1="${offsetX.toFixed(1)}" y1="${dimX.toFixed(1)}" x2="${(offsetX + width * scale).toFixed(1)}" y2="${dimX.toFixed(1)}" />
    <line x1="${dimY.toFixed(1)}" y1="${offsetY.toFixed(1)}" x2="${dimY.toFixed(1)}" y2="${(offsetY + height * scale).toFixed(1)}" />
  </g>
  <text x="${(offsetX + (width * scale) / 2).toFixed(1)}" y="${(dimX + 14).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" fill="#334155">${width.toFixed(2)} m</text>
  <text x="${(dimY + 6).toFixed(1)}" y="${(offsetY + (height * scale) / 2).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" fill="#334155" transform="rotate(90 ${(dimY + 6).toFixed(1)} ${(offsetY + (height * scale) / 2).toFixed(1)})">${height.toFixed(2)} m</text>
  <g transform="translate(${WIDTH - 52} ${HEIGHT - 56})">
    <circle cx="0" cy="0" r="15" fill="#ffffff" stroke="#334155" stroke-width="1" />
    <path d="M0 -10 L4 6 L0 3 L-4 6 Z" fill="#0f172a" />
    <text x="0" y="26" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="9" fill="#334155">N</text>
  </g>
</svg>`;
}
