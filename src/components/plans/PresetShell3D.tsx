/**
 * Realistic 3D presentation view of the drawn plan.
 *
 * Built with procedural PBR canvas textures (stucco plaster, terracotta roof
 * tiles, architectural flat-roof membrane, oak timber, glazed porcelain tile,
 * sealed concrete, outdoor paving, walnut door veneer, site lawn, radial
 * contact shadow and a gradient sky dome), filmic tone mapping, environment
 * reflections, directional daylight with selectable sun moods, foundation
 * plinth grounding and soft horizon fog. Zero external texture files are
 * required so the view renders reliably offline and on slow connections.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { useLanguage } from "@/lib/i18n";
import type { PresetDocument } from "@/lib/plans/preset-document";
import {
  buildPresetShell,
  type ShellBox,
  type ShellFill,
} from "@/lib/plans/preset-shell-scene";
import {
  cameraFor,
  cutShell,
  edgeStyle,
  floorFinishFor,
  materialKey,
  materialSpec,
  placeBox,
  roofUvs,
  SHELL_FINISHES,
  SHELL_VIEWS,
  type ShellFinish,
  type ShellView,
} from "@/lib/plans/shell-style";
import {
  createArchitecturalTextures,
  LIGHTING_MOODS,
  LIGHTING_PRESETS,
  type LightingMood,
  type SurfaceMaps,
} from "@/lib/plans/shell-textures";
import {
  storeyLevels,
  ROOF_PITCH_MAX,
  ROOF_PITCH_MIN,
  ROOF_STYLES,
  roofOf,
  type PresetRoof,
} from "@/lib/plans/roof-model";
import {
  buildParametricRoof,
  roofSettingsOf,
  type RoofSettings,
} from "@/lib/plans/roof-parametric";
import { roofModelFromParametric } from "@/lib/plans/roof-shell";
import {
  DOWNPIPE,
  FASCIA,
  GUTTER,
  roofDressing,
} from "@/lib/plans/roof-dressing";
import { buildTree, seedAt } from "@/lib/plans/tree-models";
import { porchRoofs } from "@/lib/plans/roof-porch";
import PlanElevations2D from "@/components/plans/PlanElevations2D";
import { plotOf } from "@/lib/plans/preset-document";
import {
  buildCompound,
  compoundFrame,
  DESIGN_STYLES,
  STREET_KINDS,
  type CompoundPiece,
  type WallCladding,
} from "@/lib/plans/compound-scene";
import BuildingDecoratorPanel from "@/components/plans/BuildingDecoratorPanel";
import {
  applyPresetDecoration,
  COLUMN_FINISH_OPTIONS,
  GLASS_TINT_SWATCHES,
  loadDecoration,
  RAILING_STYLES,
  resolveEffectiveDesign,
  ROOF_MATERIAL_OPTIONS,
  saveDecoration,
  type BuildingDecoration,
} from "@/lib/plans/building-decorator";
import {
  TILE_SIZES,
  wallTriangleUvs,
  worldBoxUvs,
  type TileSize,
} from "@/lib/plans/box-uv";
import {
  defaultHd,
  isCoarsePointer,
  renderQuality,
  saveImageSize,
} from "@/lib/plans/render-quality";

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

const ROOF_COLOR = { render: 0xffffff, white: 0xf7f6f3, lines: 0xffffff };
const ROOF_FALLBACK_COLOR = {
  render: 0x9a4a33,
  white: 0xf7f6f3,
  lines: 0xffffff,
};
const FLAT_ROOF_COLOR = {
  render: 0xd0d5dc,
  white: 0xf7f6f3,
  lines: 0xffffff,
};
/** Soft backdrop and ground colours for white study model and line mode. */
const BACKDROP = { render: 0xe6edf4, white: 0xf3f4f6, lines: 0xffffff };
const GROUND = { render: 0x8aa574, white: 0xeceef0, lines: 0xffffff };

const segmentClass = (on: boolean) =>
  `rounded-md px-2 py-1 text-xs font-medium transition-colors ${
    on
      ? "bg-background text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground"
  }`;

/** Detect software WebGL renderers so glass skips multi-pass transmission. */
function isSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext?.();
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return false;
    const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "");
    return /swiftshader|llvmpipe|software rasterizer|mesa offscreen/i.test(
      name,
    );
  } catch {
    return false;
  }
}

