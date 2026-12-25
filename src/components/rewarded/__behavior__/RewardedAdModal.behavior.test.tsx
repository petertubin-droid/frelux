/**
 * Behaviour: the rewarded-ad modal on the AI Building Photo Estimation page.
 * Real modal; the rewarded-access hook state is passed in as plain data so
 * each case shows exactly what the visitor sees for that state.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { RewardedAdModal } from "@/components/rewarded/RewardedAdModal";
import type { RewardedAccess } from "@/lib/rewarded-access";

function access(over: Partial<RewardedAccess> = {}): RewardedAccess {
  return {
    toolKey: "image_estimator",
    config: null,
    featureConfig: null,
    primaryProvider: null,
    fallbackProvider: null,
    allActiveProviders: [],
    isUnlocked: false,
    expiresAt: null,
    loading: false,
    error: null,
    showAdModal: true,
    adLoading: false,
    adProviderUsed: null,
    offerwallUrl: null,
    offerwallProviderName: null,
    clientHash: "c",
    dailyUnlockCount: 0,
    isCooldownActive: false,
    requestUnlock: vi.fn(),
    cancelUnlock: vi.fn(),
    watchAd: vi.fn(async () => {}),
    closeOfferwall: vi.fn(),
    refresh: vi.fn(async () => {}),
    ...over,
  } as RewardedAccess;
}

const FEATURE = "AI Building Photo Estimation";
const show = (a: RewardedAccess) =>
  render(<RewardedAdModal access={a} featureName={FEATURE} features={["One AI estimation"]} />);

afterEach(() => vi.useRealTimers());

describe("Rewarded ad modal", () => {
  it("is announced as a dialog named after the feature, and every close button has a name", () => {
    show(access());
    const dialog = screen.getByRole("dialog", { name: FEATURE });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByRole("button", { name: /close/i })).toBeTruthy();
  });

  it("Escape closes it, as the backdrop and X do", () => {
    const a = access();
    show(a);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(a.cancelUnlock).toHaveBeenCalledTimes(1);
  });

  it("the backdrop is not a stray unnamed button in the tab order", () => {
    show(access());
    const unnamed = screen
      .queryAllByRole("button")
      .filter((b) => !(b.textContent ?? "").trim() && !b.getAttribute("aria-label"));
    expect(unnamed).toHaveLength(0);
  });

  it("when the ad cannot be shown, the reason appears inside the modal, not hidden behind it", () => {
    show(
      access({
        error:
          "Rewarded ads are temporarily unavailable while secure server verification is being configured. No ad was shown and no reward was granted.",
      }),
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toMatch(/No ad was shown and no reward was granted/);
  });

  it("after the minimum watch time it waits for the network's confirmation instead of claiming the ad is complete", () => {
    vi.useFakeTimers();
    show(access({ adLoading: true }));
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText(/Ad complete/i)).toBeNull();
    expect(screen.queryByText(/access is being granted/i)).toBeNull();
    expect(screen.getByText(/Waiting for the ad network to confirm the view/)).toBeTruthy();
  });

  it("once unlocked, Continue names this feature, not the Advanced Calculator", () => {
    show(access({ isUnlocked: true, expiresAt: new Date(Date.now() + 3600e3).toISOString() }));
    expect(screen.queryByText(/Advanced Calculator/)).toBeNull();
    expect(screen.getByRole("button", { name: new RegExp(`Continue to ${FEATURE}`) })).toBeTruthy();
  });

  it("an offerwall with no address yet offers no dead '#' link", () => {
    const { container } = show(access({ adLoading: true, offerwallProviderName: "Offerwall" }));
    expect(container.querySelector('a[href="#"]')).toBeNull();
  });
});
