import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../..");
const config = readFileSync(resolve(root, "supabase/config.toml"), "utf8");
const fn = readFileSync(resolve(root, "supabase/functions/broadcast-campaign/index.ts"), "utf8");
const cron = readFileSync(
  resolve(root, "supabase/migrations/20261121160000_newsletter_broadcast_campaigns.sql"),
  "utf8",
);

const section = (name: string) =>
  config.match(new RegExp(`\\[functions\\.${name}\\]([\\s\\S]*?)(?=\\n\\[|$)`))?.[1] ?? "";

describe("scheduled newsletter campaigns reach the sender", () => {
  it("the scheduler calls the sender with a scheduler token and no sign-in", () => {
    expect(cron).toContain("functions/v1/broadcast-campaign");
    expect(cron).toContain("x-scheduler-token");
    expect(cron).not.toMatch(/'Authorization'/);
  });

  it("so the platform gateway must not demand a sign-in token for the sender", () => {
    expect(section("broadcast-campaign")).toMatch(/verify_jwt\s*=\s*false/);
  });

  it("and the sender still refuses anyone without a valid scheduler token or admin sign-in", () => {
    expect(fn).toContain('.from("newsletter_scheduler_tokens")');
    expect(fn).toContain("getVerifiedUserId(req)");
    expect(fn).toMatch(/profile\?\.role === "admin"/);
    expect(fn).toMatch(/if \(!isAuthorized\)[\s\S]*?status: 403/);
  });
});
