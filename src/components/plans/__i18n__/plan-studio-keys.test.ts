/**
 * Every phrase Plan Studio sends through `t("…")` is in all 12 language files,
 * with the same {placeholders} as the English. A phrase missing from a file
 * shows the English to that visitor; a placeholder lost in translation shows
 * a raw "{name}" or drops a number. Files join this list as they are
 * translated (2026-12-26).
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "../../../..");
export const TRANSLATED_FILES = [
  "src/lib/plans/board-selection.ts",
  "src/components/plans/studio/BoardSelectionBar.tsx",
  "src/components/plans/studio/RoomListSection.tsx",
  "src/components/plans/studio/SelectedRoomSection.tsx",
  "src/components/plans/StudioDrawingSheet.tsx",
];

const localeDir = join(root, "src/lib/i18n/locales");
const locales = readdirSync(localeDir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => ({
    code: file.replace(/\.json$/, ""),
    dict: JSON.parse(readFileSync(join(localeDir, file), "utf8")) as Record<
      string,
      string
    >,
  }));

/** The string literals passed straight to t(…), across line breaks. */
export function literalKeys(source: string): string[] {
  const keys = new Set<string>();
  const pattern = /\bt\(\s*"((?:[^"\\]|\\.)*)"\s*[,)]/g;
  for (const match of source.matchAll(pattern)) {
    keys.add(JSON.parse(`"${match[1]}"`) as string);
  }
  return [...keys];
}

const placeholders = (text: string) =>
  (text.match(/\{\w+\}/g) ?? []).slice().sort();

describe("Plan Studio phrases in every language", () => {
  it("there are 12 language files", () => {
    expect(locales.map((l) => l.code).sort()).toEqual(
      "ar de es fr hi id ja nl pt ru sw zh".split(" "),
    );
  });

  for (const file of TRANSLATED_FILES) {
    it(`${file}: every phrase is translated with its placeholders`, () => {
      const keys = literalKeys(readFileSync(join(root, file), "utf8"));
      expect(keys.length).toBeGreaterThan(0);
      const problems: string[] = [];
      for (const { code, dict } of locales) {
        for (const key of keys) {
          const value = dict[key];
          if (!value) problems.push(`${code}: missing "${key}"`);
          else if (
            placeholders(value).join() !== placeholders(key).join()
          )
            problems.push(`${code}: placeholders differ in "${key}"`);
        }
      }
      expect(problems).toEqual([]);
    });
  }
});
