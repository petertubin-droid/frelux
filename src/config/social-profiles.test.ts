/**
 * The social accounts list is the single source for icons, the Organization
 * sameAs and the X card tag. These checks keep the static template
 * (index.html, read by crawlers before any script runs) in step with it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONFIGURED_SOCIAL_PROFILES,
  SOCIAL_ACCOUNTS,
  SOCIAL_SAME_AS,
  X_HANDLE,
} from "./social-profiles";
import { publisherSchema } from "@/lib/editorial";

const html = readFileSync("index.html", "utf8");

function siteOrganization() {
  const blocks = [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ].map((m) => JSON.parse(m[1]));
  const nodes = blocks.flatMap((b) => (b["@graph"] ? b["@graph"] : [b]));
  return nodes.find(
    (n) => n["@id"] === "https://freluxtools.com/#organization",
  );
}

describe("FRELUX social accounts", () => {
  it("has the X, YouTube and Instagram accounts configured", () => {
    expect(X_HANDLE).toBe("@freluxtools");
    const byPlatform = Object.fromEntries(
      CONFIGURED_SOCIAL_PROFILES.map((p) => [p.platform, p.url]),
    );
    expect(byPlatform.x).toBe("https://x.com/freluxtools");
    expect(byPlatform.youtube).toBe("https://www.youtube.com/@freluxtools");
    expect(byPlatform.instagram).toBe("https://www.instagram.com/freluxtools/");
  });

  it("leaves unconfigured platforms out entirely", () => {
    const unset = SOCIAL_ACCOUNTS.filter((p) => !p.url).map((p) => p.platform);
    for (const platform of unset) {
      expect(
        CONFIGURED_SOCIAL_PROFILES.some((p) => p.platform === platform),
      ).toBe(false);
    }
    expect(SOCIAL_SAME_AS.every((u) => u.startsWith("https://"))).toBe(true);
  });

  it("writes exactly the configured accounts into the site Organization sameAs", () => {
    const org = siteOrganization();
    expect(org).toBeDefined();
    expect(org["@type"]).toBe("Organization");
    expect(org.sameAs).toEqual([...SOCIAL_SAME_AS]);
  });

  it("uses the same sameAs in the editorial publisher node", () => {
    expect((publisherSchema() as { sameAs: string[] }).sameAs).toEqual([
      ...SOCIAL_SAME_AS,
    ]);
  });

  it("names the X account in the static card tags", () => {
    expect(html).toContain(
      '<meta name="twitter:site" content="@freluxtools" />',
    );
    expect(html).toContain(
      '<meta name="twitter:creator" content="@freluxtools" />',
    );
  });
});
