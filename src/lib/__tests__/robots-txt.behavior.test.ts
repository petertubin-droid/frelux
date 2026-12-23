import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isAllowedByRobots,
  parseRobots,
} from "../../../supabase/functions/intel-crawl/robots";

const REPO_ROOT = resolve(__dirname, "../../..");

describe("public/robots.txt and public/legacy-robots.txt behavior", () => {
  const robotsRaw = readFileSync(resolve(REPO_ROOT, "public/robots.txt"), "utf8");
  const legacyRaw = readFileSync(
    resolve(REPO_ROOT, "public/legacy-robots.txt"),
    "utf8",
  );
  const robots = parseRobots(robotsRaw);
  const legacy = parseRobots(legacyRaw);

  it("declares the canonical sitemap URL", () => {
    expect(robotsRaw).toMatch(/^Sitemap:\s*https:\/\/freluxtools\.com\/sitemap\.xml$/m);
  });

  it("allows key public, tool, marketplace, knowledge, and ads.txt paths for default crawlers", () => {
    const allowed = [
      "/",
      "/ads.txt",
      "/app-ads.txt",
      "/sitemap.xml",
      "/paint-calculator/",
      "/learn/",
      "/faq/",
      "/colors/",
      "/marketplace/",
      "/pro/",
      "/about",
      "/privacy-policy",
    ];
    for (const path of allowed) {
      expect(isAllowedByRobots(robots, path, "Googlebot"), path).toBe(true);
    }
  });

  it("disallows private, auth, admin, and internal routes for default crawlers", () => {
    const disallowed = [
      "/admin",
      "/admin/users",
      "/dashboard",
      "/login",
      "/profile",
      "/my-projects",
      "/messages",
      "/contractor/jobs",
      "/analytics",
      "/pro-connect/dashboard",
      "/marketplace/orders/123",
    ];
    for (const path of disallowed) {
      expect(isAllowedByRobots(robots, path, "Googlebot"), path).toBe(false);
    }
  });

  it("explicitly permits AdSense and AdMob crawlers on ads.txt and app-ads.txt", () => {
    for (const bot of [
      "Google-adstxt",
      "Mediapartners-Google",
      "AdsBot-Google",
      "AdsBot-Google-Mobile",
    ]) {
      expect(robots.agents[bot.toLowerCase()], bot).toBeDefined();
      expect(isAllowedByRobots(robots, "/ads.txt", bot), bot).toBe(true);
      expect(isAllowedByRobots(robots, "/app-ads.txt", bot), bot).toBe(true);
    }
  });

  it("explicitly permits major AI crawlers and answer engines", () => {
    for (const bot of [
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "PerplexityBot",
      "Google-Extended",
    ]) {
      expect(robots.agents[bot.toLowerCase()], bot).toBeDefined();
      expect(isAllowedByRobots(robots, "/faq/", bot), bot).toBe(true);
    }
  });

  it("keeps legacy-robots.txt fully open with zero Disallow rules for change-of-address 301 checks", () => {
    expect(legacyRaw).not.toMatch(/^Disallow:/mi);
    for (const bot of ["Googlebot", "Google-adstxt", "Mediapartners-Google"]) {
      expect(isAllowedByRobots(legacy, "/", bot), bot).toBe(true);
      expect(isAllowedByRobots(legacy, "/ads.txt", bot), bot).toBe(true);
      expect(isAllowedByRobots(legacy, "/app-ads.txt", bot), bot).toBe(true);
    }
  });
});
