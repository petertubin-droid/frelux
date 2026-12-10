/**
 * The engine end to end, with a recogniser that stands in for Tesseract.
 *
 * This is the test that would catch the engine being wired up wrong: it runs the
 * same call the studio makes, on a page of words laid out like a drawing, and
 * checks the board that comes out is one the studio will accept.
 */
import { describe, expect, it } from "vitest";
import { readDrawing } from "../index";
import { validatePreset } from "@/lib/plans/preset-document";
import type { OcrPage, TextRecognizer } from "../types";

const word = (text: string, x: number, y: number, confidence = 92) => ({
  text,
  confidence,
  bbox: { x, y, w: Math.max(12, text.length * 9), h: 18 },
});

const twoBedroom: OcrPage = {
  widthPx: 1200,
  heightPx: 1200,
  confidence: 90,
  words: [
    word("LIVING", 600, 100),
    word("ROOM", 665, 100),
    word("4.2", 600, 125),
    word("x", 632, 125),
    word("5.0", 650, 125),
    word("BEDROOM", 100, 100),
    word("3600", 100, 125),
    word("x", 145, 125),
    word("4200", 165, 125),
    word("KITCHEN", 600, 600),
    word("3.0m", 600, 625),
    word("x", 645, 625),
    word("3.6m", 665, 625),
    word("BATH", 100, 600),
    word("2.1", 100, 625),
    word("x", 132, 625),
    word("2.4", 150, 625),
  ],
};

const fake = (page: OcrPage): TextRecognizer => ({
  async recognise() {
    return page;
  },
});

const image = () => new Blob(["fake"], { type: "image/png" });

describe("readDrawing", () => {
  it("turns a drawing into a board the studio accepts", async () => {
    const result = await readDrawing(image(), { recogniser: fake(twoBedroom) });
    const names = result.build.document.rooms.map((room) => room.name);
    expect(names).toContain("Living Room");
    expect(names).toContain("Bedroom");
    expect(names).toContain("Kitchen");
    expect(names).toContain("Bathroom");
    expect(result.review.roomsFound).toBe(4);
    expect(result.review.confidence).toBeGreaterThan(0);
    const errors = validatePreset(result.build.document).filter(
      (issue) => issue.level === "error",
    );
    expect(errors).toEqual([]);
  });

  it("reads the imperial drawing in the visitor's own system", async () => {
    const imperial: OcrPage = {
      widthPx: 800,
      heightPx: 800,
      confidence: 88,
      words: [
        word("BEDROOM", 100, 100),
        word("12'6\"", 100, 125),
        word("x", 165, 125),
        word("14'", 185, 125),
      ],
    };
    const result = await readDrawing(image(), {
      recogniser: fake(imperial),
      system: "imperial",
    });
    const room = result.build.document.rooms[0];
    expect(Math.round(room.w / 0.0254)).toBe(150);
    expect(Math.round(room.h / 0.0254)).toBe(168);
  });

  it("reports an unreadable drawing as an empty board, not as a failure", async () => {
    const blank: OcrPage = { words: [], widthPx: 100, heightPx: 100, confidence: 0 };
    const result = await readDrawing(image(), { recogniser: fake(blank) });
    expect(result.build.document.rooms).toEqual([]);
    expect(result.review.roomsFound).toBe(0);
    expect(result.review.confidence).toBe(0);
  });

  it("throws when the recogniser itself fails, so the screen can say why", async () => {
    const broken: TextRecognizer = {
      async recognise() {
        throw new Error("worker crashed");
      },
    };
    await expect(readDrawing(image(), { recogniser: broken })).rejects.toThrow(
      "worker crashed",
    );
  });

  it("refuses to run without a recogniser rather than returning an empty plan", async () => {
    await expect(readDrawing(image())).rejects.toThrow(/recogniser/);
  });

  it("passes the review screen what it needs to warn the reader", async () => {
    const result = await readDrawing(image(), { recogniser: fake(twoBedroom) });
    expect(result.review).toMatchObject({
      roomsFound: expect.any(Number),
      unresolvedLabels: expect.any(Array),
      unnamedDimensions: expect.any(Array),
      rejectedText: expect.any(Array),
      enlarged: expect.any(Array),
      capped: expect.any(Array),
    });
  });
});
