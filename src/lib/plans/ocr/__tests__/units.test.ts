/**
 * Reading a length off a drawing. Every case here is a string that appears on a
 * real plan, including the ones OCR mangles.
 */
import { describe, expect, it } from "vitest";
import { formatLengthFor, parseLength } from "../units";

describe("parseLength", () => {
  it("reads a metric drawing's millimetres", () => {
    expect(parseLength("3600")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3600")?.unit).toBe("mm");
    expect(parseLength("3600")?.inferred).toBe(true);
    expect(parseLength("3600 mm")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("450mm")?.metres).toBeCloseTo(0.45, 3);
  });

  it("reads metres with and without a space", () => {
    expect(parseLength("3.6m")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3.6 m")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3.6")?.unit).toBe("m");
  });

  it("reads centimetres", () => {
    expect(parseLength("360 cm")?.metres).toBeCloseTo(3.6, 3);
  });

  it("reads feet and inches in every way a drawing writes them", () => {
    for (const raw of ["12'6\"", "12' 6\"", "12'-6\"", "12 ft 6 in", "12’6”"]) {
      expect(parseLength(raw, "imperial")?.metres, raw).toBeCloseTo(3.81, 2);
    }
    expect(parseLength("12'", "imperial")?.metres).toBeCloseTo(3.658, 2);
    expect(parseLength("12ft", "imperial")?.metres).toBeCloseTo(3.658, 2);
  });

  it("reads a bare inch figure", () => {
    expect(parseLength("36\"", "imperial")?.metres).toBeCloseTo(0.914, 2);
    expect(parseLength("36in", "imperial")?.metres).toBeCloseTo(0.914, 2);
  });

  it("takes a bare number as feet in an imperial market and millimetres in a metric one", () => {
    expect(parseLength("12", "imperial")?.metres).toBeCloseTo(3.658, 2);
    // A bare small integer on a metric plan names no unit, so it is refused
    // rather than turned into a 12 m bedroom.
    expect(parseLength("12", "metric")).toBeNull();
    // 3.6 m is a room; the metric rule keeps it a room rather than 3.6 mm.
    expect(parseLength("3.6", "metric")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3.6", "imperial")?.metres).toBeCloseTo(1.097, 2);
  });

  it("repairs the digits OCR confuses next to other digits", () => {
    expect(parseLength("36O0")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("3.6O")?.metres).toBeCloseTo(3.6, 3);
    expect(parseLength("4,200")?.metres).toBeCloseTo(4.2, 3);
  });

  it("refuses what is not a length", () => {
    for (const raw of ["", "bedroom", "A-01", "0", "-3.6", "99999"]) {
      expect(parseLength(raw), raw).toBeNull();
    }
  });

  it("formats back in the visitor's own system", () => {
    expect(formatLengthFor("metric", 3.6)).toBe("3.60 m");
    expect(formatLengthFor("imperial", 3.81)).toBe("12'6\"");
    expect(formatLengthFor("imperial", 3.6576)).toBe("12'0\"");
  });
});
