import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

/**
 * Loading Cloudflare's script. Sign-in and sign-up cannot submit without a
 * token, so a load that fails once must be retryable in the same page:
 * a cached rejection or a dead script tag left sign-in blocked until reload.
 */
async function fresh() {
  vi.resetModules();
  return import("./turnstile");
}

const tags = () =>
  document.querySelectorAll<HTMLScriptElement>("script[data-frelux-turnstile]");
const api = { render: vi.fn(() => "w"), reset: vi.fn(), remove: vi.fn() };

beforeEach(() => {
  document.head.innerHTML = "";
  // jsdom refuses to fetch scripts and fires "error" at once; insert the tag
  // without its src so each case drives load and error itself.
  const insert = Node.prototype.appendChild;
  vi.spyOn(document.head, "appendChild").mockImplementation(<T extends Node>(node: T): T => {
    if (node instanceof HTMLScriptElement) {
      node.dataset.testSrc = node.getAttribute("src") ?? "";
      node.removeAttribute("src");
    }
    return insert.call(document.head, node) as T;
  });
  delete (window as { turnstile?: unknown }).turnstile;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("loadTurnstile", () => {
  it("adds one explicit-render script tag however many forms ask at once", async () => {
    const { loadTurnstile, TURNSTILE_SCRIPT_URL } = await fresh();
    const a = loadTurnstile();
    const b = loadTurnstile();
    expect(a).toBe(b);
    expect(tags()).toHaveLength(1);
    expect(tags()[0].dataset.testSrc).toBe(TURNSTILE_SCRIPT_URL);
    window.turnstile = api;
    tags()[0].dispatchEvent(new Event("load"));
    await expect(a).resolves.toBe(api);
  });

  it("retries with a fresh tag after the script is blocked", async () => {
    const { loadTurnstile } = await fresh();
    const first = loadTurnstile();
    const dead = tags()[0];
    dead.dispatchEvent(new Event("error"));
    await expect(first).rejects.toThrow(/blocked/);
    // The dead tag is gone, so a retry cannot wait on it forever.
    expect(tags()).toHaveLength(0);

    const second = loadTurnstile();
    expect(tags()).toHaveLength(1);
    expect(tags()[0]).not.toBe(dead);
    window.turnstile = api;
    tags()[0].dispatchEvent(new Event("load"));
    await expect(second).resolves.toBe(api);
  });

  it("does not cache a script that loaded without starting Turnstile", async () => {
    const { loadTurnstile } = await fresh();
    const first = loadTurnstile();
    tags()[0].dispatchEvent(new Event("load"));
    await expect(first).rejects.toThrow(/did not initialise/);

    const second = loadTurnstile();
    expect(second).not.toBe(first);
    window.turnstile = api;
    tags()[0].dispatchEvent(new Event("load"));
    await expect(second).resolves.toBe(api);
  });

  it("gives up after the load deadline instead of hanging silently", async () => {
    vi.useFakeTimers();
    const { loadTurnstile, TURNSTILE_LOAD_TIMEOUT_MS } = await fresh();
    const pending = loadTurnstile();
    const outcome = pending.catch((e: Error) => e.message);
    vi.advanceTimersByTime(TURNSTILE_LOAD_TIMEOUT_MS - 1);
    expect(tags()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    await expect(outcome).resolves.toMatch(/timed out/);
    expect(tags()).toHaveLength(0);
  });

  it("ignores a late load after the deadline has already failed it", async () => {
    vi.useFakeTimers();
    const { loadTurnstile, TURNSTILE_LOAD_TIMEOUT_MS } = await fresh();
    const pending = loadTurnstile();
    const tag = tags()[0];
    const outcome = pending.catch(() => "failed");
    vi.advanceTimersByTime(TURNSTILE_LOAD_TIMEOUT_MS);
    window.turnstile = api;
    tag.dispatchEvent(new Event("load"));
    await expect(outcome).resolves.toBe("failed");
    // Turnstile is now on the page, so the next attempt uses it directly.
    await expect(loadTurnstile()).resolves.toBe(api);
  });

  it("joins a tag another bundle already started", async () => {
    const { loadTurnstile } = await fresh();
    const tag = document.createElement("script");
    tag.dataset.freluxTurnstile = "true";
    document.head.appendChild(tag);
    const pending = loadTurnstile();
    expect(tags()).toHaveLength(1);
    window.turnstile = api;
    tag.dispatchEvent(new Event("load"));
    await expect(pending).resolves.toBe(api);
  });
});
