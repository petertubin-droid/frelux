import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import CommunityProof from "@/components/home/CommunityProof";
import { calibratedCalculatorLabel } from "@/config/tool-count";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

const rpc = vi.fn();
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn(async () => ({ rpc })),
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (k: string) => k }),
}));

beforeEach(() => {
  sessionStorage.clear();
  rpc.mockReset();
});

async function renderBand() {
  const result = render(<CommunityProof />);
  return result;
}

describe("CommunityProof", () => {
  it("displays verifiable engineering authority metrics when accounts are below 100", async () => {
    rpc.mockResolvedValue({ data: 12, error: null });
    const { container } = await renderBand();
    await Promise.resolve();
    expect(container.textContent).toContain(calibratedCalculatorLabel());
    expect(container.textContent).toContain("630+ Live Material Prices");
    expect(container.textContent).toContain("Eurocode, ACI, BS & IS Norms");
    expect(container.textContent).toContain("Tamper-Evident Verification");
  });

  it("shows the real count once the community reaches 100 verified users", async () => {
    rpc.mockResolvedValue({ data: 128, error: null });
    const { container } = await renderBand();
    expect(await screen.findByText("128")).toBeTruthy();
    expect(container.textContent).toContain("Trusted by");
    expect(rpc).toHaveBeenCalledWith("frelux_community_size");
  });

  it("falls back to engineering authority metrics when the count cannot be verified or errors", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    const { container } = await renderBand();
    await Promise.resolve();
    expect(container.textContent).toContain(calibratedCalculatorLabel());
  });

  it("reads the calculator count from the tool registry, never a typed number", () => {
    const n = CONSTRUCTION_TOOLS.length;
    const label = calibratedCalculatorLabel();
    const claimed = Number(label.match(/^(\d+)\+/)?.[1]);
    expect(claimed).toBeLessThanOrEqual(n);
    expect(n - claimed).toBeLessThan(10);
    expect(calibratedCalculatorLabel(104)).toBe("100+ Calibrated Calculators");
    expect(calibratedCalculatorLabel(77)).toBe("70+ Calibrated Calculators");
  });
});
