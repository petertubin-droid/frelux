/**
 * The reading rules that make the engine usable outside an English, metric
 * drawing, and the defects the first version had: a label and its size on one
 * line, an imperial door read as feet, a size written twice in two units, a
 * room sized by area only, and an opening's stated size thrown away.
 */
import { describe, expect, it, vi } from "vitest";

import { buildDocumentFromOcr } from "../build";
import { matchLabel, normaliseLabelText } from "../labels";
import { findOpenings, parseOpeningSize } from "../openings";
import { findDimensionPairs, groupLines, interpretPage } from "../parse";
import {
  collectWords,
  createTesseractRecognizer,
  drawingLanguageForMarket,
} from "../recognizer";
import {
  findArea,
  normaliseDigits,
  parseLength,
  parseOpeningLength,
} from "../units";
import type { OcrPage, OcrWord } from "../types";
import { validatePreset } from "@/lib/plans/preset-document";

const word = (
  text: string,
  x: number,
  y: number,
  confidence = 90,
): OcrWord => ({
  text,
  confidence,
  bbox: { x, y, w: Math.max(12, text.length * 9), h: 18 },
});

const pageOf = (words: OcrWord[]): OcrPage => ({
  words,
  widthPx: 1000,
  heightPx: 1000,
  confidence: 90,
});

