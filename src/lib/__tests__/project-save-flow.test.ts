import { describe, it, expect, vi, beforeEach } from "vitest";
import { saveUserProject } from "@/lib/queries";
import { getLocalProjects } from "@/lib/local-projects";
import { supabase } from "@/lib/supabase";
import {
  NOTIFICATION_EVENT,
  notificationFromEvent,
} from "@/lib/notifications/bus";

vi.mock("@/lib/supabase", () => {
  return {
    supabase: {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
      from: vi.fn(),
    },
    isSupabaseConfigured: vi.fn(() => false),
    supabaseWithClientHash: vi.fn(),
  };
});

vi.mock("@/lib/rewards-integration", () => ({
  trackProjectSaveWithRewards: vi.fn(),
}));

describe("Project Save Flow", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("persists guest estimate locally when user is unauthenticated", async () => {
    const res = await saveUserProject(
      "Test Living Room POP",
      "pop_ceiling",
      { totalCost: 150000, area: 45 },
      "Guest POP project",
    );

    expect(res.error).toBeNull();
    const locals = getLocalProjects();
    expect(locals.length).toBe(1);
    expect(locals[0].name).toBe("Test Living Room POP");
    expect(locals[0].type).toBe("pop_calc");
    expect((locals[0].data as any).totalCost).toBe(150000);
  });

  it("normalizes unknown or alias project types gracefully", async () => {
    const res = await saveUserProject(
      "Kitchen Tile Estimate",
      "tile_estimate",
      { tileCost: 80000, sqm: 30 },
    );

    expect(res.error).toBeNull();
    const locals = getLocalProjects();
    expect(locals.length).toBe(1);
    expect(locals[0].name).toBe("Kitchen Tile Estimate");
    expect(locals[0].type).toBe("tile_calc");
  });

  describe("tells the notification centre", () => {
    function capture() {
      const seen: unknown[] = [];
      const listener = (event: Event) =>
        seen.push(notificationFromEvent(event));
      window.addEventListener(NOTIFICATION_EVENT, listener);
      return {
        seen,
        stop: () => window.removeEventListener(NOTIFICATION_EVENT, listener),
      };
    }

    it("a guest save says it is on this device", async () => {
      const { seen, stop } = capture();
      await saveUserProject("Fence", "paint_calc", { a: 1 });
      stop();
      expect(seen).toEqual([
        expect.objectContaining({
          category: "estimate",
          title: "Saved on this device",
          body: "Fence",
          href: "/my-projects",
        }),
      ]);
    });

    it("an account save says it is in your projects, keyed by the new row", async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: { id: "u1" } },
      } as never);
      const chain = {
        insert: () => chain,
        select: () => chain,
        maybeSingle: () =>
          Promise.resolve({ data: { id: "row-7" }, error: null }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(chain as never);
      const { seen, stop } = capture();
      const res = await saveUserProject("Duplex", "tile", { a: 1 });
      stop();
      expect(res.error).toBeNull();
      expect(seen).toEqual([
        expect.objectContaining({
          title: "Saved to your projects",
          key: "project-saved:row-7",
        }),
      ]);
    });

    it("a failed account save does not claim it was saved", async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: { id: "u1" } },
      } as never);
      const chain = {
        insert: () => chain,
        select: () => chain,
        maybeSingle: () =>
          Promise.resolve({ data: null, error: { message: "rls" } }),
      };
      vi.mocked(supabase.from).mockReturnValueOnce(chain as never);
      const { seen, stop } = capture();
      const res = await saveUserProject("Duplex", "tile", { a: 1 });
      stop();
      expect(res.error).toBe("rls");
      expect(seen).toEqual([]);
    });
  });
});