export default function PresetShell3D({
  document,
  marketCode,
  className,
  onRoofChange,
}: PresetShell3DProps) {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  // The post-processing chain HD draws through, when the device runs it.
  const composerRef = useRef<EffectComposer | null>(null);
  const [hd, setHd] = useState(() => defaultHd(isCoarsePointer()));
  const [failure, setFailure] = useState<string | null>(null);
  const [finish, setFinish] = useState<ShellFinish>("render");
  const [lighting, setLighting] = useState<LightingMood>("morning");
  const [view, setView] = useState<ShellView>("aerial");
  // The look of the house and the site round it: presentation only, never
  // priced and never written into the drawing.
  const [decoratorOpen, setDecoratorOpen] = useState(false);
  const [decoration, setDecoration] = useState<BuildingDecoration>(() =>
    loadDecoration(document.id, "modern-minimal"),
  );
  const lastPlanIdRef = useRef(document.id);
  useEffect(() => {
    if (lastPlanIdRef.current !== document.id) {
      lastPlanIdRef.current = document.id;
      setDecoration(loadDecoration(document.id, "modern-minimal"));
    }
  }, [document.id]);
  const updateDecoration = (next: BuildingDecoration) => {
    setDecoration(next);
    saveDecoration(document.id, next);
  };
  const designKey = decoration.presetKey;
  const [compoundOn, setCompoundOn] = useState(true);
  // The whole roof setting is kept: style, pitch, overhang and material. The
  // shell is one place it is edited, the roof card is another, and both write
  // the same four values into the drawing.
  const [localRoof, setLocalRoof] = useState<PresetRoof>(() =>
    roofOf(document),
  );
  // The whole setting, style included: "no roof" is a style the drawing keeps
  // as well as the four the roof card offers.
  const stored: PresetRoof = onRoofChange ? roofOf(document) : localRoof;
  const storedStyle = stored.style;
  const roof: RoofSettings = roofSettingsOf(stored);
  const setRoof = (patch: Partial<PresetRoof>) => {
    const next: PresetRoof = { ...roof, ...stored, ...patch };
    if (onRoofChange) onRoofChange(next);
    else setLocalRoof(next);
  };
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  // With a roof on, the model opens whole; the cutaway lifts it off to look in.
  const [cutaway, setCutaway] = useState(() => storedStyle === "none");
  // The roof the shell draws is the generated one: the same geometry the roof
  // plan draws and the take-off prices, so dragging a wall reshapes all three.
  const roofModel = useMemo(() => {
    const eaveM = storeyLevels(document.rooms).topM;
    if (storedStyle === "none")
      return {
        style: "none" as const,
        pitchDeg: roof.pitchDeg,
        slopes: [],
        gables: [],
        boxes: [],
        eaveM,
        topM: eaveM,
        footprint: null,
      };
    const main = roofModelFromParametric(
      buildParametricRoof(document.rooms, roof),
      { eaveM },
    );
    // A lower veranda or porch that stands out gets its own lean-to, at its
    // own storey's wall top.
    const leanTos = porchRoofs(document.rooms, roof).map((porch) =>
      roofModelFromParametric(porch.roof, { eaveM: porch.eaveM }),
    );
    if (leanTos.length === 0) return main;
    return {
      ...main,
      slopes: [...main.slopes, ...leanTos.flatMap((item) => item.slopes)],
      gables: [...main.gables, ...leanTos.flatMap((item) => item.gables)],
      gableWalls: [
        ...(main.gableWalls ?? []),
        ...leanTos.flatMap((item) => item.gableWalls ?? []),
      ],
    };
  }, [
    document.rooms,
    storedStyle,
    roof.pitchDeg,
    roof.overhangMm,
    roof.material,
  ]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const design = useMemo(() => resolveEffectiveDesign(decoration), [decoration]);
  const plot = plotOf(document);
  const compound = useMemo(
    () =>
      compoundOn
        ? buildCompound(shell.bounds, plot, { tree: design.tree })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      compoundOn,
      shell.bounds.widthM,
      shell.bounds.depthM,
      design.tree,
      plot?.widthM,
      plot?.depthM,
      plot?.sideSetbackM,
      plot?.rearSetbackM,
    ],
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
    const softwareGl = isSoftwareWebGL(renderer);
    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 360;
    const mood = LIGHTING_PRESETS[lighting];
    // Standard renders at the screen's density up to twice CSS pixels; HD up
    // to three times, with a finer shadow and ambient occlusion.
    const quality = renderQuality({
      hd,
      devicePixelRatio: window.devicePixelRatio || 1,
      softwareGl,
      coarsePointer: isCoarsePointer(),
    });
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.setSize(width, height, false);
    // Filmic tone mapping and sRGB output, as a camera would expose it.
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = finish === "lines" ? 1 : mood.exposure;
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = finish !== "lines";
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    const canvas = renderer.domElement;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setFailure("webgl-context-lost");
    };
    const handleContextRestored = () => {
      setFailure(null);
      setResetCount((count) => count + 1);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);
    // The drawing buffer is sized with updateStyle off (so "Save image" can
    // redraw at 4K without the panel jumping); the canvas must then fill the
    // panel by CSS. Without this it showed at its buffer size, twice the panel
    // or more on a phone, and the panel's overflow cropped all but one corner.
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    mount.appendChild(canvas);

    const maxAnisotropy = renderer.capabilities?.getMaxAnisotropy?.() ?? 1;
    const textures =
      finish === "render"
        ? createArchitecturalTextures(
            Math.min(maxAnisotropy, quality.anisotropyCap),
            lighting,
          )
        : null;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(
      finish === "render" ? mood.backdrop : BACKDROP[finish],
    );

    const bounds = roofShown
      ? {
          ...shown.bounds,
          heightM: Math.max(shown.bounds.heightM, roofModel.topM),
        }
      : shown.bounds;
    // With the compound shown the camera stands back to take it in, still
    // aimed at the house; the light, ground and shadow cover the same area.
    const siteFrame =
      compound && finish !== "lines"
        ? compoundFrame(bounds, compound.site)
        : null;
    const viewBounds = siteFrame
      ? { ...bounds, widthM: siteFrame.widthM, depthM: siteFrame.depthM }
      : bounds;
    const span = Math.max(viewBounds.widthM, viewBounds.depthM, 3);
    const cx = bounds.widthM / 2;
    const cz = bounds.depthM / 2;

    if (finish === "render") {
      scene.fog = new THREE.Fog(
        mood.fogColor,
        span * mood.fogNearFactor,
        span * mood.fogFarFactor,
      );
    }

    const framed = cameraFor(view, viewBounds);
    const shift = (
      point: [number, number, number],
    ): [number, number, number] =>
      siteFrame
        ? [point[0] + siteFrame.offsetX, point[1], point[2] + siteFrame.offsetZ]
        : point;
    const pose = {
      ...framed,
      position: shift(framed.position),
      target: shift(framed.target),
    };
    const camera = new THREE.PerspectiveCamera(
      pose.fov,
      width / height,
      0.1,
      span * 40,
    );
    camera.position.set(...pose.position);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Never under the ground, never so close the walls fill the lens.
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 2;
    controls.maxDistance = span * 8;
    controls.target.set(...pose.target);
    controls.update();

    // Soft daylight from an environment so plaster, metal and glass read
    // convincingly under the sky, plus directional key sun and cool fill rim.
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

    const hemi = new THREE.HemisphereLight(
      finish === "render" ? mood.hemiSky : 0xffffff,
      finish === "render" ? mood.hemiGround : 0xd6d0c4,
      finish === "render"
        ? environment
          ? mood.hemiIntensity
          : mood.hemiFallbackIntensity
        : environment
          ? 0.55
          : 1.1,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      finish === "render" ? mood.sunColor : 0xfff4e5,
      finish === "lines" ? 0.6 : finish === "render" ? mood.sunIntensity : 2.2,
    );
    sun.position.set(
      cx + span * mood.sunOffset[0],
      span * mood.sunOffset[1],
      cz + span * mood.sunOffset[2],
    );
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = finish !== "lines";
    sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 4;
    const reach = span * 1.35;
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 0.5,
      far: span * 6,
    });
    scene.add(sun, sun.target);

    if (finish === "render") {
      const rim = new THREE.DirectionalLight(mood.rimColor, mood.rimIntensity);
      rim.position.set(
        cx + span * mood.rimOffset[0],
        span * mood.rimOffset[1],
        cz + span * mood.rimOffset[2],
      );
      rim.target.position.set(cx, 0, cz);
      scene.add(rim, rim.target);
    }

    // Sky gradient dome for outdoor horizon continuity in Render mode.
    const extraDisposables: Array<{ dispose: () => void }> = [];
    if (finish === "render" && textures?.sky) {
      const skyGeo = new THREE.SphereGeometry(span * 14, 24, 16);
      const skyMat = new THREE.MeshBasicMaterial({
        map: textures.sky,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      const skyDome = new THREE.Mesh(skyGeo, skyMat);
      skyDome.position.set(cx, 0, cz);
      skyDome.userData.kind = "sky";
      scene.add(skyDome);
      extraDisposables.push(skyGeo, skyMat);
    }

    // Site ground plane the house stands on and casts shadows across.
    const groundGeometry = new THREE.PlaneGeometry(span * 18, span * 18);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color:
        finish === "render" && textures?.lawn.map ? 0xdce4d4 : GROUND[finish],
      map: finish === "render" ? (textures?.lawn.map ?? null) : null,
      bumpMap: finish === "render" ? (textures?.lawn.bumpMap ?? null) : null,
      bumpScale: 0.03,
      roughness: finish === "render" ? 0.96 : 1,
      metalness: 0,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, -0.24, cz);
    ground.receiveShadow = finish !== "lines";
    ground.userData.kind = "ground";
    scene.add(ground);

    // Architectural grounding: soft radial contact shadow + concrete apron +
    // stepped foundation plinth beneath the floor slab.
    if (finish !== "lines") {
      const footW = Math.max(bounds.widthM, 1);
      const footD = Math.max(bounds.depthM, 1);
      const apronGeo = new THREE.BoxGeometry(footW + 1.4, 0.06, footD + 1.4);
      const apronMat = new THREE.MeshStandardMaterial({
        color: finish === "white" ? 0xe7e5e0 : 0xcfc9be,
        map: finish === "render" ? (textures?.concrete.map ?? null) : null,
        bumpMap:
          finish === "render" ? (textures?.concrete.bumpMap ?? null) : null,
        bumpScale: 0.015,
        roughness: 0.92,
      });
      const apron = new THREE.Mesh(apronGeo, apronMat);
      apron.position.set(cx, -0.21, cz);
      apron.receiveShadow = true;
      apron.userData.kind = "apron";
      scene.add(apron);
      extraDisposables.push(apronGeo, apronMat);

      const plinthCladMaps =
        finish === "render" && textures
          ? decoration.plinthMaterial === "brick"
            ? textures.brick
            : decoration.plinthMaterial === "stone"
              ? textures.stone
              : decoration.plinthMaterial === "cladding"
                ? textures.cladding
                : textures.concrete
          : null;
      const plinthGeo = new THREE.BoxGeometry(footW + 0.36, 0.16, footD + 0.36);
      const plinthTile =
        decoration.plinthMaterial === "plaster"
          ? TILE_SIZES.plaster
          : TILE_SIZES[decoration.plinthMaterial];
      if (finish === "render" && plinthCladMaps?.map) {
        const pUv = plinthGeo.getAttribute("uv");
        if (pUv && pUv.array.length === 48) {
          plinthGeo.setAttribute(
            "uv",
            new THREE.Float32BufferAttribute(
              worldBoxUvs(
                pUv.array,
                { w: footW + 0.36, h: 0.16, d: footD + 0.36 },
                plinthTile,
              ),
              2,
            ),
          );
        }
      }
      const plinthMat = new THREE.MeshStandardMaterial({
        color: finish === "white" ? 0xdedbd5 : decoration.plinthColor,
        map: plinthCladMaps?.map ?? null,
        bumpMap: plinthCladMaps?.bumpMap ?? null,
        bumpScale: decoration.plinthMaterial === "plaster" ? 0.02 : 0.04,
        roughness: decoration.plinthMaterial === "cladding" ? 0.78 : 0.88,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.set(cx, -0.1, cz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      plinth.userData.kind = "plinth";
      plinth.userData.plinthMaterial = decoration.plinthMaterial;
      scene.add(plinth);
      extraDisposables.push(plinthGeo, plinthMat);

      if (finish === "render" && textures?.contactShadow) {
        const shadowGeo = new THREE.PlaneGeometry(footW + 3.2, footD + 3.2);
        const shadowMat = new THREE.MeshBasicMaterial({
          map: textures.contactShadow,
          transparent: true,
          depthWrite: false,
          opacity: 0.72,
        });
        const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
        contactShadow.rotation.x = -Math.PI / 2;
        contactShadow.position.set(cx, -0.236, cz);
        contactShadow.userData.kind = "contact-shadow";
        scene.add(contactShadow);
        extraDisposables.push(shadowGeo, shadowMat);
      }
    }

    const mapsFor = (
      kind: ShellBox["kind"] | ShellFill["kind"],
      spaceType: ShellBox["spaceType"],
    ): { maps: SurfaceMaps | null; bumpScale: number } => {
      if (finish !== "render" || !textures) {
        return { maps: null, bumpScale: 0 };
      }
      if (kind === "slab") {
        const f = floorFinishFor(spaceType);
        return {
          maps:
            f === "timber"
              ? textures.timber
              : f === "tile"
                ? textures.tile
                : f === "concrete"
                  ? textures.concrete
                  : textures.paving,
          bumpScale: f === "tile" ? 0.014 : 0.02,
        };
      }
      if (kind === "wall" || kind === "lintel" || kind === "column") {
        return { maps: textures.plaster, bumpScale: 0.016 };
      }
      if (kind === "door") {
        return { maps: textures.door, bumpScale: 0.018 };
      }
      if (kind === "sill" || kind === "step") {
        return { maps: textures.concrete, bumpScale: 0.015 };
      }
      return { maps: null, bumpScale: 0 };
    };

    // One material per surface kind and finish, shared and released together.
    const materials = new Map<string, THREE.Material>();
    const materialFor = (box: ShellBox | ShellFill) => {
      const spaceType = "spaceType" in box ? box.spaceType : undefined;
      const key = materialKey(box.kind, finish, spaceType);
      let material = materials.get(key);
      if (!material) {
        const spec = materialSpec(box.kind, finish, spaceType);
        if (spec.transmission > 0) {
          const glassMeta =
            finish === "render"
              ? GLASS_TINT_SWATCHES.find((g) => g.key === decoration.glassTint)
              : undefined;
          const glassOpacity = glassMeta?.opacity ?? spec.opacity;
          const glassRoughness = glassMeta?.roughness ?? spec.roughness;
          // Physical architectural glass: reflective clearcoat glazing. On
          // software WebGL skip multi-pass transmission for fast crisp frames.
          material = new THREE.MeshPhysicalMaterial({
            color: glassMeta?.hex ?? spec.color,
            roughness: softwareGl ? Math.max(0.08, glassRoughness) : glassRoughness,
            metalness: softwareGl ? 0.12 : spec.metalness,
            transmission: softwareGl ? 0 : spec.transmission,
            transparent: true,
            opacity: softwareGl ? Math.max(0.42, glassOpacity) : glassOpacity,
            ior: 1.52,
            thickness: 0.015,
            clearcoat: 1,
            clearcoatRoughness: 0.05,
            envMapIntensity: mood.envIntensity * 1.35,
          });
        } else {
          const { maps, bumpScale } = mapsFor(box.kind, spaceType);
          const colMeta =
            box.kind === "column" && finish === "render"
              ? COLUMN_FINISH_OPTIONS.find(
                  (c) => c.key === decoration.columnFinish,
                )
              : undefined;
          const useColumnStone =
            colMeta?.key === "stone-clad" && Boolean(textures?.stone.map);
          const useColumnTimber =
            colMeta?.key === "warm-timber" && Boolean(textures?.timber.map);
          const activeMaps = useColumnStone
            ? textures?.stone
            : useColumnTimber
              ? textures?.timber
              : maps;
          const activeBump = useColumnStone
            ? 0.04
            : useColumnTimber
              ? 0.02
              : bumpScale;
          const hasAlbedoMap = Boolean(activeMaps?.map);
          material = new THREE.MeshStandardMaterial({
            // Keep spec.color as the material color property so material
            // identity and existing render checks remain exact.
            color:
              hasAlbedoMap && box.kind !== "door" && box.kind !== "slab"
                ? spec.color
                : spec.color,
            map: activeMaps?.map ?? null,
            bumpMap: activeMaps?.bumpMap ?? null,
            bumpScale: activeBump,
            roughness:
              colMeta?.key === "matte-steel"
                ? 0.36
                : useColumnTimber
                  ? 0.72
                  : spec.roughness,
            metalness: colMeta?.key === "matte-steel" ? 0.65 : spec.metalness,
            transparent: spec.opacity < 1,
            opacity: spec.opacity,
            envMapIntensity: finish === "render" ? mood.envIntensity : 0.7,
          });
        }
        if (
          finish === "render" &&
          material instanceof THREE.MeshStandardMaterial
        ) {
          if (box.kind === "rail") {
            const railMeta = RAILING_STYLES.find(
              (r) => r.key === decoration.railingStyle,
            );
            material.color.setHex(decoration.railingColor);
            if (railMeta) {
              material.roughness = railMeta.roughness;
              material.metalness = railMeta.metalness;
              material.opacity = railMeta.opacity;
              material.transparent = railMeta.opacity < 1;
            }
          } else if (box.kind === "slab") {
            const fl = floorFinishFor(spaceType);
            if (fl === "tile") material.color.setHex(decoration.wetFloorColor);
            else if (fl === "paving")
              material.color.setHex(decoration.pavingColor);
            else material.color.setHex(decoration.livingFloorColor);
          } else {
            const tint =
              box.kind === "wall" || box.kind === "lintel"
                ? decoration.wallColor
                : box.kind === "column"
                  ? decoration.columnColor
                  : box.kind === "door"
                    ? decoration.doorColor
                    : box.kind === "frame"
                      ? decoration.frameColor
                      : box.kind === "sill"
                        ? decoration.sillColor
                        : box.kind === "step"
                          ? decoration.stepColor
                          : null;
            if (tint !== null) material.color.setHex(tint);
          }
        }
        materials.set(key, material);
      }
      return material;
    };

    // Outer walls faced in the design style's brick, stone or boards, drawn at
    // real unit size. A wall is an outer wall when it is built to the outer
    // wall thickness and that is thicker than a partition; when the two are
    // the same every wall is faced, as it cannot be told apart.
    const externalM = shell.summary.externalThicknessMm / 1000;
    const internalM = shell.summary.internalThicknessMm / 1000;
    const isOuterWall = (box: ShellBox | ShellFill) => {
      if (box.kind !== "wall") return false;
      const thin = Math.min(box.w, box.d);
      if (externalM <= internalM + 0.001) return true;
      return thin >= externalM - 0.002;
    };
    const claddingMaps = (kind: WallCladding): SurfaceMaps | null => {
      if (!textures) return null;
      if (kind === "brick") return textures.brick;
      if (kind === "stone") return textures.stone;
      if (kind === "cladding") return textures.cladding;
      return null;
    };
    const cladding: WallCladding =
      finish === "render" ? design.wallMaterial : "plaster";
    const cladMaps = claddingMaps(cladding);
    const cladMaterial =
      cladMaps?.map && cladding !== "plaster"
        ? new THREE.MeshStandardMaterial({
            color: design.wall ?? 0xffffff,
            map: cladMaps.map,
            bumpMap: cladMaps.bumpMap,
            bumpScale: cladding === "cladding" ? 0.02 : 0.04,
            roughness: cladding === "cladding" ? 0.78 : 0.9,
            metalness: 0,
            envMapIntensity: mood.envIntensity,
          })
        : null;
    if (cladMaterial) materials.set(`wall-clad:${cladding}`, cladMaterial);
    /** Give a box real-size texture coordinates for a tile. */
    const tileUvs = (
      geometry: THREE.BufferGeometry,
      size: { w: number; h: number; d: number },
      tile: TileSize,
    ) => {
      const uv = geometry.getAttribute("uv");
      if (!uv || uv.array.length !== 48) return;
      geometry.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(worldBoxUvs(uv.array, size, tile), 2),
      );
    };

    const edge = edgeStyle(finish);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: edge.color,
      transparent: edge.opacity < 1,
      opacity: edge.opacity,
    });
    materials.set("edge", edgeMaterial);

    for (const box of [...shown.boxes, ...shown.fills]) {
      const geometry = new THREE.BoxGeometry(box.w, box.h, box.d);
      const clad = cladMaterial !== null && isOuterWall(box);
      const material = clad ? cladMaterial : materialFor(box);
      if (clad && cladding !== "plaster") {
        tileUvs(geometry, box, TILE_SIZES[cladding]);
      }
      const mesh = new THREE.Mesh(geometry, material);
      if (clad) mesh.userData.cladding = cladding;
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

    // The roof: pitched faces with slope-aligned terracotta tile courses,
    // ridge cap trim and gable ends, or a flat roof deck with parapets.
    if (roofShown) {
      const isFlat = roofModel.style === "flat";
      const roofMaps =
        finish === "render" && textures
          ? isFlat
            ? textures.roofFlat
            : textures.roofTile
          : null;
      const roofColor = roofMaps?.map
        ? isFlat
          ? FLAT_ROOF_COLOR[finish]
          : ROOF_COLOR[finish]
        : isFlat
          ? FLAT_ROOF_COLOR[finish]
          : ROOF_FALLBACK_COLOR[finish];

      const roofMeta =
        finish === "render"
          ? ROOF_MATERIAL_OPTIONS.find((r) => r.key === decoration.roofMaterial)
          : undefined;
      const roofMaterial = new THREE.MeshStandardMaterial({
        color: roofColor,
        map: roofMaps?.map ?? null,
        bumpMap: roofMaps?.bumpMap ?? null,
        bumpScale: roofMeta ? roofMeta.bumpScale : isFlat ? 0.015 : 0.055,
        roughness: roofMeta ? roofMeta.roughness : isFlat ? 0.86 : 0.72,
        metalness: roofMeta ? roofMeta.metalness : isFlat ? 0.08 : 0.04,
        side: THREE.DoubleSide,
        envMapIntensity: finish === "render" ? mood.envIntensity * 0.9 : 0.7,
      });
      if (finish === "render" && !isFlat) {
        roofMaterial.color.setHex(decoration.roofColor);
      }
      materials.set("roof", roofMaterial);

      const addTriangles = (
        positions: number[],
        material: THREE.Material,
        withRoofUvs: boolean,
      ) => {
        if (positions.length === 0) return;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(positions, 3),
        );
        if (withRoofUvs) {
          geometry.setAttribute(
            "uv",
            new THREE.Float32BufferAttribute(roofUvs(positions, 2.2), 2),
          );
        }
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

      addTriangles(roofModel.slopes, roofMaterial, true);
      // The gable walls as built: set back on the wall line under the verge
      // and filled to the roof's underside, the triangle over an open porch
      // included. They are faced like the outer walls below them, brick
      // courses at true size, and drawn from both sides so a cutaway shows
      // the inner face.
      const gablePositions = roofModel.gableWalls ?? roofModel.gables;
      if (gablePositions.length > 0) {
        const gableClad = cladMaterial !== null && cladding !== "plaster";
        const gableMaterial = (
          (gableClad
            ? cladMaterial
            : materialFor({
                kind: "wall",
                x: 0,
                y: 0,
                z: 0,
                w: 0,
                h: 0,
                d: 0,
              })) as THREE.MeshStandardMaterial
        ).clone();
        gableMaterial.side = THREE.DoubleSide;
        materials.set("gable-wall", gableMaterial);
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(gablePositions, 3),
        );
        geometry.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute(
            wallTriangleUvs(
              gablePositions,
              gableClad ? TILE_SIZES[cladding] : TILE_SIZES.plaster,
            ),
            2,
          ),
        );
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, gableMaterial);
        mesh.castShadow = finish !== "lines";
        mesh.receiveShadow = finish !== "lines";
        mesh.userData.kind = "roof";
        mesh.userData.part = "gable-wall";
        if (gableClad) mesh.userData.cladding = cladding;
        scene.add(mesh);
        scene.add(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(geometry),
            edgeMaterial,
          ),
        );
      }

      // The roof as a builder finishes it: half-round caps on the ridge and
      // hips, a fascia and gutter along every eave, a boxed soffit under the
      // overhang, barge boards up the gable verges, downpipes at the outer
      // corners, and a coping on flat-roof parapets. Found from the roof's
      // own triangles (see roof-dressing.ts). Caps stay tagged "trim" and the
      // rest "roof-detail", so the roof's own surfaces count as before.
      if (finish !== "lines") {
        const dressing = roofDressing(roofModel, {
          overhangM: isFlat ? 0 : roof.overhangMm / 1000,
          groundY: -0.24,
        });
        const plainModel = finish === "white";
        const detailMaterial = (
          name: string,
          color: number,
          extra: Partial<THREE.MeshStandardMaterialParameters> = {},
        ) => {
          const key = `roof-detail:${name}`;
          const existing = materials.get(key);
          if (existing) return existing as THREE.MeshStandardMaterial;
          const material = new THREE.MeshStandardMaterial({
            color: plainModel ? 0xeeece8 : color,
            roughness: 0.6,
            metalness: 0.05,
            ...extra,
          });
          materials.set(key, material);
          return material;
        };
        const add = (
          geometry: THREE.BufferGeometry,
          material: THREE.Material,
          kind: "trim" | "roof-detail",
          part: string,
        ) => {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.kind = kind;
          mesh.userData.part = part;
          scene.add(mesh);
          return mesh;
        };
        /** A straight member from a to b, of a given cross-section. */
        const member = (
          start: [number, number, number],
          end: [number, number, number],
          section: THREE.BufferGeometry,
        ) => {
          const a = new THREE.Vector3(...start);
          const b = new THREE.Vector3(...end);
          const dir = new THREE.Vector3().subVectors(b, a);
          section.applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              dir.clone().normalize(),
            ),
          );
          section.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
          return section;
        };

        if (!isFlat) {
          const capMat = detailMaterial(
            "cap",
            decoration.ridgeCapColor,
            { roughness: 0.65, metalness: 0.08 },
          );
          materials.set("roof-trim", capMat);
          for (const crest of dressing.crests) {
            const len = Math.hypot(
              crest.end[0] - crest.start[0],
              crest.end[1] - crest.start[1],
              crest.end[2] - crest.start[2],
            );
            if (len < 0.05) continue;
            // A half-round capping tile, its flat side down on the crest.
            const section = new THREE.CylinderGeometry(
              0.13,
              0.13,
              len + 0.06,
              hd ? 18 : 10,
              1,
              false,
              -Math.PI / 2,
              Math.PI,
            );
            add(
              member(crest.start, crest.end, section),
              capMat,
              "trim",
              "ridge-cap",
            );
          }

          const fasciaMat = detailMaterial("fascia", decoration.fasciaColor, {
            roughness: 0.55,
          });
          const gutterMat = detailMaterial("gutter", decoration.gutterColor, {
            roughness: 0.4,
            metalness: 0.5,
            side: THREE.DoubleSide,
          });
          for (const eave of dressing.eaves) {
            const dx = eave.end[0] - eave.start[0];
            const dz = eave.end[2] - eave.start[2];
            const len = Math.hypot(dx, dz);
            if (len < 0.05) continue;
            const angle = Math.atan2(-dz, dx);
            const [ox, oz] = eave.outward;
            const mx = (eave.start[0] + eave.end[0]) / 2;
            const mz = (eave.start[2] + eave.end[2]) / 2;
            const y = eave.start[1];
            // Fascia board under the tile edge.
            const fascia = new THREE.BoxGeometry(
              len,
              FASCIA.depthM,
              FASCIA.thicknessM,
            );
            fascia.rotateY(angle);
            fascia.translate(
              mx + ox * (FASCIA.thicknessM / 2),
              y - FASCIA.depthM / 2 + 0.02,
              mz + oz * (FASCIA.thicknessM / 2),
            );
            add(fascia, fasciaMat, "roof-detail", "fascia");
            // A half-round gutter hung on the fascia, open to the sky.
            const gutter = new THREE.CylinderGeometry(
              GUTTER.radiusM,
              GUTTER.radiusM,
              len,
              hd ? 16 : 10,
              1,
              true,
              Math.PI / 2,
              Math.PI,
            );
            gutter.rotateZ(Math.PI / 2);
            gutter.rotateY(angle);
            const reach = FASCIA.thicknessM + GUTTER.radiusM;
            gutter.translate(mx + ox * reach, y - 0.06, mz + oz * reach);
            add(gutter, gutterMat, "roof-detail", "gutter");
          }

          if (dressing.soffits.length > 0) {
            const soffit = new THREE.BufferGeometry();
            soffit.setAttribute(
              "position",
              new THREE.Float32BufferAttribute(dressing.soffits, 3),
            );
            soffit.computeVertexNormals();
            add(
              soffit,
              detailMaterial("soffit", decoration.soffitColor, {
                roughness: decoration.soffitColor === 0xf6f4ef ? 0.85 : 0.74,
                side: THREE.DoubleSide,
              }),
              "roof-detail",
              "soffit",
            );
          }

          for (const verge of dressing.verges) {
            const len = Math.hypot(
              verge.end[0] - verge.start[0],
              verge.end[1] - verge.start[1],
              verge.end[2] - verge.start[2],
            );
            if (len < 0.05) continue;
            // The barge board: a plank on edge just under the verge tiles.
            const board = new THREE.BoxGeometry(0.03, len, FASCIA.depthM);
            const a: [number, number, number] = [
              verge.start[0],
              verge.start[1] - FASCIA.depthM / 2 + 0.02,
              verge.start[2],
            ];
            const b: [number, number, number] = [
              verge.end[0],
              verge.end[1] - FASCIA.depthM / 2 + 0.02,
              verge.end[2],
            ];
            // The board's face lies in the gable's plane: its thickness
            // runs across the verge in plan, its depth down the gable.
            const along = new THREE.Vector3(
              b[0] - a[0],
              b[1] - a[1],
              b[2] - a[2],
            ).normalize();
            const across = new THREE.Vector3(along.x, 0, along.z)
              .normalize()
              .cross(new THREE.Vector3(0, 1, 0))
              .normalize();
            const down = new THREE.Vector3().crossVectors(across, along);
            board.applyMatrix4(
              new THREE.Matrix4().makeBasis(across, along, down),
            );
            board.translate(
              (a[0] + b[0]) / 2,
              (a[1] + b[1]) / 2,
              (a[2] + b[2]) / 2,
            );
            add(board, fasciaMat, "roof-detail", "barge-board");
          }

          // Valley flashing: a strip of metal down each inside fold.
          for (const valley of dressing.valleys) {
            const len = Math.hypot(
              valley.end[0] - valley.start[0],
              valley.end[1] - valley.start[1],
              valley.end[2] - valley.start[2],
            );
            if (len < 0.05) continue;
            const strip = new THREE.BoxGeometry(0.3, len, 0.012);
            const along = new THREE.Vector3(
              valley.end[0] - valley.start[0],
              valley.end[1] - valley.start[1],
              valley.end[2] - valley.start[2],
            ).normalize();
            const across = new THREE.Vector3(along.x, 0, along.z)
              .normalize()
              .cross(new THREE.Vector3(0, 1, 0))
              .normalize();
            strip.applyMatrix4(
              new THREE.Matrix4().makeBasis(
                across,
                along,
                new THREE.Vector3().crossVectors(across, along),
              ),
            );
            strip.translate(
              (valley.start[0] + valley.end[0]) / 2,
              (valley.start[1] + valley.end[1]) / 2 + 0.012,
              (valley.start[2] + valley.end[2]) / 2,
            );
            add(strip, gutterMat, "roof-detail", "valley");
          }

          for (const pipe of dressing.downpipes) {
            // A swan neck from the gutter outlet back under the eaves to the
            // wall, then the pipe straight down the wall to the ground.
            const neckDrop = 0.35;
            const h = pipe.topY - neckDrop - pipe.bottomY;
            if (h < 0.3) continue;
            const radial = hd ? 14 : 8;
            const g = new THREE.CylinderGeometry(
              DOWNPIPE.radiusM,
              DOWNPIPE.radiusM,
              h,
              radial,
            );
            g.translate(pipe.x, pipe.bottomY + h / 2, pipe.z);
            add(g, gutterMat, "roof-detail", "downpipe");
            const from = new THREE.Vector3(
              pipe.outletX,
              pipe.topY,
              pipe.outletZ,
            );
            const to = new THREE.Vector3(pipe.x, pipe.topY - neckDrop, pipe.z);
            const neckLen = from.distanceTo(to);
            if (neckLen > 0.02) {
              const neck = new THREE.CylinderGeometry(
                DOWNPIPE.radiusM,
                DOWNPIPE.radiusM,
                neckLen + DOWNPIPE.radiusM,
                radial,
              );
              neck.applyQuaternion(
                new THREE.Quaternion().setFromUnitVectors(
                  new THREE.Vector3(0, 1, 0),
                  to.clone().sub(from).normalize(),
                ),
              );
              neck.translate(
                (from.x + to.x) / 2,
                (from.y + to.y) / 2,
                (from.z + to.z) / 2,
              );
              add(neck, gutterMat, "roof-detail", "downpipe");
            }
            // The shoe at the foot, turned out over the gully.
            const shoe = new THREE.CylinderGeometry(
              DOWNPIPE.radiusM * 1.15,
              DOWNPIPE.radiusM,
              0.18,
              hd ? 14 : 8,
            );
            shoe.rotateX(Math.PI / 3);
            shoe.translate(pipe.x, pipe.bottomY + 0.12, pipe.z);
            add(shoe, gutterMat, "roof-detail", "downpipe");
          }
        }

        for (const coping of dressing.copings) {
          const g = new THREE.BoxGeometry(coping.w, coping.h, coping.d);
          g.translate(
            coping.x + coping.w / 2,
            coping.y + coping.h / 2,
            coping.z + coping.d / 2,
          );
          add(
            g,
            detailMaterial("coping", decoration.accentColor, { roughness: 0.8 }),
            "roof-detail",
            "coping",
          );
        }

        if (
          finish === "render" &&
          decoration.exteriorLights &&
          dressing.eaves.length > 0
        ) {
          const ledMat = new THREE.MeshStandardMaterial({
            color: 0xfff3d4,
            emissive: 0xffd28a,
            emissiveIntensity: 1.85,
            roughness: 0.2,
          });
          materials.set("exterior-led", ledMat);
          let fixtureCount = 0;
          let lightCount = 0;
          for (const eave of dressing.eaves) {
            if (fixtureCount >= 12) break;
            const dx = eave.end[0] - eave.start[0];
            const dz = eave.end[2] - eave.start[2];
            const len = Math.hypot(dx, dz);
            if (len < 1.2) continue;
            const spots = Math.min(3, Math.max(1, Math.floor(len / 3.2)));
            const [ox, oz] = eave.outward;
            for (let i = 0; i < spots && fixtureCount < 12; i += 1) {
              const frac = (i + 1) / (spots + 1);
              const px = eave.start[0] + dx * frac - ox * 0.22;
              const py = eave.start[1] - 0.04;
              const pz = eave.start[2] + dz * frac - oz * 0.22;
              const bulbGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12);
              const bulb = new THREE.Mesh(bulbGeo, ledMat);
              bulb.position.set(px, py, pz);
              bulb.userData.kind = "exterior-light";
              scene.add(bulb);
              fixtureCount += 1;
              if (!softwareGl && lightCount < 4) {
                const warm = new THREE.PointLight(0xffdfb0, 0.85, 6.5, 2);
                warm.position.set(px, py - 0.12, pz);
                warm.userData.kind = "exterior-light";
                scene.add(warm);
                lightCount += 1;
              }
            }
          }
        }
      }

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

    // The compound round the house: boundary wall and gate, drive, walkway,
    // lawn, hedges, trees, garden lights and a pool where the garden takes one.
    if (compound && finish !== "lines") {
      const plain = finish === "white";
      const compoundMaterial = (
        kind: CompoundPiece["kind"],
      ): THREE.Material => {
        const key = `compound:${kind}`;
        const existing = materials.get(key);
        if (existing) return existing;
        const white = 0xeceae6;
        let material: THREE.Material;
        switch (kind) {
          case "pool-water":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xdfe6ea : 0x3aa9d1,
              roughness: 0.06,
              metalness: 0.15,
              transparent: true,
              opacity: 0.92,
              envMapIntensity: mood.envIntensity * 1.6,
            });
            break;
          case "lamp-head":
            material = new THREE.MeshStandardMaterial({
              color: 0xfff3d6,
              emissive: new THREE.Color(plain ? 0x000000 : 0xffd9a0),
              emissiveIntensity: plain ? 0 : 0.9,
              roughness: 0.3,
            });
            break;
          case "road":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xdcdcdc : 0xffffff,
              map: plain ? null : (textures?.asphalt.map ?? null),
              bumpMap: plain ? null : (textures?.asphalt.bumpMap ?? null),
              bumpScale: 0.01,
              roughness: 0.95,
            });
            break;
          case "kerb":
          case "street-apron":
            material = new THREE.MeshStandardMaterial({
              color: plain ? white : 0xd1cdc5,
              map: plain ? null : (textures?.concrete.map ?? null),
              roughness: 0.9,
            });
            break;
          case "flower-bed":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xd8d4cc : 0x4a3426,
              roughness: 1,
            });
            break;
          case "shrub":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xe2e4e0 : 0x355f2e,
              roughness: 0.95,
              flatShading: true,
            });
            break;
          case "flower":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xe8e6e2 : 0xd2557a,
              roughness: 0.85,
              flatShading: true,
            });
            break;
          case "car-body":
            material = new THREE.MeshPhysicalMaterial({
              color: plain ? 0xe0ded9 : design.car,
              roughness: plain ? 0.8 : 0.32,
              metalness: plain ? 0 : 0.55,
              clearcoat: plain ? 0 : 1,
              clearcoatRoughness: 0.08,
              envMapIntensity: mood.envIntensity * 1.2,
            });
            break;
          case "car-glass":
            material = new THREE.MeshPhysicalMaterial({
              color: plain ? 0xd5dadf : 0x1c2530,
              roughness: 0.05,
              metalness: 0.3,
              clearcoat: 1,
              envMapIntensity: mood.envIntensity * 1.5,
            });
            break;
          case "car-wheel":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xcfcac2 : 0x1b1c1e,
              roughness: 0.85,
            });
            break;
          case "lounger":
            material = new THREE.MeshStandardMaterial({
              color: plain ? white : 0xf4f1ea,
              roughness: 0.7,
            });
            break;
          case "pillar":
          case "pillar-cap":
            material = new THREE.MeshStandardMaterial({
              color: plain
                ? 0xdedbd5
                : kind === "pillar-cap"
                  ? design.accent
                  : design.fence,
              map: plain
                ? null
                : kind === "pillar"
                  ? (fenceMaps?.map ?? null)
                  : null,
              bumpMap: plain
                ? null
                : kind === "pillar"
                  ? (fenceMaps?.bumpMap ?? null)
                  : null,
              bumpScale: 0.03,
              roughness: 0.85,
            });
            break;
          case "gate":
          case "gate-slat":
          case "lamp-post":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xd5d3ce : design.frame,
              roughness: 0.38,
              metalness: plain ? 0 : 0.6,
            });
            break;
          case "driveway": {
            const maps = plain ? null : driveMaps;
            material = new THREE.MeshStandardMaterial({
              color: plain
                ? white
                : design.drive === "interlock"
                  ? 0xffffff
                  : design.paving,
              map: maps?.map ?? null,
              bumpMap: maps?.bumpMap ?? null,
              bumpScale: 0.025,
              roughness: 0.9,
            });
            break;
          }
          case "walkway":
          case "pool-deck":
            material = new THREE.MeshStandardMaterial({
              color: plain ? white : design.paving,
              map: plain ? null : (textures?.paving.map ?? null),
              bumpMap: plain ? null : (textures?.paving.bumpMap ?? null),
              bumpScale: 0.02,
              roughness: 0.9,
            });
            break;
          case "boundary-wall":
            material = new THREE.MeshStandardMaterial({
              color: plain ? white : design.fence,
              map: plain ? null : (fenceMaps?.map ?? null),
              bumpMap: plain ? null : (fenceMaps?.bumpMap ?? null),
              bumpScale: design.fenceMaterial === "plaster" ? 0.016 : 0.04,
              roughness: 0.9,
            });
            break;
          case "coping":
          case "pier":
          case "accent-band":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xdedbd5 : design.accent,
              roughness: 0.7,
            });
            break;
          case "lawn":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xe4e6e2 : 0x8fb36f,
              map: plain ? null : (textures?.lawn.map ?? null),
              roughness: 0.97,
            });
            break;
          case "hedge":
          case "tree-crown":
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xe2e4e0 : kind === "hedge" ? 0x3f6b35 : 0x4d7f3c,
              roughness: 0.95,
              flatShading: true,
            });
            break;
          case "tree-trunk":
          default:
            material = new THREE.MeshStandardMaterial({
              color: plain ? 0xd8d4cc : 0x6b4a33,
              roughness: 0.9,
            });
        }
        materials.set(key, material);
        return material;
      };
      const fenceMaps: SurfaceMaps | null =
        claddingMaps(design.fenceMaterial) ?? textures?.plaster ?? null;
      const fenceTile: TileSize =
        design.fenceMaterial === "plaster"
          ? TILE_SIZES.plaster
          : TILE_SIZES[design.fenceMaterial];
      const driveMaps: SurfaceMaps | null =
        design.drive === "interlock"
          ? (textures?.interlock ?? null)
          : design.drive === "paving"
            ? (textures?.paving ?? null)
            : (textures?.concrete ?? null);
      const driveTile: TileSize =
        design.drive === "interlock"
          ? TILE_SIZES.interlock
          : design.drive === "paving"
            ? TILE_SIZES.paving
            : TILE_SIZES.plaster;
      const pieceTile = (kind: CompoundPiece["kind"]): TileSize | null => {
        if (plain) return null;
        switch (kind) {
          case "boundary-wall":
          case "pillar":
            return fenceTile;
          case "driveway":
            return driveTile;
          case "walkway":
          case "pool-deck":
            return TILE_SIZES.paving;
          case "road":
            return TILE_SIZES.asphalt;
          case "kerb":
          case "street-apron":
            return TILE_SIZES.plaster;
          default:
            return null;
        }
      };
      // Trees are modelled plants (tree-models.ts): the compound's trunk piece
      // says where one stands and how tall its trunk is; its crown pieces are
      // the old primitive stand-ins and are not drawn.
      const treeMaterials = () => {
        const existing = materials.get("compound:tree-foliage");
        if (existing)
          return {
            foliage: existing,
            bark: materials.get("compound:tree-bark")!,
            fruit: materials.get("compound:tree-fruit")!,
          };
        const foliage = new THREE.MeshStandardMaterial({
          color: plain ? 0xe2e4e0 : 0xffffff,
          vertexColors: !plain,
          roughness: 0.92,
          side: THREE.DoubleSide,
        });
        const bark = new THREE.MeshStandardMaterial({
          color: plain
            ? 0xd8d4cc
            : design.tree === "palm"
              ? 0x8a7a62
              : 0x5e4330,
          roughness: 0.95,
        });
        const fruit = new THREE.MeshStandardMaterial({
          color: plain ? 0xdcd9d2 : 0x6b7a2e,
          roughness: 0.7,
        });
        materials.set("compound:tree-foliage", foliage);
        materials.set("compound:tree-bark", bark);
        materials.set("compound:tree-fruit", fruit);
        return { foliage, bark, fruit };
      };
      for (const piece of compound.pieces) {
        if (piece.kind === "tree-crown") continue;
        if (piece.kind === "tree-trunk") {
          const model = buildTree(design.tree, {
            seed: seedAt(piece.x, piece.z),
            trunkM: piece.h,
            hd,
          });
          const mats = treeMaterials();
          const parts: [THREE.BufferGeometry | null, THREE.Material, string][] =
            [
              [model.bark, mats.bark, "tree-trunk"],
              [model.foliage, mats.foliage, "tree-crown"],
              [model.fruit, mats.fruit, "tree-fruit"],
            ];
          for (const [geometry, material, part] of parts) {
            if (!geometry) continue;
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(piece.x, piece.y, piece.z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.kind = "compound";
            mesh.userData.part = part;
            mesh.userData.species = model.species;
            mesh.userData.leafUnits = model.leafUnits;
            mesh.userData.leafBlades = model.leafBlades;
            scene.add(mesh);
          }
          continue;
        }
        let geometry: THREE.BufferGeometry;
        let position: [number, number, number];
        if (piece.shape === "box") {
          geometry = new THREE.BoxGeometry(piece.w, piece.h, piece.d);
          const tile = pieceTile(piece.kind);
          if (tile) tileUvs(geometry, piece, tile);
          position = [
            piece.x + piece.w / 2,
            piece.y + piece.h / 2,
            piece.z + piece.d / 2,
          ];
        } else {
          geometry =
            piece.shape === "cylinder"
              ? new THREE.CylinderGeometry(
                  piece.w / 2,
                  piece.w / 2,
                  piece.h,
                  hd ? 28 : 14,
                )
              : piece.shape === "cone"
                ? new THREE.ConeGeometry(piece.w / 2, piece.h, hd ? 24 : 14)
                : new THREE.SphereGeometry(0.5, hd ? 28 : 18, hd ? 18 : 12);
          if (piece.shape === "sphere")
            geometry.scale(piece.w, piece.h, piece.w);
          position = [piece.x, piece.y + piece.h / 2, piece.z];
        }
        const mesh = new THREE.Mesh(geometry, compoundMaterial(piece.kind));
        mesh.position.set(...position);
        if (piece.rot)
          mesh.rotation.set(piece.rot[0], piece.rot[1], piece.rot[2]);
        const flat =
          piece.kind === "lawn" ||
          piece.kind === "driveway" ||
          piece.kind === "walkway" ||
          piece.kind === "pool-deck" ||
          piece.kind === "pool-water" ||
          piece.kind === "road" ||
          piece.kind === "street-apron";
        mesh.castShadow = !flat;
        mesh.receiveShadow = true;
        mesh.userData.kind = "compound";
        mesh.userData.part = piece.kind;
        if (STREET_KINDS.has(piece.kind)) mesh.userData.street = true;
        scene.add(mesh);
      }
    }

    // HD post-processing: a multisampled half-float target, ambient occlusion
    // and the tone-mapped output. Any device or browser that cannot build
    // the chain draws directly, exactly as Standard does.
    let composer: EffectComposer | null = null;
    if (
      quality.ambientOcclusion &&
      finish !== "lines" &&
      typeof (renderer as { getRenderTarget?: unknown }).getRenderTarget ===
        "function"
    ) {
      try {
        const target = new THREE.WebGLRenderTarget(
          width * quality.pixelRatio,
          height * quality.pixelRatio,
          { type: THREE.HalfFloatType, samples: quality.samples },
        );
        composer = new EffectComposer(renderer, target);
        composer.setPixelRatio(quality.pixelRatio);
        composer.setSize(width, height);
        composer.addPass(new RenderPass(scene, camera));
        const ao = new GTAOPass(scene, camera, width, height);
        ao.updateGtaoMaterial({
          radius: Math.max(0.35, Math.min(span * 0.05, 1.2)),
          distanceExponent: 1.6,
          thickness: 1.5,
          scale: 1.15,
          samples: 16,
        });
        ao.updatePdMaterial({
          lumaPhi: 10,
          depthPhi: 2,
          normalPhi: 3,
          radius: 6,
        });
        ao.blendIntensity = finish === "white" ? 1 : 0.85;
        composer.addPass(ao);
        composer.addPass(new OutputPass());
      } catch {
        composer?.dispose();
        composer = null;
      }
    }
    composerRef.current = composer;

    // Follow the panel's size: without this a window resize or a sidebar
    // opening left the picture stretched or cropped.
    const fit = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      composer?.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dirty = true;
    };
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    resizeObserver?.observe(mount);
    if (!resizeObserver) window.addEventListener("resize", fit);

    // Draw only when the picture would change: the first frame, a resize, or
    // the camera moving (a drag, a zoom, or damping settling after one). The
    // scene itself is rebuilt by this effect, never mutated under the loop, so
    // a still view needs no new frame. Redrawing every frame kept a phone's
    // GPU busy for nothing, and on a software renderer (about 2.5 s a frame on
    // a phone-sized panel) it froze the page: taps waited behind each frame.
    let frame = 0;
    let dirty = true;
    const markDirty = () => {
      dirty = true;
    };
    controls.addEventListener?.("change", markDirty);
    const render = () => {
      const moved = controls.update() === true;
      if (dirty || moved) {
        dirty = false;
        if (composer) composer.render();
        else renderer.render(scene, camera);
      }
      frame = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(frame);
      controls.removeEventListener?.("change", markDirty);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", fit);
      controls.dispose();
      composer?.dispose();
      composerRef.current = null;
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
      extraDisposables.forEach((item) => item.dispose());
      textures?.dispose();
      environment?.dispose();
      pmrem?.dispose();
      sun.shadow.map?.dispose();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      if (canvas.parentNode === mount) {
        mount.removeChild(canvas);
      }
    };
  }, [
    shell,
    shown,
    finish,
    lighting,
    view,
    resetCount,
    mode,
    roofShown,
    roofModel,
    roof.overhangMm,
    compound,
    design,
    decoration,
    hd,
  ]);

  /**
   * Download the view. HD draws a 4K picture (3840 px on the long side) for
   * the file and puts the panel back as it was; Standard saves what the
   * panel shows at its own density.
   */
  const saveImage = () => {
    const renderer = rendererRef.current;
    const canvas = renderer?.domElement;
    if (!renderer || !canvas) return;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const mount = mountRef.current;
    const panel = {
      width: mount?.clientWidth || canvas.clientWidth || 640,
      height: mount?.clientHeight || canvas.clientHeight || 360,
    };
    const ratio =
      typeof renderer.getPixelRatio === "function"
        ? renderer.getPixelRatio()
        : 1;
    const size = saveImageSize(panel, hd, ratio);
    const composer = composerRef.current;
    const draw = () => {
      if (!scene || !camera) return;
      try {
        if (composer) composer.render();
        else renderer.render(scene, camera);
      } catch {
        // Proceed with the existing buffer if render throws in a mock.
      }
    };
    let url: string | null = null;
    const resized = hd && scene !== null && camera !== null;
    try {
      if (resized) {
        renderer.setPixelRatio?.(1);
        renderer.setSize(size.width, size.height, false);
        composer?.setPixelRatio(1);
        composer?.setSize(size.width, size.height);
      }
      draw();
      url = canvas.toDataURL("image/png");
    } catch {
      url = null;
    } finally {
      if (resized) {
        renderer.setPixelRatio?.(ratio);
        renderer.setSize(panel.width, panel.height, false);
        composer?.setPixelRatio(ratio);
        composer?.setSize(panel.width, panel.height);
        draw();
      }
    }
    if (!url) return;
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
            aria-pressed={storedStyle === option.key}
            onClick={() => {
              setRoof({ style: option.key });
              // Choosing a roof is asking to see it.
              if (option.key !== "none") setCutaway(false);
            }}
            className={segmentClass(storedStyle === option.key)}
          >
            {t(option.label)}
          </button>
        ))}
      </div>
      {storedStyle !== "flat" && storedStyle !== "none" && (
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          {t("Roof pitch")}
          <input
            type="range"
            min={ROOF_PITCH_MIN}
            max={ROOF_PITCH_MAX}
            step={1}
            value={roof.pitchDeg}
            onChange={(event) =>
              setRoof({ pitchDeg: Number(event.target.value) })
            }
            className="w-24 accent-primary"
          />
          <span className="tabular-nums text-foreground">{roof.pitchDeg}°</span>
        </label>
      )}
    </div>
  );

  const designControls = shell.boxes.length > 0 &&
    failure === null &&
    mode === "3d" && (
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("Design style")}
          className="inline-flex flex-wrap rounded-lg bg-muted p-0.5"
        >
          {DESIGN_STYLES.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={designKey === option.key}
              title={t(option.summary)}
              onClick={() => updateDecoration(applyPresetDecoration(option.key))}
              className={segmentClass(designKey === option.key)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={compoundOn}
          onClick={() => setCompoundOn((on) => !on)}
          title={t(
            "Show the house in a sample compound: boundary wall, gate, drive, garden and lights",
          )}
          className={`rounded-lg px-2 py-1 text-xs font-medium ${
            compoundOn
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {t("Compound")}
        </button>
        <button
          type="button"
          data-testid="toggle-building-decorator"
          aria-pressed={decoratorOpen}
          aria-expanded={decoratorOpen}
          onClick={() => setDecoratorOpen((open) => !open)}
          title={t(
            "Customize walls, cladding, roof, fascia, gutters, soffits, windows, doors, railings, floors, site and lights",
          )}
          className={`rounded-lg px-2 py-1 text-xs font-medium ${
            decoratorOpen
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {t("Decorate building")}
        </button>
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
        {finish === "render" && (
          <div
            role="group"
            aria-label={t("Lighting")}
            className="inline-flex rounded-lg bg-muted p-0.5"
          >
            {LIGHTING_MOODS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={lighting === option.key}
                onClick={() => setLighting(option.key)}
                className={segmentClass(lighting === option.key)}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        )}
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
          aria-pressed={hd}
          onClick={() => setHd((on) => !on)}
          title={t(
            "HD draws at your screen's full sharpness with soft contact shadows and saves a 4K image. Turn it off on a slow device.",
          )}
          className={`rounded-lg px-2 py-1 text-xs font-medium ${
            hd
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {t("HD")}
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
      {designControls}
      {decoratorOpen &&
        shell.boxes.length > 0 &&
        failure === null &&
        mode === "3d" && (
          <BuildingDecoratorPanel
            decoration={decoration}
            onChange={updateDecoration}
            onReset={() =>
              updateDecoration(applyPresetDecoration(decoration.presetKey))
            }
          />
        )}
      {mode === "2d" && shell.boxes.length > 0 && (
        <PlanElevations2D document={document} roof={roofModel} />
      )}
      <div
        ref={mountRef}
        hidden={mode !== "3d"}
        role={failure ? undefined : "img"}
        aria-label={
          failure
            ? undefined
            : t(
                "Three-dimensional shell of the drawn plan, built from the rooms and openings on the board",
              )
        }
        className="relative h-[420px] w-full overflow-hidden rounded-xl border border-border bg-[#e6edf4] shadow-inner dark:border-white/10 sm:h-[480px]"
      >
        {shell.boxes.length === 0 && (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {t("Add a room to see it in 3D.")}
          </p>
        )}
        {failure === "webgl-unavailable" && (
          <p
            role="alert"
            className="absolute inset-0 z-10 flex items-center justify-center bg-[#e6edf4]/95 px-4 text-center text-sm text-muted-foreground dark:bg-slate-900/95"
          >
            {t(
              "This browser cannot show the 3D shell. The drawing and its measurements are unchanged.",
            )}
          </p>
        )}
        {failure === "webgl-context-lost" && (
          <div
            role="alert"
            data-testid="webgl-context-lost"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#e6edf4]/95 px-4 text-center text-sm text-muted-foreground dark:bg-slate-900/95"
          >
            <p>
              {t(
                "3D graphics context was interrupted. Your drawing and measurements are safe.",
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setFailure(null);
                setResetCount((count) => count + 1);
              }}
              className="rounded-md border border-border bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("Reload 3D view")}
            </button>
          </div>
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
          "Massing only: no foundation, roof structure or members are modelled here; Live Cost reflects your chosen roof style, pitch, and overhang.",
        )}
        {compound && mode === "3d" && finish !== "lines" && (
          <>
            {" "}
            {compound.site.fromPlot
              ? t("The compound is drawn on your plot.")
              : t(
                  "The compound is a sample yard; set a plot to draw it on your land.",
                )}{" "}
            {t(
              "Design style and compound are a visual sample only: they are not priced or added to the takeoff.",
            )}
          </>
        )}
      </p>
    </div>
  );
}
