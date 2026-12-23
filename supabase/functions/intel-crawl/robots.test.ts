import { describe, expect, it } from "vitest";
import {
  CRAWLER_USER_AGENT,
  isAllowedByRobots,
  parseRobots,
  politenessDelaySeconds,
} from "./robots.ts";

describe("intel-crawl robots.txt parser and matcher", () => {
  it("allows everything when robots.txt is null or empty", () => {
    expect(isAllowedByRobots(null, "/anything")).toBe(true);
    expect(politenessDelaySeconds(null)).toBe(1);
    const empty = parseRobots("   # only comments\n\nmalformed line without colon");
    expect(empty.agents).toEqual({});
    expect(isAllowedByRobots(empty, "/prices")).toBe(true);
  });

  it("applies RFC 9309 precedence: specific user-agent overrides wildcard group", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow: /

      User-agent: FRELUX-Crawler
      Disallow:
    `);
    // Regression: previously fell through to '*' even when a specific group matched.
    expect(isAllowedByRobots(rules, "/prices")).toBe(true);
    expect(isAllowedByRobots(rules, "/prices", "OtherBot")).toBe(false);
  });

  it("does not fall through to wildcard group for unmatched paths under specific agent", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow: /secret

      User-agent: FRELUX-Crawler
      Disallow: /admin
      Allow: /admin/public
    `);
    expect(isAllowedByRobots(rules, "/admin/settings")).toBe(false);
    expect(isAllowedByRobots(rules, "/admin/public")).toBe(true);
    expect(isAllowedByRobots(rules, "/secret")).toBe(true);
  });

  it("supports longest-match precedence between Allow and Disallow", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow: /market
      Allow: /market/public/index
    `);
    expect(isAllowedByRobots(rules, "/market/private")).toBe(false);
    expect(isAllowedByRobots(rules, "/market/public/index")).toBe(true);
  });

  it("handles wildcard *, end anchor $, and literal __W__ without sentinel collision", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow: /*.json$
      Disallow: /literal/__W__/secret
    `);
    expect(isAllowedByRobots(rules, "/api/data.json")).toBe(false);
    expect(isAllowedByRobots(rules, "/api/data.json?v=1")).toBe(true);
    expect(isAllowedByRobots(rules, "/a.json.json")).toBe(false);
    // Regression: literal __W__ used to collide with wildcard sentinel.
    expect(isAllowedByRobots(rules, "/literal/__W__/secret")).toBe(false);
    expect(isAllowedByRobots(rules, "/literal/anything/secret")).toBe(true);
  });

  it("handles CRLF, comments, case-insensitive directives, and clamps crawl-delay", () => {
    const raw = [
      "USER-AGENT: FRELUX-Crawler # inline comment",
      "DISALLOW: /private/",
      "CRAWL-DELAY: 99",
    ].join("\r\n");
    const rules = parseRobots(raw);
    expect(isAllowedByRobots(rules, "/private/doc")).toBe(false);
    expect(politenessDelaySeconds(rules)).toBe(30);

    const low = parseRobots("User-agent: *\nCrawl-delay: 0.2");
    expect(politenessDelaySeconds(low)).toBe(1);

    const bad = parseRobots("User-agent: *\nCrawl-delay: not-a-number");
    expect(politenessDelaySeconds(bad)).toBe(1);
    expect(CRAWLER_USER_AGENT).toContain("FRELUX-Crawler");
  });
});
