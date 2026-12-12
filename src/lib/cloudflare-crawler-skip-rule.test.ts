import { describe, expect, it } from "vitest";
import {
  RULE_REF,
  buildExpression,
  buildSkipRule,
  planChange,
} from "../../scripts/cloudflare/crawler-files-skip-rule.mjs";

describe("Cloudflare skip rule for crawler files", () => {
  it("matches exactly ads.txt, app-ads.txt and robots.txt on GET/HEAD", () => {
    expect(buildExpression()).toBe(
      '(http.request.uri.path in {"/ads.txt" "/app-ads.txt" "/robots.txt"} and http.request.method in {"GET" "HEAD"})',
    );
  });

  it("skips the remaining custom rules, managed rules, rate limiting and legacy products", () => {
    const rule = buildSkipRule();
    expect(rule.action).toBe("skip");
    expect(rule.action_parameters.ruleset).toBe("current");
    expect(rule.action_parameters.phases).toEqual([
      "http_ratelimit",
      "http_request_firewall_managed",
    ]);
    expect(rule.action_parameters.products).toEqual(
      expect.arrayContaining(["securityLevel", "bic", "uaBlock", "waf"]),
    );
  });

  it("creates the custom-rules entrypoint when the zone has none", () => {
    expect(planChange(null)).toEqual({
      kind: "create-entrypoint",
      body: { rules: [buildSkipRule()] },
    });
  });

  it("adds the rule first when other custom rules exist", () => {
    const plan = planChange({
      id: "rs1",
      rules: [{ id: "r1", ref: "other", expression: "true", action: "block" }],
    });
    expect(plan).toMatchObject({
      kind: "add-rule",
      body: { position: { index: 1 } },
    });
  });

  it("does nothing when the rule is already first and unchanged", () => {
    const rule = { ...buildSkipRule(), id: "r1" };
    expect(planChange({ id: "rs1", rules: [rule] })).toEqual({ kind: "none" });
  });

  it("moves the rule to the front when another rule runs before it", () => {
    const plan = planChange({
      id: "rs1",
      rules: [
        {
          id: "r0",
          ref: "other",
          expression: "true",
          action: "managed_challenge",
        },
        { ...buildSkipRule(), id: "r1" },
      ],
    });
    expect(plan).toMatchObject({
      kind: "update-rule",
      ruleId: "r1",
      body: { ref: RULE_REF, position: { index: 1 } },
    });
  });

  it("updates a rule whose expression has drifted", () => {
    const plan = planChange({
      id: "rs1",
      rules: [{ ...buildSkipRule(), id: "r1", expression: "(false)" }],
    });
    expect(plan.kind).toBe("update-rule");
  });
});
