/**
 * The drawn plan, rendered as a solid shell.
 *
 * Thin React shell around lib/plans/preset-shell-scene.ts: the slabs, walls and
 * lintels are built and tested headless there, and this component owns only the
 * WebGL renderer, the camera and the orbit controls.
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

import { useLanguage } from "@/lib/i18n";
import type { PresetDocument } from "@/lib/plans/preset-document";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";

interface PresetShell3DProps {
  document: PresetDocument;
  marketCode?: string | null;
  className?: string;
}

const COLOURS = {
  slab: 0x9aa4b2,
  wall: 0xe2e8f0,
  lintel: 0xcbd5e1,
};

export default function PresetShell3D({
  document,
  marketCode,
  className,
}: PresetShell3DProps) {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const shell = useMemo(
    () => buildPresetShell(document, marketCode),
    [document, marketCode],
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || shell.boxes.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailure("webgl-unavailable");
      return;
    }

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = null;

    const span = Math.max(shell.bounds.widthM, shell.bounds.depthM, 3);
    const camera = new THREE.PerspectiveCamera(
      45,
      width / height,
      0.1,
      span * 20,
    );
    camera.position.set(span * 1.1, span * 1.0, span * 1.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(
      shell.bounds.widthM / 2,
      shell.bounds.heightM / 2,
      0 - shell.bounds.depthM / 2,
    );

    scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(span, span * 2, span);
    scene.add(sun);

    const materials = {
      slab: new THREE.MeshLambertMaterial({ color: COLOURS.slab }),
      wall: new THREE.MeshLambertMaterial({ color: COLOURS.wall }),
      lintel: new THREE.MeshLambertMaterial({ color: COLOURS.lintel }),
      // One edge material for every box, released with the others on
      // cleanup. A new one per box was never disposed, so each rebuild of the
      // model left its edge materials behind on the graphics card.
      edge: new THREE.LineBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.5,
      }),
    };

    // The drawing's y runs down the page; the model's z runs away from the
    // camera, so a room's y becomes -z and the plan is not mirrored.
    for (const box of shell.boxes) {
      const geometry = new THREE.BoxGeometry(box.w, box.h, box.d);
      const mesh = new THREE.Mesh(geometry, materials[box.kind]);
      mesh.position.set(
        box.x + box.w / 2,
        box.y + box.h / 2,
        -(box.z + box.d / 2),
      );
      // A turned room's walls are turned with it. The drawing's y is the
      // model's -z, so a clockwise plan angle is a clockwise turn here too.
      if (box.rotY) mesh.rotation.y = (box.rotY * Math.PI) / 180;
      scene.add(mesh);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        materials.edge,
      );
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      scene.add(edges);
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
      Object.values(materials).forEach((material) => material.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [shell]);

  const { summary } = shell;

  return (
    <div className={className}>
      <div
        ref={mountRef}
        role="img"
        aria-label={t(
          "Three-dimensional shell of the drawn plan, built from the rooms and openings on the board",
        )}
        className="h-[320px] w-full overflow-hidden rounded-xl border border-border bg-muted/30 dark:border-white/10"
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
        {summary.openings} {t("openings")}, {summary.floorAreaM2.toFixed(1)} m²,{" "}
        {summary.externalThicknessMm} mm {t("outer wall")} /{" "}
        {summary.internalThicknessMm} mm {t("partitions")}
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
        {t("Rooms only: no foundation, structure or roof is modelled.")}
      </p>
    </div>
  );
}