describe("digits as drawings in every market print them", () => {
  it("reads a decimal comma as a decimal point and a thousands comma as nothing", () => {
    expect(parseLength("3,60 m")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3,6")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("4,200")?.metres).toBeCloseTo(4.2, 3);
  });

  it("reads Arabic-Indic, Persian and full-width digits", () => {
    expect(normaliseDigits("٣٦٠٠")).toBe("3600");
    expect(normaliseDigits("۴۲۰۰")).toBe("4200");
    expect(parseLength("３６００")?.metres).toBeCloseTo(3.6, 3);
  });
});

describe("a label and its size on one line", () => {
  it("reads the size off a line that also carries the room name", () => {
    const lines = groupLines([
      word("BEDROOM", 100, 100),
      word("3600", 175, 100),
      word("x", 220, 100),
      word("4200", 235, 100),
    ]);
    const { pairs } = findDimensionPairs(lines, "metric");
    expect(pairs).toHaveLength(1);
    expect(pairs[0].across.metres).toBeCloseTo(3.6, 3);
    expect(pairs[0].down.metres).toBeCloseTo(4.2, 3);
  });

  it("builds the room from that one line", () => {
    const result = interpretPage(
      pageOf([
        word("KITCHEN", 100, 100),
        word("3.0m", 175, 100),
        word("x", 215, 100),
        word("3.6m", 230, 100),
      ]),
    );
    expect(result.rooms).toHaveLength(1);
    expect(result.rooms[0]).toMatchObject({
      name: "Kitchen",
      widthM: 3,
      lengthM: 3.6,
    });
  });

  it("reads feet and inches written as several words, and joined separators", () => {
    const imperial = groupLines([
      word("DEN", 100, 100),
      word("12'", 140, 100),
      word('6"', 170, 100),
      word("x", 195, 100),
      word("14'", 210, 100),
    ]);
    const { pairs } = findDimensionPairs(imperial, "imperial");
    expect(pairs[0].across.metres).toBeCloseTo(3.81, 2);
    expect(pairs[0].down.metres).toBeCloseTo(4.267, 2);

    const joined = findDimensionPairs(
      groupLines([word("3600x4200", 10, 10)]),
      "metric",
    );
    expect(joined.pairs[0].raw).toBe("3600 x 4200");
  });
});

describe("a size written twice, in two units", () => {
  it("keeps one room, in the visitor's system, and reports the other reading", () => {
    const words = [
      word("BEDROOM", 100, 100),
      word("3.60m", 100, 130),
      word("x", 150, 130),
      word("4.20m", 165, 130),
      word("(11'10\"", 220, 130),
      word("x", 285, 130),
      word("13'9\")", 300, 130),
    ];
    const metric = interpretPage(pageOf(words), "metric");
    expect(metric.rooms).toHaveLength(1);
    expect(metric.rooms[0].widthM).toBeCloseTo(3.6, 3);
    expect(metric.duplicateDimensions).toHaveLength(1);
    expect(metric.unnamedDimensions).toEqual([]);

    const imperial = interpretPage(pageOf(words), "imperial");
    expect(imperial.rooms).toHaveLength(1);
    expect(imperial.rooms[0].widthM).toBeCloseTo(3.607, 2);
  });
});

describe("openings keep the size the drawing wrote", () => {
  it("reads a bare imperial door size as inches, not feet", () => {
    expect(parseOpeningLength("36", "imperial")?.metres).toBeCloseTo(0.914, 3);
    expect(parseOpeningSize("36 x 80", "imperial")).toEqual({
      widthMm: 914,
      heightMm: 2032,
    });
    // A room figure on the same drawing is still feet.
    expect(parseLength("12", "imperial")?.metres).toBeCloseTo(3.658, 3);
  });

  it("does not turn a door's size into a room", () => {
    const result = interpretPage(
      pageOf([
        word("BEDROOM", 100, 100),
        word("3600", 100, 130),
        word("x", 150, 130),
        word("4200", 165, 130),
        word("D1", 100, 160),
        word("900", 130, 160),
        word("x", 165, 160),
        word("2100", 180, 160),
      ]),
    );
    expect(result.rooms).toHaveLength(1);
    expect(result.rejectedText).toEqual([]);
    expect(result.rooms[0].openings).toEqual([
      {
        code: "D1",
        category: "internal_door",
        widthMm: 900,
        heightMm: 2100,
        sizedByDefault: false,
      },
    ]);
  });

  it("marks a size as defaulted only when no size was read", () => {
    const { openings } = findOpenings(
      [{ text: "W1 9999 x 1", centre: { x: 0, y: 0 }, confidence: 90 }],
      "metric",
    );
    expect(openings[0].sizedByDefault).toBe(true);
  });

  it("places the stated size, and an entrance as an entrance door at the front", () => {
    const result = interpretPage(
      pageOf([
        word("LIVING", 100, 100),
        word("ROOM", 165, 100),
        word("5000", 100, 130),
        word("x", 150, 130),
        word("4200", 165, 130),
        word("W1", 100, 160),
        word("1500", 130, 160),
        word("x", 175, 160),
        word("1200", 190, 160),
        word("ENTRANCE", 100, 190),
      ]),
    );
    const built = buildDocumentFromOcr(result);
    const openings = built.document.rooms[0].openings ?? [];
    expect(openings.find((o) => o.category === "window")).toMatchObject({
      widthMm: 1500,
      heightMm: 1200,
    });
    expect(openings.find((o) => o.category === "entrance_door")).toMatchObject({
      wall: "south",
    });
    expect(
      validatePreset(built.document).filter((issue) => issue.level === "error"),
    ).toEqual([]);
  });

  it("gives each mark to its own room even when two rooms have the same size", () => {
    const result = interpretPage(
      pageOf([
        word("BEDROOM", 100, 100),
        word("3600", 100, 130),
        word("x", 150, 130),
        word("3600", 165, 130),
        word("BEDROOM", 700, 700),
        word("3600", 700, 730),
        word("x", 750, 730),
        word("3600", 765, 730),
        word("W1", 700, 760),
      ]),
    );
    const second = result.rooms.find((room) => room.name === "Bedroom 2");
    expect(second?.windows).toBe(1);
    expect(
      result.rooms.find((room) => room.name === "Bedroom 1")?.windows,
    ).toBeUndefined();
  });
});

describe("rooms sized by area", () => {
  it("reads m², square feet and the Japanese jō", () => {
    expect(findArea("12.5 m²")?.squareMetres).toBe(12.5);
    expect(findArea("135 sq ft")?.squareMetres).toBeCloseTo(12.54, 2);
    expect(findArea("6帖")?.squareMetres).toBeCloseTo(9.72, 2);
    expect(findArea("2 m²")).toEqual({
      squareMetres: 2,
      unit: "m2",
      raw: "2 m²",
    });
    expect(findArea("0.2 m²")).toBeNull();
  });

  it("draws an area-only room square and says so", () => {
    const result = interpretPage(
      pageOf([word("洋室", 100, 100), word("6帖", 150, 100)]),
    );
    expect(result.rooms).toHaveLength(1);
    expect(result.rooms[0]).toMatchObject({
      spaceType: "bedroom",
      areaOnly: true,
    });
    expect(result.rooms[0].widthM).toBeCloseTo(Math.sqrt(9.72), 2);
    expect(result.areaOnlyRooms).toEqual(["Bedroom"]);
  });
});

describe("room names in the languages drawings are lettered in", () => {
  it.each([
    ["Küche", "kitchen"],
    ["KUCHE", "kitchen"],
    ["Baño", "bathroom"],
    ["Séjour", "living_room"],
    ["Slaapkamer", "bedroom"],
    ["Recámara", "bedroom"],
    ["Cozinha", "kitchen"],
    ["Salle à manger", "dining"],
    ["Drawing room", "living_room"],
    ["Car porch", "garage"],
    ["En-suite", "bathroom"],
    ["卧 室", "bedroom"],
    ["客厅", "living_room"],
    ["卫生间", "bathroom"],
    ["キッチン", "kitchen"],
    ["LDK", "living_room"],
    ["مطبخ", "kitchen"],
    ["غرفة نوم", "bedroom"],
    ["مجلس", "living_room"],
  ])("%s is a %s", (text, spaceType) => {
    expect(matchLabel(text)?.spaceType).toBe(spaceType);
  });

  it("keeps a Japanese voiced mark, which is a letter and not an accent", () => {
    expect(normaliseLabelText("バス")).toBe("バス");
  });

  it("still sees no room in a drawing number", () => {
    expect(matchLabel("A-101 REV 3")).toBeNull();
  });
});

describe("review numbers", () => {
  it("numbers repeated room names and reports room confidence, not page noise", () => {
    const result = interpretPage({
      ...pageOf([
        word("BEDROOM", 100, 100),
        word("3600", 100, 130),
        word("x", 150, 130),
        word("4200", 165, 130),
        word("BEDROOM", 700, 100),
        word("3000", 700, 130),
        word("x", 750, 130),
        word("3600", 765, 130),
        word("~~", 400, 900, 5),
      ]),
    });
    expect(result.rooms.map((room) => room.name)).toEqual([
      "Bedroom 1",
      "Bedroom 2",
    ]);
    expect(result.confidence).toBeCloseTo(90, 0);
  });

  it("says when a figure carried no unit and how it was read", () => {
    const result = interpretPage(
      pageOf([
        word("BEDROOM", 100, 100),
        word("3600", 100, 130),
        word("x", 150, 130),
        word("4200", 165, 130),
      ]),
    );
    expect(result.rooms[0].unitNote).toBe(
      "no unit written, read as millimetres",
    );
  });
});

describe("the recogniser", () => {
  it("asks for the word boxes, without which every drawing reads as empty", async () => {
    const recognize = vi.fn(async () => ({
      data: {
        blocks: [
          {
            paragraphs: [
              {
                lines: [
                  {
                    words: [
                      {
                        text: "BEDROOM",
                        confidence: 91,
                        bbox: { x0: 10, y0: 10, x1: 80, y1: 28 },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    }));
    const terminate = vi.fn(async () => undefined);
    const createWorker = vi.fn(async () => ({ recognize, terminate }));
    vi.doMock("tesseract.js", () => ({ createWorker }));
    const progress: number[] = [];
    const page = await createTesseractRecognizer({
      lang: "eng+deu",
      onProgress: (value) => progress.push(value),
    }).recognise(new Blob(["x"]));
    expect(createWorker).toHaveBeenCalledWith(
      "eng+deu",
      undefined,
      expect.any(Object),
    );
    expect(recognize).toHaveBeenCalledWith(
      expect.anything(),
      {},
      expect.objectContaining({ blocks: true }),
    );
    expect(page.words.map((w) => w.text)).toEqual(["BEDROOM"]);
    expect(terminate).toHaveBeenCalled();
    expect(progress[progress.length - 1]).toBe(1);
    vi.doUnmock("tesseract.js");
  });

  it("walks the nested word tree", () => {
    const into: OcrWord[] = [];
    collectWords(
      {
        words: [
          {
            text: "3600",
            confidence: 80,
            bbox: { x0: 1, y0: 2, x1: 41, y1: 20 },
          },
        ],
      },
      into,
    );
    expect(into[0]).toMatchObject({
      text: "3600",
      bbox: { x: 1, y: 2, w: 40, h: 18 },
    });
  });

  it("picks the drawing language each market letters its plans in", () => {
    expect(drawingLanguageForMarket("DE")).toBe("eng+deu");
    expect(drawingLanguageForMarket("mx")).toBe("eng+spa");
    expect(drawingLanguageForMarket("JP")).toBe("eng+jpn");
    expect(drawingLanguageForMarket("CN")).toBe("eng+chi_sim");
    expect(drawingLanguageForMarket("SA")).toBe("eng+ara");
    expect(drawingLanguageForMarket("NG")).toBe("eng");
    expect(drawingLanguageForMarket(undefined)).toBe("eng");
  });
});

/**
 * Found by reading real rendered drawings through Tesseract: a German plan whose
 * first size came back at 20% confidence and vanished without a word, an area
 * whose ² came back as "?", and an imperial size whose foot mark came back as °.
 */
describe("what real Tesseract output does to a drawing", () => {
  it("reports a size read too faintly instead of losing it silently", () => {
    const result = interpretPage(
      pageOf([
        word("SCHLAFZIMMER", 100, 100),
        word("3,60", 100, 130, 20),
        word("x", 150, 130, 20),
        word("4,20", 170, 130, 20),
      ]),
      "metric",
    );
    expect(result.rooms).toHaveLength(0);
    expect(result.faintDimensions).toEqual(["3.60 x 4.20"]);
    expect(result.unresolvedLabels).toContain("SCHLAFZIMMER");
  });

  it("reads m? after a figure as square metres", () => {
    expect(findArea("22,5 m?")?.squareMetres).toBeCloseTo(22.5, 2);
    expect(findArea("Is it 22?")).toBeNull();
  });

  it("reads a degree sign as a foot mark on an imperial drawing only", () => {
    expect(parseLength("12°", "imperial")?.metres).toBeCloseTo(12 * 0.3048, 3);
    expect(parseLength("12°", "metric")).toBeNull();
  });
});
