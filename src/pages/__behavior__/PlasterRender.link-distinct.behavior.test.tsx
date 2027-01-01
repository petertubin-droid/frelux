/**
 * Audit item 20: the "BIM takeoff page" link inside the Plaster/Render notes
 * stood out from the sentence by colour alone. It is underlined now, so it can
 * be told apart without seeing colour, and it still goes to the BIM page.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("Plaster/Render BIM link", () => {
  it("is underlined in its sentence, not only coloured", () => {
    const source = readFileSync(
      join(process.cwd(), "src/pages/PlasterRenderCalculator.tsx"),
      "utf8",
    );
    const link = source.match(
      /<Link\s+to="\/bim-ifc-import"\s+className="([^"]+)"\s*>\s*BIM takeoff page/,
    );
    expect(link).not.toBeNull();
    const classes = link![1].split(/\s+/);
    expect(classes).toContain("underline");
  });
});
