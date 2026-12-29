import { phoneLiftMs, visitorIdle } from "./visitor-idle";
import { Suspense, useLayoutEffect, useEffect, useMemo, useRef, type RefObject } from "react";
import { useViewer } from "@pascal-app/viewer";
import { RoundedBox, useGLTF, useTexture } from "@react-three/drei";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import {
  AnimationMixer,
  CanvasTexture,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
} from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import modelUrl from "./assets/visitor/visitor.glb?url";

import type { VisitorAppearance } from "../lib/planning-plan/visitor-appearance";
import { visitorMaterial } from "./visitor-materials";
import garmentMask from "./assets/visitor/garments.png?url";
import scalpMask from "./assets/visitor/scalp.png?url";

function shadowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(34,29,25,.65)");
  gradient.addColorStop(0.4, "rgba(34,29,25,.38)");
  gradient.addColorStop(1, "rgba(34,29,25,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

type VisitorProps = {
  root: RefObject<Group | null>;
  lastInput: RefObject<number>;
  busy: () => boolean;
  appearance: VisitorAppearance;
};
function Visitor({ root, lastInput, busy, appearance }: VisitorProps) {
  const asset = useGLTF(modelUrl);
  const [garments, scalp] = useTexture([garmentMask, scalpMask]);
  garments.flipY = scalp.flipY = false;
  const scale = appearance.height / 100 / 1.742199012;
  const clipSpeed = (1.4560546875 / 1.2) * scale;
  useEffect(() => {
    const { showZones } = useViewer.getState();
    useViewer.setState({ showZones: false });
    return () => {
      useViewer.setState({ showZones });
    };
  }, []);
  const invalidate = useThree((s) => s.invalidate);
  const lift = useRef<Group>(null);
  const raised = useRef<(() => void) | null>(null);
  const drawStart = useRef<number | null>(null);
  const contacts = useRef<(Mesh | null)[]>([]);
  const shadow = useMemo(shadowMap, []);
  const rig = useMemo(() => {
    const scene = clone(asset.scene);
    const materials = new Map<MeshStandardMaterial, ReturnType<typeof visitorMaterial>>();
    function dress(source: MeshStandardMaterial) {
      let entry = materials.get(source);
      if (!entry) {
        entry = visitorMaterial(source, garments, scalp);
        materials.set(source, entry);
      }
      return entry.material;
    }
    scene.traverse(node => {
      if (node instanceof Mesh) node.material = Array.isArray(node.material)
        ? node.material.map(dress) : dress(node.material);
    });
    scene.updateMatrixWorld(true);
    const soles: { mesh: SkinnedMesh; index: number; foot: number }[] = [];
    const vertex = new Vector3();
    scene.traverse((node) => {
      if (!(node instanceof SkinnedMesh)) return;
      node.frustumCulled = false;
      // Only shoe vertices can be the point of support. Keep the two shoes separate.
      for (let i = 0; i < node.geometry.attributes.position.count; i++) {
        node.getVertexPosition(i, vertex).applyMatrix4(node.matrixWorld);
        if (vertex.y < 0.09)
          soles.push({ mesh: node, index: i, foot: vertex.x < 0 ? 0 : 1 });
      }
    });
    const mixer = new AnimationMixer(scene);
    const idle = mixer.clipAction(
      asset.animations.find((a) => a.name === "idle")!,
    );
    const walk = mixer.clipAction(
      asset.animations.find((a) => a.name === "walk")!,
    );
    return { scene, materials, soles, mixer, idle, walk, gesture: visitorIdle(scene) };
  }, [asset, garments, scalp]);
  useLayoutEffect(() => {
    rig.materials.forEach(entry => entry.update(appearance));
    invalidate();
  }, [rig, appearance, invalidate]);
  useEffect(() => () => {
    rig.materials.forEach(entry => entry.dispose());
  }, [rig]);
  const gait = useRef({
    last: new Vector3(),
    init: false,
    weight: 0,
    heading: 0,
  });
  const scratch = useMemo(
    () => ({
      p: new Vector3(),
      left: new Vector3(),
      right: new Vector3(),
      toLocal: new Matrix4(),
    }),
    [],
  );
  useEffect(() => {
    rig.idle.reset().play();
    rig.walk.reset().play().setEffectiveWeight(0);
    invalidate();
    return () => {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.scene);
    };
  }, [rig, invalidate]);
  const activeGesture = useRef(false),
    gestureStart = useRef(0);
  useEffect(() => {
    const idleDelay = 30_000;
    lastInput.current = performance.now();
    const controller = new AbortController();
    const drawPhone = (e: Event) => {
      raised.current = (e as CustomEvent).detail.ready;
      activeGesture.current = false;
      drawStart.current = performance.now();
      rig.gesture.takePhone(drawStart.current);
      invalidate();
    };
    window.addEventListener("roomdesign:take-phone", drawPhone, {
      signal: controller.signal,
    });
    let timer: number;
    function interrupt() {
      lastInput.current = performance.now();
      if (activeGesture.current) {
        rig.gesture.stop();
        activeGesture.current = false;
        invalidate();
      }
    }
    function check() {
      const now = performance.now();
      if (document.hidden || busy() || useViewer.getState().inputDragging)
        interrupt();
      const remaining = idleDelay - (now - lastInput.current);
      if (remaining > 0) {
        timer = window.setTimeout(check, remaining);
        return;
      }
      gestureStart.current = now;
      rig.gesture.start(now);
      activeGesture.current = true;
      invalidate();
      lastInput.current = now;
      timer = window.setTimeout(check, idleDelay);
    }
    const sources =
      window.parent !== window &&
      new URLSearchParams(location.search).get("parentOrigin") ===
        location.origin
        ? [window, window.parent]
        : [window];
    for (const source of sources)
      for (const type of [
        "pointerdown",
        "pointermove",
        "pointerup",
        "wheel",
        "keydown",
        "keyup",
        "input",
        "click",
        "blur",
        "focus",
      ])
        source.addEventListener(type, interrupt, {
          capture: true,
          passive: true,
          signal: controller.signal,
        });
    for (const type of [
      "roomdesign:wall-finish-command",
      "roomdesign:walk-control",
      "roomdesign:walk-key",
    ])
      window.addEventListener(type, interrupt, { signal: controller.signal });
    document.addEventListener("visibilitychange", interrupt, {
      signal: controller.signal,
    });
    timer = window.setTimeout(check, idleDelay);
    return () => {
      clearTimeout(timer);
      controller.abort();
      rig.gesture.stop();
      activeGesture.current = false;
    };
  }, [rig, lastInput, busy, invalidate]);
  useEffect(() => () => shadow.dispose(), [shadow]);
  useFrame((_, delta) => {
    const host = root.current,
      body = lift.current;
    if (!host || !body) return;
    const state = gait.current,
      dt = Math.min(delta, 0.04);
    const dx = state.init ? host.position.x - state.last.x : 0,
      dz = state.init ? host.position.z - state.last.z : 0;
    const distance = Math.hypot(dx, dz);
    state.last.copy(host.position);
    state.init = true;
    const moving = distance > 0.00005;
    const target = moving ? 1 : 0;
    state.weight += (target - state.weight) * Math.min(1, dt * 16);
    if (Math.abs(target - state.weight) < 0.005) state.weight = target;
    // Play in-place steps by actual ground distance, including keyboard, wheel and on-screen controls.
    const forward = -(
      dx * Math.sin(host.rotation.y) +
      dz * Math.cos(host.rotation.y)
    );
    const reverse = forward < -distance * 0.45;
    if (moving) {
      const heading =
        Math.atan2(dx, dz) - host.rotation.y + (reverse ? Math.PI : 0);
      const neutralHeading = Math.PI;
      const offset = Math.atan2(
        Math.sin(heading - neutralHeading),
        Math.cos(heading - neutralHeading),
      );
      state.heading += (offset - state.heading) * Math.min(1, dt * 12);
    } else state.heading *= Math.max(0, 1 - dt * 12);
    body.rotation.y = Math.PI + state.heading;
    rig.walk.setEffectiveWeight(state.weight);
    rig.idle.setEffectiveWeight(1 - state.weight);
    rig.walk.timeScale = moving
      ? ((reverse ? -1 : 1) * distance) / (Math.max(dt, 0.001) * clipSpeed)
      : 0;
    rig.gesture.restore();
    rig.mixer.update(dt);
    const now = performance.now();
    if (
      activeGesture.current &&
      (moving || busy() || lastInput.current > gestureStart.current)
    ) {
      rig.gesture.stop();
      activeGesture.current = false;
    }
    const animating = rig.gesture.animate(now);
    if (drawStart.current !== null) {
      if (raised.current && now - drawStart.current >= phoneLiftMs + 100) {
        const done = raised.current;
        raised.current = null;
        requestAnimationFrame(done);
      }
      invalidate();
    } else if (activeGesture.current) {
      activeGesture.current = animating;
      if (activeGesture.current) invalidate();
    }
    body.position.y = 0;
    host.updateWorldMatrix(true, false);
    body.updateMatrixWorld(true); // Refresh bone transforms and the skinned meshes' inverse bind matrices.
    scratch.toLocal.copy(host.matrixWorld).invert();
    const feet = [scratch.left, scratch.right];
    for (const foot of feet) foot.set(0, Infinity, 0);
    for (const sample of rig.soles) {
      sample.mesh
        .getVertexPosition(sample.index, scratch.p)
        .applyMatrix4(sample.mesh.matrixWorld);
      scratch.p.applyMatrix4(scratch.toLocal);
      const foot = feet[sample.foot];
      if (scratch.p.y < foot.y) foot.copy(scratch.p);
    }
    const lowest = Math.min(feet[0].y, feet[1].y);
    if (Number.isFinite(lowest)) {
      body.position.y = -lowest;
      feet.forEach((foot, i) => {
        const patch = contacts.current[i];
        if (!patch) return;
        patch.position.set(foot.x, 0.0015, foot.z);
        (patch.material as MeshBasicMaterial).opacity = Math.max(
          0.12,
          0.72 - (foot.y - lowest) * 4,
        );
      });
    }
    if (state.weight !== target || (Math.abs(state.heading) > 0.001 && !moving))
      invalidate();
  });
  return (
    <>
      {createPortal(
        <group
          name="Телефон"
          rotation={[Math.PI, 0, -Math.PI / 2]}
        >
          <RoundedBox args={[0.074, 0.154, 0.009]} radius={0.003} smoothness={2}>
            <meshStandardMaterial color="#252c30" roughness={0.42} />
          </RoundedBox>
          <mesh position-z={0.005}>
            <planeGeometry args={[0.067, 0.14]} />
            <meshBasicMaterial color="#98aaa3" />
          </mesh>
          <mesh position={[-0.023, 0.055, -0.006]}>
            <boxGeometry args={[0.023, 0.032, 0.005]} />
            <meshStandardMaterial color="#41464c" />
          </mesh>
        </group>,
        rig.gesture.phoneMount,
      )}
      <group ref={lift}>
        <primitive object={rig.scene} scale={scale} dispose={null} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} renderOrder={12}>
        <planeGeometry args={[0.72, 0.56]} />
        <meshBasicMaterial
          map={shadow}
          transparent
          depthWrite={false}
          opacity={0.33}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
      {[0, 1].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            contacts.current[i] = m;
          }}
          rotation-x={-Math.PI / 2}
          renderOrder={13}
        >
          <planeGeometry args={[0.19, 0.3]} />
          <meshBasicMaterial
            map={shadow}
            transparent
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-3}
          />
        </mesh>
      ))}
    </>
  );
}
export function WalkAvatar(props: VisitorProps) {
  return (
    <group ref={props.root} name="Посетительница">
      <Suspense fallback={null}>
        <Visitor {...props} />
      </Suspense>
    </group>
  );
}
