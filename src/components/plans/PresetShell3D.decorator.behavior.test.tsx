/**
 * Behavioral tests for the 3D Building Decorator studio inside PresetShell3D:
 * real-world presets, individual part customization (walls, plinth, columns,
 * roof, trim, glazing, doors, railings, interior floors, compound, LED lights),
 * finish schedule copy, reset preset, localStorage persistence, and sync with
 * the quick design style bar.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import {
  GLASS_TINT_SWATCHES,
  RAILING_STYLES,
  ROOF_MATERIAL_OPTIONS,
} from "@/lib/plans/building-decorator";

const { scenes } = vi.hoisted(() => ({
  scenes: [] as THREE.Scene[],
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    capabilities = { getMaxAnisotropy: () => 4 };
    setPixelRatio() {}
    setSize() {}
    render(scene: THREE.Scene) {
      if (!scenes.includes(scene)) scenes.push(scene);
    }
    dispose() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } = await import(
  "@/components/plans/PresetShell3D"
);

function makePlan(id = "decorator-plan-1"): PresetDocument {
  return {
    ...emptyPreset("Lekki Terrace", "NG"),
    id,
    rooms: [
      {
        id: "r1",
        name: "Living Room",
        spaceType: "living_room",
        x: 0,
        y: 0,
        w: 8,
        h: 5,
        ceilingM: 3,
        doors: 1,
        windows: 1,
        floor: 0,
        openings: [
          {
            id: "w1",
            category: "window",
            wall: "south",
            offsetMm: 1000,
            widthMm: 1800,
            heightMm: 1400,
            sillMm: 800,
          },
          {
            id: "d1",
            category: "entrance_door",
            wall: "south",
            offsetMm: 4500,
            widthMm: 1100,
            heightMm: 2100,
          },
        ],
      },
      {
        id: "r2",
        name: "Balcony",
        spaceType: "balcony",
        x: 0,
        y: 5,
        w: 4,
        h: 2,
        ceilingM: 3,
        doors: 0,
        windows: 0,
        floor: 0,
        openings: [],
      },
      {
        id: "r3",
        name: "Kitchen",
        spaceType: "kitchen",
        x: 8,
        y: 0,
        w: 4,
        h: 5,
        ceilingM: 3,
        doors: 0,
        windows: 1,
        floor: 0,
        openings: [
          {
            id: "w2",
            category: "window",
            wall: "east",
            offsetMm: 1200,
            widthMm: 1200,
            heightMm: 1200,
            sillMm: 900,
          },
        ],
      },
    ],
    roof: { style: "hip", pitchDeg: 28, overhangMm: 600 },
  } as unknown as PresetDocument;
}

function createStub2DContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
  } as unknown as CanvasRenderingContext2D;
}

function meshesOf(scene: THREE.Scene): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

function latestScene(): THREE.Scene {
  expect(scenes.length).toBeGreaterThan(0);
  return scenes[scenes.length - 1];
}

function meshColor(scene: THREE.Scene, kind: string): number | null {
  const mesh = meshesOf(scene).find((m) => m.userData.kind === kind);
  if (!mesh) return null;
  const mat = mesh.material as THREE.MeshStandardMaterial;
  return mat.color ? mat.color.getHex() : null;
}

beforeEach(() => {
  scenes.length = 0;
  window.localStorage.clear();
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    (type: string) => (type === "2d" ? createStub2DContext() : null),
  );
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PresetShell3D Building Decorator", () => {
  it("opens closed by default, toggles open, exposes every section tab, and applies Nigerian presets", () => {
    render(<PresetShell3D document={makePlan()} />);

    expect(screen.queryByTestId("building-decorator-panel")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Modern minimal" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByTestId("toggle-building-decorator"));
    expect(screen.getByTestId("building-decorator-panel")).toBeVisible();

    for (const label of [
      "Real styles",
      "Walls & base",
      "Roof & trim",
      "Windows & doors",
      "Porch & floors",
      "Site & lights",
      "Finish schedule",
    ]) {
      expect(screen.getByRole("tab", { name: label })).toBeVisible();
    }

    const lagosPreset = screen.getByTestId("decorator-preset-nigerian-duplex");
    fireEvent.click(lagosPreset);
    expect(lagosPreset).toHaveAttribute("aria-pressed", "true");

    const scene = latestScene();
    const leds = meshesOf(scene).filter(
      (m) => m.userData.kind === "exterior-light",
    );
    expect(leds.length).toBeGreaterThan(0);
  });

  it("customizes individual building details across tabs and reflects them in the 3D scene", () => {
    render(<PresetShell3D document={makePlan("custom-details-plan")} />);
    fireEvent.click(screen.getByTestId("toggle-building-decorator"));

    // Walls & base: Natural stone cladding on outer walls
    fireEvent.click(screen.getByRole("tab", { name: "Walls & base" }));
    const wallCladGroup = screen.getByRole("group", {
      name: "Exterior wall cladding",
    });
    fireEvent.click(within(wallCladGroup).getByRole("button", { name: "Natural stone" }));
    expect(
      meshesOf(latestScene()).some((m) => m.userData.cladding === "stone"),
    ).toBe(true);

    // Roof & trim: Standing seam PBR properties
    fireEvent.click(screen.getByRole("tab", { name: "Roof & trim" }));
    const roofGroup = screen.getByRole("group", { name: "Roof material" });
    fireEvent.click(within(roofGroup).getByRole("button", { name: "Standing seam" }));
    const roofMesh = meshesOf(latestScene()).find((m) => m.userData.kind === "roof");
    expect(roofMesh).toBeDefined();
    const roofMeta = ROOF_MATERIAL_OPTIONS.find((r) => r.key === "standing-seam")!;
    expect((roofMesh!.material as THREE.MeshStandardMaterial).metalness).toBeCloseTo(
      roofMeta.metalness,
      2,
    );

    // Windows & doors: Smoked bronze glazing tint
    fireEvent.click(screen.getByRole("tab", { name: "Windows & doors" }));
    const glassGroup = screen.getByRole("group", {
      name: "Window glazing tint",
    });
    fireEvent.click(within(glassGroup).getByRole("button", { name: "Smoked bronze" }));
    const smokedHex = GLASS_TINT_SWATCHES.find((g) => g.key === "smoked-bronze")!.hex;
    expect(meshColor(latestScene(), "glass")).toBe(smokedHex);

    // Porch & floors: Frameless glass balustrade
    fireEvent.click(screen.getByRole("tab", { name: "Porch & floors" }));
    const railGroup = screen.getByRole("group", {
      name: "Balcony & porch balustrade",
    });
    fireEvent.click(within(railGroup).getByRole("button", { name: "Frameless glass" }));
    const railMesh = meshesOf(latestScene()).find((m) => m.userData.kind === "rail");
    if (railMesh) {
      const railMeta = RAILING_STYLES.find((r) => r.key === "frameless-glass")!;
      expect((railMesh.material as THREE.MeshStandardMaterial).opacity).toBeCloseTo(
        railMeta.opacity,
        2,
      );
    }

    // Site & lights: toggle exterior LEDs on then off
    fireEvent.click(screen.getByRole("tab", { name: "Site & lights" }));
    const ledCheckbox = screen.getByTestId(
      "decorator-exterior-lights",
    ) as HTMLInputElement;
    if (!ledCheckbox.checked) fireEvent.click(ledCheckbox);
    expect(
      meshesOf(latestScene()).some((m) => m.userData.kind === "exterior-light"),
    ).toBe(true);
    fireEvent.click(ledCheckbox);
    expect(
      meshesOf(latestScene()).some((m) => m.userData.kind === "exterior-light"),
    ).toBe(false);
  });

  it("displays and copies the finish schedule, persists choices across remount, and resets presets cleanly", async () => {
    const plan = makePlan("persist-plan-42");
    const { unmount } = render(<PresetShell3D document={plan} />);
    fireEvent.click(screen.getByTestId("toggle-building-decorator"));
    fireEvent.click(screen.getByTestId("decorator-preset-abuja-stone-parapet"));

    fireEvent.click(screen.getByRole("tab", { name: "Walls & base" }));
    fireEvent.click(
      within(screen.getByRole("group", { name: "Exterior wall cladding" })).getByRole(
        "button",
        { name: "Facing brick" },
      ),
    );

    fireEvent.click(screen.getByRole("tab", { name: "Finish schedule" }));
    expect(screen.getByText(/no double pricing/i)).toBeVisible();
    fireEvent.click(screen.getByTestId("copy-finish-schedule"));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    });
    const copiedText = (navigator.clipboard.writeText as ReturnType<typeof vi.fn>)
      .mock.calls[0][0] as string;
    expect(copiedText).toContain("Abuja stone villa");
    expect(copiedText).toContain("brick");

    // Remount same plan -> saved choice persists
    unmount();
    render(<PresetShell3D document={plan} />);
    fireEvent.click(screen.getByTestId("toggle-building-decorator"));
    expect(screen.getByTestId("decorator-preset-abuja-stone-parapet")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      meshesOf(latestScene()).some((m) => m.userData.cladding === "brick"),
    ).toBe(true);

    // Reset preset restores Abuja stone villa's stone cladding
    fireEvent.click(screen.getByRole("button", { name: "Reset preset" }));
    expect(
      meshesOf(latestScene()).some((m) => m.userData.cladding === "stone"),
    ).toBe(true);

    // Quick style bar syncs with decorator preset
    fireEvent.click(screen.getByRole("button", { name: "Nordic timber" }));
    expect(screen.getByTestId("decorator-preset-nordic-timber")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

describe("PresetShell3D Building Decorator with stale saves", () => {
  it("opens a plan whose saved finishes are from an old version without crashing", () => {
    window.localStorage.setItem(
      "frelux:3d-decoration:stale-plan",
      JSON.stringify({
        presetKey: "nigerian-duplex",
        wallColor: "white",
        roofMaterial: "thatch",
        glassTint: null,
        railingStyle: 3,
      }),
    );
    render(<PresetShell3D document={makePlan("stale-plan")} />);
    fireEvent.click(screen.getByTestId("toggle-building-decorator"));
    expect(screen.getByTestId("toggle-building-decorator")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("decorator-preset-nigerian-duplex")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const walls = meshesOf(latestScene()).filter((m) => m.userData.kind === "wall");
    expect(walls.length).toBeGreaterThan(0);
    for (const wall of walls) {
      const color = (wall.material as THREE.MeshStandardMaterial).color.getHex();
      expect(Number.isFinite(color)).toBe(true);
    }
  });
});
