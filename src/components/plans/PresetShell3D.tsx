/**
 * The drawn plan, rendered as a solid shell.
 *
 * Thin React shell around lib/plans/preset-shell-scene.ts (slabs, walls,
 * lintels and the joinery in each opening) and lib/plans/shell-style.ts (the
 * look: materials, dollhouse cut, camera views), both built and tested
 * headless. This component owns the WebGL renderer: filmic tone mapping, soft
 * shadows, environment daylight, the orbit controls and the toolbar.
 *
 * The caption prints what the model was built from — rooms, floors, openings,
 * the wall thicknesses and the market they belong to — so the picture can be
 * read against the drawing. Where the browser has no WebGL, or the model cannot
 * be built, the caption still prints and the panel says why there is no
 * picture, rather than showing an empty box.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { useLanguage } from "@/lib/i18n";
import type { PresetDocument } from "@/lib/plans/preset-document";
import {
  buildPresetShell,
  type ShellBox,
  type ShellFill,
} from "@/lib/plans/preset-shell-scene";
import {
  SHELL_FINISHES,
  SHELL_VIEWS,
  cameraFor,
  cutShell,
  edgeStyle,
  materialKey,
  materialSpec,
  placeBox,
  type ShellFinish,
  type ShellView,
} from "@/lib/plans/shell-style";
import {
  ROOF_PITCH_MAX,
  ROOF_PITCH_MIN,
  ROOF_STYLES,
  buildRoof,
  roofOf,
  type PresetRoof,
} from "@/lib/plans/roof-model";
import PlanElevations2D from "@/components/plans/PlanElevations2D";

interface PresetShell3DProps {
  document: PresetDocument;
  marketCode?: string | null;
  className?: string;
  /**
   * Saves a roof change into the drawing, so it is kept with the plan and
   * undone like any other edit. Without it the choice lives in this panel.
   */
  onRoofChange?: (roof: PresetRoof) => void;
}

const ROOF_COLOR = { render: 0x9a4a33, white: 0xf7f6f3, lines: 0xffffff };

/** Paper-white backdrop and a soft ground the shadows fall on. */
const BACKDROP = { render: 0xeef1f4, white: 0xf3f4f6, lines: 0xffffff };
const GROUND = { render: 0xdfe4e8, white: 0xeceef0, lines: 0xffffff };

const segmentClass = (on: boolean) =>
  `rounded-md px-2 py-1 text-xs font-medium transition-colors ${
    on
      ? "bg-background text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground"
  }`;

