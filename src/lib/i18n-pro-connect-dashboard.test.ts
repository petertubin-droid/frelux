import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the Pro Connect dashboard sends through t(), and the status
// and section labels it translates, must exist in every language file with
// the same {placeholders}, so a professional never sees English mid-page or
// a raw "{count}".
const page = [
  "../pages/pro-connect/ProConnectDashboard.tsx",
  // The profile-photo card and registration picker it shares.
  "../components/pro-connect/ProfilePhoto.tsx",
]
  .map((f) => readFileSync(join(__dirname, f), "utf8"))
  .join("\n");
const literal = (s: string) => JSON.parse(`"${s}"`) as string;
const direct = [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) =>
  literal(m[1]),
);
const labelMaps = [
  "SECTION_LABELS",
  "PROFILE_STATUS_LABELS",
  "AVAILABILITY_LABELS",
  "BID_STATUS_LABELS",
  "ORDER_STATUS_LABELS",
].flatMap((name) => {
  const body = page.match(new RegExp(`${name}[^{]*=\\s*\\{([\\s\\S]*?)\\};`));
  return [...(body?.[1] ?? "").matchAll(/:\s*"([^"]+)"/g)].map((m) => m[1]);
});
const keys = [...new Set([...direct, ...labelMaps])];
const dir = join(__dirname, "i18n/locales");
const placeholders = (s: string) =>
  [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("Pro Connect dashboard translations", () => {
  it("finds the page's strings and label maps", () => {
    expect(keys.length).toBeGreaterThan(120);
    expect(labelMaps).toContain("More information needed");
    expect(keys).toContain("{count} portfolio items");
    expect(keys).toContain("Upload photo");
    expect(keys).toContain("Profile Photo *");
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<
        string,
        string
      >;
      expect(keys.filter((k) => !dict[k])).toEqual([]);
      for (const k of keys)
        expect(placeholders(dict[k])).toEqual(placeholders(k));
    });
  }
});
