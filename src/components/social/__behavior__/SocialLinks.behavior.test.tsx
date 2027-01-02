/**
 * Behaviour: a visitor (sighted or with a screen reader) finds FRELUX's X and
 * YouTube icons in the footer, each going to the right account in a new tab,
 * and never meets an icon for a platform FRELUX has no account on.
 */
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SocialLinks } from "../SocialLinks";
import Footer from "@/components/layout/Footer";

describe("social icons", () => {
  it("links the X icon to @freluxtools and the YouTube icon to the channel", () => {
    render(<SocialLinks />);
    const list = screen.getByRole("list", { name: "FRELUX on social media" });
    const x = within(list).getByRole("link", {
      name: /FRELUX on X \(@freluxtools\)/,
    });
    expect(x.getAttribute("href")).toBe("https://x.com/freluxtools");
    const yt = within(list).getByRole("link", { name: /FRELUX on YouTube/ });
    expect(yt.getAttribute("href")).toBe(
      "https://www.youtube.com/@freluxtools",
    );
    for (const link of [x, yt]) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
      expect(link.getAttribute("rel")).toContain("me");
      expect(link.getAttribute("aria-label")).toMatch(/opens in a new tab/);
      // The mark is decoration; the link's name does the talking.
      expect(link.querySelector("svg")!.getAttribute("aria-hidden")).toBe(
        "true",
      );
    }
  });

  it("shows no icon for a platform without an account", () => {
    render(<SocialLinks />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    for (const name of [/Facebook/, /LinkedIn/, /TikTok/]) {
      expect(screen.queryByRole("link", { name })).toBeNull();
    }
  });

  it("adds a newly configured platform without other changes", () => {
    render(
      <SocialLinks
        profiles={[
          {
            platform: "linkedin",
            label: "LinkedIn",
            handle: null,
            url: "https://www.linkedin.com/company/example",
          },
        ]}
      />,
    );
    expect(
      screen
        .getByRole("link", { name: /FRELUX on LinkedIn, opens in a new tab/ })
        .getAttribute("href"),
    ).toBe("https://www.linkedin.com/company/example");
  });

  it("renders nothing when no account is configured", () => {
    const { container } = render(<SocialLinks profiles={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("puts the X and YouTube links in the site footer", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer)
        .getByRole("link", { name: /FRELUX on X/ })
        .getAttribute("href"),
    ).toBe("https://x.com/freluxtools");
    expect(
      within(footer)
        .getByRole("link", { name: /FRELUX on YouTube/ })
        .getAttribute("href"),
    ).toBe("https://www.youtube.com/@freluxtools");
    expect(
      within(footer)
        .getByRole("link", { name: /FRELUX on Instagram \(@freluxtools\)/ })
        .getAttribute("href"),
    ).toBe("https://www.instagram.com/freluxtools/");
  });
});