export default function PresetShell3D({
  document,
  marketCode,
  className,
  onRoofChange,
}: PresetShell3DProps) {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [finish, setFinish] = useState<ShellFinish>("render");
  const [view, setView] = useState<ShellView>("aerial");
  const [localRoof, setLocalRoof] = useState<PresetRoof>(() =>
    roofOf(document),
  );
  const roof = onRoofChange ? roofOf(document) : localRoof;
  const setRoof = (next: PresetRoof) => {
    if (onRoofChange) onRoofChange(next);
    else setLocalRoof(next);
  };
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  // With a roof on, the model opens whole; the cutaway lifts it off to look in.
  const [cutaway, setCutaway] = useState(
    () => roofOf(document).style === "none",
  );
  const roofModel = useMemo(
    () => buildRoof({ rooms: document.rooms, roof }),
    [document.rooms, roof.style, roof.pitchDeg], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const roofShown = !cutaway && roofModel.style !== "none";
  // Bumped to put the camera back where the chosen view stands.
  const [resetCount, setResetCount] = useState(0);

  const shell = useMemo(
    () => buildPresetShell(document, marketCode),
    [document, marketCode],
  );
  const shown = useMemo(
    () => (cutaway ? cutShell(shell) : shell),
    [shell, cutaway],
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || shell.boxes.length === 0 || mode !== "3d") return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        // Kept so "Save image" can read the picture back.
        preserveDrawingBuffer: true,
      });
    } catch {
      setFailure("webgl-unavailable");
      return;
    }
    rendererRef.current = renderer;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 360;
    // HD: render at the screen's own density, up to twice CSS pixels.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    // Filmic tone mapping and sRGB output, as a camera would expose it.
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = finish === "lines" ? 1 : 1.05;
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = finish !== "lines";
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKDROP[finish]);

    const bounds = roofShown
      ? {
          ...shown.bounds,
          heightM: Math.max(shown.bounds.heightM, roofModel.topM),
        }
      : shown.bounds;
    const span = Math.max(bounds.widthM, bounds.depthM, 3);
    const pose = cameraFor(view, bounds);
    const camera = new THREE.PerspectiveCamera(
      pose.fov,
      width / height,
      0.1,
      span * 40,
    );
    camera.position.set(...pose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Never under the ground, never so close the walls fill the lens.
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 2;
    controls.maxDistance = span * 8;
    controls.target.set(...pose.target);
    controls.update();

    // Soft daylight from an environment, so plaster and glass read as they
    // would under a sky, plus one sun that casts the shadows.
    let environment: THREE.Texture | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = environment;
    } catch {
      // A renderer that cannot prefilter still lights the model below.
      pmrem = null;
    }
    scene.add(
      new THREE.HemisphereLight(0xffffff, 0xd6d0c4, environment ? 0.55 : 1.1),
    );
    const sun = new THREE.DirectionalLight(
      0xfff4e5,
      finish === "lines" ? 0.6 : 2.2,
    );
    sun.position.set(
      bounds.widthM / 2 + span * 0.7,
      span * 1.6,
      bounds.depthM / 2 + span * 0.45,
    );
    sun.target.position.set(bounds.widthM / 2, 0, bounds.depthM / 2);
    sun.castShadow = finish !== "lines";
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    const reach = span * 1.2;
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 0.5,
      far: span * 6,
    });
    scene.add(sun, sun.target);

    // A ground the house stands on and its shadow falls across.
    const groundGeometry = new THREE.PlaneGeometry(span * 12, span * 12);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: GROUND[finish],
      roughness: 1,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(bounds.widthM / 2, -0.16, bounds.depthM / 2);
    ground.receiveShadow = true;
    scene.add(ground);

    // One material per surface kind and finish, shared and released together.
    const materials = new Map<string, THREE.Material>();
    const materialFor = (box: ShellBox | ShellFill) => {
      const spaceType = "spaceType" in box ? box.spaceType : undefined;
      const key = materialKey(box.kind, finish, spaceType);
      let material = materials.get(key);
      if (!material) {
        const spec = materialSpec(box.kind, finish, spaceType);
        material =
          spec.transmission > 0
            ? new THREE.MeshPhysicalMaterial({
                color: spec.color,
                roughness: spec.roughness,
                metalness: spec.metalness,
                transmission: spec.transmission,
                transparent: true,
                opacity: spec.opacity,
                ior: 1.5,
                thickness: 0.01,
              })
            : new THREE.MeshStandardMaterial({
                color: spec.color,
                roughness: spec.roughness,
                metalness: spec.metalness,
                transparent: spec.opacity < 1,
                opacity: spec.opacity,
              });
        materials.set(key, material);
      }
      return material;
    };
    const edge = edgeStyle(finish);
    // One edge material for every box, released with the others on cleanup.
    // A new one per box was never disposed, so each rebuild of the model left
    // its edge materials behind on the graphics card.
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: edge.color,
      transparent: edge.opacity < 1,
      opacity: edge.opacity,
    });
    materials.set("edge", edgeMaterial);

    for (const box of [...shown.boxes, ...shown.fills]) {
      const geometry = new THREE.BoxGeometry(box.w, box.h, box.d);
      const material = materialFor(box);
      const mesh = new THREE.Mesh(geometry, material);
      const placed = placeBox(box);
      mesh.position.set(...placed.position);
      mesh.rotation.y = placed.rotationY;
      const glass = box.kind === "glass";
      mesh.castShadow = !glass && finish !== "lines";
      mesh.receiveShadow = finish !== "lines";
      mesh.userData.kind = box.kind;
      scene.add(mesh);
      if (materialSpec(box.kind, finish).edges) {
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry),
          edgeMaterial,
        );
        edges.position.copy(mesh.position);
        edges.rotation.copy(mesh.rotation);
        scene.add(edges);
      }
    }

    // The roof: pitched faces and gable ends as triangles, a flat roof as its
    // deck and parapets. Lifted off whenever the cutaway is on.
    if (roofShown) {
      const roofMaterial = new THREE.MeshStandardMaterial({
        color: ROOF_COLOR[finish],
        roughness: 0.75,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      materials.set("roof", roofMaterial);
      const addTriangles = (positions: number[], material: THREE.Material) => {
        if (positions.length === 0) return;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(positions, 3),
        );
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = finish !== "lines";
        mesh.receiveShadow = finish !== "lines";
        mesh.userData.kind = "roof";
        scene.add(mesh);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry),
          edgeMaterial,
        );
        scene.add(edges);
      };
      addTriangles(roofModel.slopes, roofMaterial);
      addTriangles(
        roofModel.gables,
        materialFor({ kind: "wall", x: 0, y: 0, z: 0, w: 0, h: 0, d: 0 }),
      );
      for (const box of roofModel.boxes) {
        const geometry = new THREE.BoxGeometry(box.w, box.h, box.d);
        const mesh = new THREE.Mesh(geometry, roofMaterial);
        mesh.position.set(
          box.x + box.w / 2,
          box.y + box.h / 2,
          box.z + box.d / 2,
        );
        mesh.castShadow = finish !== "lines";
        mesh.receiveShadow = finish !== "lines";
        mesh.userData.kind = "roof";
        scene.add(mesh);
      }
    }

    // Follow the panel's size: without this a window resize or a sidebar
    // opening left the picture stretched or cropped.
    const fit = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    resizeObserver?.observe(mount);
    if (!resizeObserver) window.addEventListener("resize", fit);

    let frame = 0;
    const render = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", fit);
      controls.dispose();
      scene.traverse((object) => {
        if (
          object instanceof THREE.Mesh ||
          object instanceof THREE.LineSegments
        ) {
          object.geometry.dispose();
        }
      });
      materials.forEach((material) => material.dispose());
      groundMaterial.dispose();
      environment?.dispose();
      pmrem?.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
      rendererRef.current = null;
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [shell, shown, finish, view, resetCount, mode, roofShown, roofModel]);

  /** Download what the panel shows, at its full resolution. */
  const saveImage = () => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    let url: string;
    try {
      url = canvas.toDataURL("image/png");
    } catch {
      return;
    }
    const link = window.document.createElement("a");
    link.href = url;
    const name = (document.name || "plan").trim().replace(/[^\w-]+/g, "-");
    link.download = `${name}-3d.png`;
    link.click();
  };

  const roofControls = shell.boxes.length > 0 && (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={t("View mode")}
        className="inline-flex rounded-lg bg-muted p-0.5"
      >
        {(["3d", "2d"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
            className={segmentClass(mode === key)}
          >
            {key === "3d" ? t("3D model") : t("2D elevations")}
          </button>
        ))}
      </div>
      <div
        role="group"
        aria-label={t("Roof")}
        className="inline-flex rounded-lg bg-muted p-0.5"
      >
        {ROOF_STYLES.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={roof.style === option.key}
            onClick={() => {
              setRoof({ ...roof, style: option.key });
              // Choosing a roof is asking to see it.
              if (option.key !== "none") setCutaway(false);
            }}
            className={segmentClass(roof.style === option.key)}
          >
            {t(option.label)}
          </button>
        ))}
      </div>
      {(roof.style === "gable" || roof.style === "hip") && (
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          {t("Roof pitch")}
          <input
            type="range"
            min={ROOF_PITCH_MIN}
            max={ROOF_PITCH_MAX}
            step={1}
            value={roof.pitchDeg}
            onChange={(event) =>
              setRoof({ ...roof, pitchDeg: Number(event.target.value) })
            }
            className="w-24 accent-primary"
          />
          <span className="tabular-nums text-foreground">{roof.pitchDeg}°</span>
        </label>
      )}
    </div>
  );

  const toolbar = shell.boxes.length > 0 &&
    failure === null &&
    mode === "3d" && (
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("3D finish")}
          className="inline-flex rounded-lg bg-muted p-0.5"
        >
          {SHELL_FINISHES.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={finish === option.key}
              onClick={() => setFinish(option.key)}
              className={segmentClass(finish === option.key)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label={t("3D view")}
          className="inline-flex rounded-lg bg-muted p-0.5"
        >
          {SHELL_VIEWS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={view === option.key}
              onClick={() => {
                setView(option.key);
                setResetCount((count) => count + 1);
              }}
              className={segmentClass(view === option.key)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={cutaway}
          onClick={() => setCutaway((on) => !on)}
          title={t(
            "Lift the roof off and cut the walls at sill height to look into every room",
          )}
          className={`rounded-lg px-2 py-1 text-xs font-medium ${
            cutaway
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {t("Cutaway")}
        </button>
        <button
          type="button"
          onClick={() => setResetCount((count) => count + 1)}
          className="rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {t("Reset view")}
        </button>
        <button
          type="button"
          onClick={saveImage}
          className="rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {t("Save image")}
        </button>
      </div>
    );

  const { summary } = shell;

  return (
    <div className={className}>
      {roofControls}
      {toolbar}
      {mode === "2d" && shell.boxes.length > 0 && (
        <PlanElevations2D document={document} roof={roofModel} />
      )}
      <div
        ref={mountRef}
        hidden={mode !== "3d"}
        role="img"
        aria-label={t(
          "Three-dimensional shell of the drawn plan, built from the rooms and openings on the board",
        )}
        className="h-[420px] w-full overflow-hidden rounded-xl border border-border bg-[#eef1f4] shadow-inner dark:border-white/10 sm:h-[480px]"
      >
        {shell.boxes.length === 0 && (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {t("Add a room to see it in 3D.")}
          </p>
        )}
        {failure === "webgl-unavailable" && (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {t(
              "This browser cannot show the 3D shell. The drawing and its measurements are unchanged.",
            )}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {t("Shell from the drawing:")} {summary.rooms} {t("rooms")},{" "}
        {summary.floors} {summary.floors === 1 ? t("floor") : t("floors")},{" "}
        {summary.openings} {t("openings")}
        {cutaway ? `, ${t("cut at sill height")}` : ""},{" "}
        {summary.floorAreaM2.toFixed(1)} m², {summary.externalThicknessMm} mm{" "}
        {t("outer wall")} / {summary.internalThicknessMm} mm {t("partitions")}
        {summary.thicknessVerified
          ? ` (${summary.marketCode})`
          : ` (${t("thickness not verified for")} ${summary.marketCode})`}
        {summary.unplacedOpenings > 0 && (
          <>
            {" "}
            {t("Counted but not yet placed on a wall:")}{" "}
            {summary.unplacedOpenings}.
          </>
        )}{" "}
        {roofModel.style === "none"
          ? t("No roof is shown.")
          : `${t("Roof:")} ${t(ROOF_STYLES.find((o) => o.key === roofModel.style)?.label ?? "")}${
              roofModel.style === "flat" ? "" : ` ${roofModel.pitchDeg}°`
            }, ${t("top")} ${roofModel.topM.toFixed(2)} m${
              cutaway && mode === "3d"
                ? ` (${t("lifted off by the cutaway")})`
                : ""
            }.`}{" "}
        {t(
          "Massing only: no foundation, roof structure or members are modelled, and the roof shown here is not priced.",
        )}
      </p>
    </div>
  );
}
