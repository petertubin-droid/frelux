/**
 * The roof model, rendered in 3D.
 *
 * Thin React shell around lib/roof/roof-model-scene.ts: the walls, roof planes,
 * ridge and hips are built and tested headless there, and this component owns
 * only the WebGL renderer, camera and orbit controls. The caption prints the
 * area of the drawn roof surface so it can be read against the takeoff.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import {
  buildRoofScene,
  triangleListArea,
  type RoofSceneInput,
} from "@/lib/roof/roof-model-scene";
import { useLanguage } from "@/lib/i18n";

function meshFrom(list: number[], material: THREE.Material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(list, 3),
  );
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export default function RoofModel3D({
  input,
  className,
}: {
  input: RoofSceneInput;
  className?: string;
}) {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const model = useMemo(
    () => buildRoofScene(input),
    // Rebuild only when a dimension changes, not on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      input.lengthM,
      input.widthM,
      input.overhangM,
      input.pitchDeg,
      input.roofType,
      input.eaveHeightM,
    ],
  );
  const drawnArea = useMemo(() => triangleListArea(model.roof), [model]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError(
        "This browser has no WebGL support, so the 3D view cannot be drawn. The roof quantities are unaffected.",
      );
      return;
    }
    setWebglError(null);

    const width = Math.max(mount.clientWidth, 1);
    const height = Math.max(mount.clientHeight, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1115);
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(1, 2, 1.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(-1.5, 1, -1);
    scene.add(fill);

    const group = new THREE.Group();
    group.add(
      meshFrom(
        model.roof,
        new THREE.MeshStandardMaterial({
          color: 0xb4532a,
          roughness: 0.6,
          metalness: 0.2,
          side: THREE.DoubleSide,
        }),
      ),
    );
    group.add(
      meshFrom(
        model.walls,
        new THREE.MeshStandardMaterial({
          color: 0xd9d4c7,
          roughness: 0.9,
          side: THREE.DoubleSide,
        }),
      ),
    );
    if (model.lines.length > 0) {
      const lineGeometry = new THREE.BufferGeometry();
      lineGeometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(model.lines, 3),
      );
      group.add(
        new THREE.LineSegments(
          lineGeometry,
          new THREE.LineBasicMaterial({ color: 0xffe08a }),
        ),
      );
    }
    const grid = new THREE.GridHelper(
      Math.ceil(model.extentM * 2),
      Math.ceil(model.extentM * 2),
      0x3a3f4b,
      0x252a33,
    );
    group.add(grid);
    scene.add(group);

    const center = new THREE.Vector3(0, model.ridgeHeightM / 2, 0);
    const distance = model.extentM * 2.2 + 4;
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 5000);
    camera.position.set(distance * 0.75, distance * 0.55, distance * 0.75);
    camera.lookAt(center);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(center);
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.minDistance = 1;
    controls.maxDistance = distance * 4;
    controls.update();

    const render = () => renderer.render(scene, camera);
    controls.addEventListener("change", render);
    render();

    const onResize = () => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      render();
    };
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    observer?.observe(mount);

    return () => {
      observer?.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      scene.remove(group);
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const material = mesh.material as
          | THREE.Material
          | THREE.Material[]
          | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose?.();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount)
        mount.removeChild(renderer.domElement);
    };
  }, [model]);

  return (
    <figure className={className}>
      <div
        ref={mountRef}
        className="h-72 w-full overflow-hidden rounded-xl bg-[#0f1115] sm:h-96"
        role="img"
        aria-label={t("3D roof model, drag to orbit")}
      >
        {webglError && (
          <p className="p-4 text-sm text-muted-foreground">{t(webglError)}</p>
        )}
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        {t("Drag to orbit, scroll to zoom.")}{" "}
        {t("Roof surface drawn")}: {drawnArea.toFixed(2)} m² ·{" "}
        {t("ridge")} {model.ridgeHeightM.toFixed(2)} m {t("above ground")}
      </figcaption>
    </figure>
  );
}
