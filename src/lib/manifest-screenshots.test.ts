import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));

function webpSize(path: string): string {
  const b = readFileSync(path);
  // VP8 (lossy) frame header: width/height at bytes 26-29, 14 bits each.
  expect(b.toString("ascii", 12, 16)).toBe("VP8 ");
  return `${b.readUInt16LE(26) & 0x3fff}x${b.readUInt16LE(28) & 0x3fff}`;
}

describe("manifest screenshots (richer install prompt, store listing)", () => {
  it("has phone and tablet screenshots", () => {
    const factors = manifest.screenshots.map((s: { form_factor: string }) => s.form_factor);
    expect(factors).toContain("narrow");
    expect(factors).toContain("wide");
  });

  it("declares the real size of each file and labels it", () => {
    for (const shot of manifest.screenshots) {
      const file = `public${shot.src}`;
      expect(existsSync(file)).toBe(true);
      expect(webpSize(file)).toBe(shot.sizes);
      expect(shot.label.length).toBeGreaterThan(10);
      const [w, h] = shot.sizes.split("x").map(Number);
      expect(Math.max(w, h) / Math.min(w, h)).toBeLessThanOrEqual(2.3);
      expect(shot.form_factor === "wide" ? w > h : h > w).toBe(true);
    }
  });
});
