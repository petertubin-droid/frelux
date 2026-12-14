import { describe, expect, it } from "vitest";
import { placeCard } from "@/lib/plans/tutorial-placement";

const card = { width: 360, height: 240 };
const screen = { width: 1440, height: 900 };

describe("where the desktop tutorial card goes", () => {
  it("centres when there is nothing to point at", () => {
    expect(placeCard(null, card, screen)).toEqual({ top: 330, left: 540 });
  });

  it("sits to the right of a control with room beside it", () => {
    const place = placeCard(
      { top: 100, left: 100, width: 300, height: 40 },
      card,
      screen,
    );
    expect(place.left).toBe(414);
    expect(place.top).toBe(100);
  });

  it("goes to the left when the right is full", () => {
    const place = placeCard(
      { top: 100, left: 1000, width: 300, height: 40 },
      card,
      screen,
    );
    expect(place.left).toBe(1000 - 14 - 360);
  });

  it("goes below a control as wide as the window", () => {
    const place = placeCard(
      { top: 100, left: 0, width: 1440, height: 60 },
      card,
      screen,
    );
    expect(place.top).toBe(174);
  });

  it("stays inside the window for a control larger than it", () => {
    const place = placeCard(
      { top: -200, left: 0, width: 1440, height: 2000 },
      card,
      screen,
    );
    expect(place.top).toBeGreaterThanOrEqual(12);
    expect(place.top + card.height).toBeLessThanOrEqual(screen.height - 12);
    expect(place.left + card.width).toBeLessThanOrEqual(screen.width - 12);
  });

  it("never runs off the bottom beside a low control", () => {
    const place = placeCard(
      { top: 850, left: 100, width: 200, height: 30 },
      card,
      screen,
    );
    expect(place.top + card.height).toBeLessThanOrEqual(screen.height - 12);
  });
});
