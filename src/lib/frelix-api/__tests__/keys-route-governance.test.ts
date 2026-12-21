import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The /v1/keys routes in frelix-api are the only way a subscriber can
// change a key: the phase 8 governance migration removed every subscriber
// INSERT and UPDATE policy on frelux_api_keys. These checks pin the route's
// writes to the service role with ownership enforced in the query, and keep
// rotation from reviving a revoked or admin-disabled key.

const source = readFileSync(
  resolve(__dirname, "../../../../supabase/functions/frelix-api/index.ts"),
  "utf8",
);
const start = source.indexOf("async function handleKeys(");
const end = source.indexOf("\n}\n", start);
const handleKeys = source.slice(start, end);

describe("frelix-api /v1/keys route", () => {
  it("never writes frelux_api_keys through the caller's RLS client", () => {
    expect(start).toBeGreaterThan(-1);
    expect(handleKeys).not.toMatch(
      /userClient\s*\.from\("frelux_api_keys"\)\s*\.(insert|update|delete)/,
    );
  });

  it("sets the owner from the verified session on insert", () => {
    expect(handleKeys).toMatch(/created_by:\s*userId/);
    expect(handleKeys).toMatch(
      /await svc\s*\.from\("frelux_api_keys"\)\s*\.insert\(insert\)/,
    );
  });

  it("scopes every update to the caller's own key", () => {
    const updates = handleKeys
      .split(/await svc\s*\.from\("frelux_api_keys"\)\s*\.update\(/)
      .slice(1);
    expect(updates.length).toBe(3); // rotate, rename, revoke
    for (const u of updates) {
      expect(u.slice(0, 400)).toMatch(/\.eq\("created_by", userId\)/);
    }
  });

  it("refuses to rotate a revoked or disabled key", () => {
    const rotate = handleKeys.slice(
      handleKeys.indexOf('keyMatch[2] === "/rotate"'),
    );
    expect(rotate).toMatch(
      /current\.status === "revoked" \|\| current\.status === "disabled"/,
    );
    expect(rotate).toMatch(/\.in\("status", \["active", "expired"\]\)/);
  });
});
