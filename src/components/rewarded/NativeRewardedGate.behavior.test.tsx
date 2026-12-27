/**
 * Rewarded videos in the store app: tools behind a watch-a-video gate use
 * AdMob there, open only after the server confirms the reward, and the web
 * keeps its own ad gate.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RewardedFeatureGate } from "@/components/rewarded/RewardedFeatureGate";
import { resetAppModeForTests } from "@/lib/app-mode";

const auth = vi.hoisted(() => ({ value: { isPaid: false, user: { id: "u-1" } } as Record<string, unknown> }));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.value }));

const accessState = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/lib/rewarded-access", () => ({
  useRewardedAccess: () => accessState.value,
  formatExpiry: (d: string) => `Unlocked until ${d}`,
}));
vi.mock("@/components/rewarded/RewardedAdModal", () => ({ RewardedAdModal: () => null }));

const watch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/native/admob-rewarded", () => ({ watchAdMobRewardedAd: watch }));

function access(over: Record<string, unknown> = {}) {
  return {
    toolKey: "paint_calculator",
    clientHash: "hash-1",
    loading: false,
    error: null,
    isUnlocked: false,
    expiresAt: null,
    config: { is_enabled: true },
    primaryProvider: null,
    fallbackProvider: null,
    requestUnlock: vi.fn(),
    refresh: vi.fn(async () => {}),
    ...over,
  };
}

function renderGate() {
  return render(
    <RewardedFeatureGate toolKey="paint_calculator" featureName="Advanced Calculator" features={["PDF export"]}>
      {() => <div>Advanced tool</div>}
    </RewardedFeatureGate>,
  );
}

beforeEach(() => {
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
  resetAppModeForTests();
  auth.value = { isPaid: false, user: { id: "u-1" } };
  accessState.value = access();
  watch.mockReset();
});
afterEach(() => {
  delete window.Capacitor;
  resetAppModeForTests();
});

describe("watch-a-video unlock in the store app", () => {
  it("offers an AdMob video instead of opening the tool for free", () => {
    renderGate();
    expect(screen.queryByText("Advanced tool")).toBeNull();
    expect(screen.getByRole("button", { name: "Watch a video to unlock" })).toBeEnabled();
  });

  it("plays the video for this tool and device, then re-reads access so the tool opens", async () => {
    watch.mockResolvedValue({ ok: true, expiresAt: "2026-12-27T23:59:59Z" });
    renderGate();
    fireEvent.click(screen.getByRole("button", { name: "Watch a video to unlock" }));
    await waitFor(() => expect(accessState.value.refresh).toHaveBeenCalled());
    expect(watch).toHaveBeenCalledWith({ toolKey: "paint_calculator", clientHash: "hash-1", userId: "u-1", platform: "android" });
  });

  it("shows the tool and its expiry once unlocked", () => {
    accessState.value = access({ isUnlocked: true, expiresAt: "2026-12-27T23:59:59Z" });
    renderGate();
    expect(screen.getByText("Advanced tool")).toBeInTheDocument();
    expect(screen.getByText("Unlocked until 2026-12-27T23:59:59Z")).toBeInTheDocument();
  });

  it("explains a failed video and keeps the tool locked", async () => {
    watch.mockResolvedValue({ ok: false, error: "No video is available right now. Please try again in a minute." });
    renderGate();
    fireEvent.click(screen.getByRole("button", { name: "Watch a video to unlock" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No video is available right now");
    expect(accessState.value.refresh).not.toHaveBeenCalled();
    expect(screen.queryByText("Advanced tool")).toBeNull();
  });

  it("offers Check again while the reward confirmation is still on its way", async () => {
    watch.mockResolvedValue({ ok: false, pending: true, error: "Your reward is on its way." });
    renderGate();
    fireEvent.click(screen.getByRole("button", { name: "Watch a video to unlock" }));
    fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
    await waitFor(() => expect(accessState.value.refresh).toHaveBeenCalled());
  });

  it("does not start a second video while one is loading", async () => {
    let finish: (v: unknown) => void = () => {};
    watch.mockReturnValue(new Promise((r) => (finish = r)));
    renderGate();
    const button = screen.getByRole("button", { name: "Watch a video to unlock" });
    fireEvent.click(button);
    expect(await screen.findByRole("button", { name: "Loading video…" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Loading video…" }));
    expect(watch).toHaveBeenCalledTimes(1);
    finish({ ok: true, expiresAt: "x" });
  });

  it("is disabled when the admin turned the feature off", () => {
    accessState.value = access({ config: { is_enabled: false } });
    renderGate();
    expect(screen.getByRole("button", { name: "Watch a video to unlock" })).toBeDisabled();
    expect(screen.getByText("This feature is temporarily disabled.")).toBeInTheDocument();
  });

  it("lets paid subscribers straight in without a video", () => {
    auth.value = { isPaid: true, user: { id: "u-1" } };
    renderGate();
    expect(screen.getByText("Advanced tool")).toBeInTheDocument();
    expect(watch).not.toHaveBeenCalled();
  });

  it("leaves the website's own ad gate in place", () => {
    delete window.Capacitor;
    resetAppModeForTests();
    accessState.value = access({ primaryProvider: { id: "p1" } });
    renderGate();
    expect(screen.queryByRole("button", { name: "Watch a video to unlock" })).toBeNull();
    expect(screen.getByRole("button", { name: /Watch Ad to Unlock/ })).toBeInTheDocument();
  });
});
