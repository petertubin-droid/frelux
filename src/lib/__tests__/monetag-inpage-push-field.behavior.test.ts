/**
 * Behaviour: Network Hub exposes the Monetag In-Page Push zone. The value an
 * admin sees and saves there is the zone the site serves (getMonetagPushZone),
 * including rows that only carry an older push key.
 */
import { describe, it, expect } from "vitest";
import { emptyHubState, hubProblems, hubStateFromDb } from "@/pages/admin/NetworkHub";
import { getMonetagPushZone } from "@/lib/monetag-rewarded";
import { getMonetagAutoZoneScripts } from "@/lib/ad-network-formats";
import type { DbAdProvider } from "@/types/database";

function monetag(credentials: Record<string, unknown>, settings: Record<string, unknown> = {}) {
  return {
    id: "m",
    slug: "monetag",
    is_active: true,
    credentials,
    settings,
  } as unknown as DbAdProvider;
}

function problemsFor(zone: string): string[] {
  const s = emptyHubState();
  s.monetag.inPagePushZoneId = zone;
  return hubProblems(s, []).filter((p) => p.startsWith("Monetag:"));
}

describe("Network Hub: Monetag In-Page Push Zone ID", () => {
  it("loads the saved inpage_push_zone_id into the field", () => {
    const state = hubStateFromDb([monetag({ zone_id: "1234567", inpage_push_zone_id: "275357" })], []);
    expect(state.monetag.inPagePushZoneId).toBe("275357");
  });

  it.each([
    [{ push_zone_id: "275357" }, {}],
    [{}, { push_zone_id: "275357" }],
    [{}, { push_zone: 275357 }],
  ])("shows a legacy push key the site still serves (%j, %j)", (creds, settings) => {
    const row = monetag({ zone_id: "1234567", ...creds }, settings);
    expect(getMonetagPushZone(row)).toBe("275357");
    expect(hubStateFromDb([row], []).monetag.inPagePushZoneId).toBe("275357");
  });

  it("prefers inpage_push_zone_id over a legacy key, as the site does", () => {
    const row = monetag({ inpage_push_zone_id: "11111", push_zone_id: "22222" });
    expect(getMonetagPushZone(row)).toBe("11111");
    expect(hubStateFromDb([row], []).monetag.inPagePushZoneId).toBe("11111");
  });

  it("is blank when no push zone is saved", () => {
    expect(hubStateFromDb([monetag({ zone_id: "1234567" })], []).monetag.inPagePushZoneId).toBe("");
    expect(problemsFor("")).toEqual([]);
  });

  it.each(["123", "12345678901", "12a45", "abc"])(
    'refuses "%s", which the site would not serve',
    (zone) => {
      expect(getMonetagPushZone(monetag({ inpage_push_zone_id: zone }))).toBeNull();
      expect(problemsFor(zone).join("\n")).toMatch(
        /Monetag: In-Page Push Zone ID ".*" must be a number \(4 to 10 digits\)/,
      );
    },
  );

  it.each(["1234", "275357", "1234567890"])('accepts "%s", which the site serves', (zone) => {
    expect(getMonetagPushZone(monetag({ inpage_push_zone_id: zone }))).toBe(zone);
    expect(getMonetagAutoZoneScripts(monetag({ inpage_push_zone_id: zone })).some((s) => s.zone === zone)).toBe(true);
    expect(problemsFor(zone)).toEqual([]);
  });
});
