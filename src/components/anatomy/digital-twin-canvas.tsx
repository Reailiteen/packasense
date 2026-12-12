"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  GizmoHelper,
  GizmoViewport,
  Grid,
  Html,
  Line,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
  TransformControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  componentDimensions,
  millimetersToScene,
  sceneToMillimeters,
  type TwinComponent,
  type TwinFinding,
  type TwinLayerId,
  type TwinMeasurement,
  type TwinSnapshot,
  type Vec3,
} from "@/lib/digital-twin";
import { GeometryMesh, geometryOpacity, layerColor } from "@/components/anatomy/geometry-mesh";

export type ViewMode = "assembly" | "exploded" | "section" | "xray" | "layers" | "isolate";
export type SectionState = { axis: "x" | "y" | "z"; positionMm: number; reverse: boolean };
export type CameraCommand = { serial: number; kind: "fit" | "front" | "back" | "left" | "right" | "top" | "bottom" | "isometric" | "focus"; focus?: string };
export type ExplosionKind = "assembly" | "component";
export type MeasurementSnap = "surface" | "center" | "corner";
export type SharedCamera = { source: string; position: Vec3; target: Vec3; zoom: number };

export type DigitalTwinCanvasProps = {
  snapshot: TwinSnapshot;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  viewMode: ViewMode;
  explosion: number;
  explosionKind: ExplosionKind;
  section: SectionState;
  projection: "perspective" | "orthographic";
  cameraCommand: CameraCommand;
  layers: TwinLayerId[];
  primaryLayer: TwinLayerId;
  analysisOpacity: number;
  xrayOpacity: { shell: number; product: number; protection: number };
  showLabels: boolean;
  showDimensions: boolean;
  flapsOpen: boolean;
  showGrid: boolean;
  wireframe: boolean;
  isolatedId: string | null;
  measureMode: boolean;
  measurementSnap: MeasurementSnap;
  snapToGrid: boolean;
  pendingMeasurePoint: { componentId: string; pointMm: Vec3 } | null;
  measurements: TwinMeasurement[];
  canEdit: boolean;
  onMeasurePoint: (componentId: string, pointMm: Vec3) => void;
  onMoveComponent: (componentId: string, positionMm: Vec3) => void;
  onSelectFinding: (finding: TwinFinding) => void;
  fullscreen: boolean;
  commonExtent?: number;
  cameraSync?: { id: string; pose: SharedCamera | null; onChange: (pose: SharedCamera) => void };
};

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function explosionOffset(component: TwinComponent, kind: ExplosionKind): Vec3 {
  const name = component.name.toLowerCase();
  const type = component.componentType.toLowerCase();
  const distance = kind === "component" ? 0.24 : 0.14;
  if (type === "carton" || name.includes("carton")) return [distance * 0.75, 0, 0];
  if (name.includes("top insert") || name.includes("top tray")) return [0, distance * 1.6, 0];
  if (name.includes("bottom insert") || name.includes("base insert")) return [0, -distance * 1.5, 0];
  if (type === "divider-grid") return [0, 0, distance * 1.25];
  if (type === "bottle") {
    const bottleIndex = Math.max(0, Number(/bottle-(\d+)/.exec(component.id)?.[1] ?? 1) - 1);
    return [0, distance * (1.6 + (bottleIndex % 3) * 0.16), 0];
  }
  if (type === "sensor") return [distance * 1.1, distance * 0.45, distance * 0.8];
  if (type === "closure") return [0, distance * 2.1, 0];
  if (type === "pallet") return [0, -distance, 0];
  if (name.includes("label")) return [distance * 1.3, 0, 0];
  return [0, 0, 0];
}

function isWithinIsolation(component: TwinComponent, components: TwinComponent[], isolatedId: string | null): boolean {
  if (!isolatedId) return true;
  let current: TwinComponent | undefined = component;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    if (current.id === isolatedId) return true;
    seen.add(current.id);
    current = current.parentId ? components.find((item) => item.id === current?.parentId) : undefined;
  }
  const selected = components.find((item) => item.id === isolatedId);
  if (!selected) return false;
  let parent = selected.parentId ? components.find((item) => item.id === selected.parentId) : undefined;
  while (parent) {
    if (parent.id === component.id) return true;
    parent = parent.parentId ? components.find((item) => item.id === parent?.parentId) : undefined;
  }
  return false;
}

function createClipPlane(section: SectionState, active: boolean): THREE.Plane | null {
  if (!active) return null;
  const normal = new THREE.Vector3(section.axis === "x" ? 1 : 0, section.axis === "y" ? 1 : 0, section.axis === "z" ? 1 : 0);
  if (section.reverse) normal.negate();
  const point = new THREE.Vector3(0, 0, 0);
  if (section.axis === "x") point.x = millimetersToScene(section.positionMm);
  if (section.axis === "y") point.y = millimetersToScene(section.positionMm);
  if (section.axis === "z") point.z = millimetersToScene(section.positionMm);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
}

function isPointClipped(plane: THREE.Plane | null, point: THREE.Vector3): boolean {
  return !!plane && plane.distanceToPoint(point) < -0.0001;
}

function getDisplayedPosition(component: TwinComponent, explosion: number, kind: ExplosionKind): Vec3 {
  return add(component.assembledTransform.positionMm, explosionOffset(component, kind).map((value) => value * explosion) as Vec3);
}

function snapMeasurementPoint(component: TwinComponent, point: Vec3, mode: MeasurementSnap): Vec3 {
  if (mode === "center") return [0, 0, 0];
  if (mode !== "corner") return point;
  const size = componentDimensions(component.geometry);
  return [Math.sign(point[0] || 1) * size.widthMm / 2, Math.sign(point[1] || 1) * size.heightMm / 2, Math.sign(point[2] || 1) * size.depthMm / 2];
}

function ModelLights({ extent }: { extent: number }) {
  return <>
    <ambientLight intensity={0.6} />
    <hemisphereLight args={["#e1e8e2", "#5d5447", 0.75]} />
    <directionalLight position={[extent * 1.3, extent * 2.2, extent * 1.7]} intensity={1.5} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0002} />
    <directionalLight position={[-extent * 1.7, extent * 0.8, -extent]} intensity={0.65} color="#d0dacd" />
    <pointLight position={[0, extent * 1.1, extent * 1.4]} intensity={0.25} color="#e9d4b2" />
  </>;
}

function CameraRig({ command, projection, extent, selected, cameraSync }: { command: CameraCommand; projection: "perspective" | "orthographic"; extent: number; selected?: TwinComponent; cameraSync?: DigitalTwinCanvasProps["cameraSync"] }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const applying = useRef(false);
  const ready = useRef(false);
  const initialPose = useRef(cameraSync?.pose);
  const { camera, invalidate } = useThree();
  const distance = Math.max(0.7, extent * 2.25);
  const orthoZoom = Math.max(0.7, 1.45 / Math.max(extent, 0.22));

  useEffect(() => {
    const target = initialPose.current
      ? new THREE.Vector3(...initialPose.current.target)
      : command.kind === "focus" && selected
        ? new THREE.Vector3(...selected.assembledTransform.positionMm.map(millimetersToScene) as Vec3)
        : new THREE.Vector3(0, 0, 0);
    const directions: Record<CameraCommand["kind"], Vec3> = {
      fit: [0.8, 2.2, 0.92],
      focus: [0.8, 2.2, 0.92],
      front: [0, 0.18, 1],
      back: [0, 0.18, -1],
      left: [-1, 0.18, 0],
      right: [1, 0.18, 0],
      top: [0, 1, 0.001],
      bottom: [0, -1, 0.001],
      isometric: [0.8, 2.2, 0.92],
    };
    const direction = new THREE.Vector3(...directions[command.kind]).normalize();
    const focusExtent = command.kind === "focus" && selected
      ? Math.max(...Object.values(componentExtent(selected)))
      : extent;
    applying.current = true;
    if (initialPose.current) camera.position.fromArray(initialPose.current.position);
    else camera.position.copy(target).add(direction.multiplyScalar(Math.max(0.7, focusExtent * 2.25)));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    if (controls.current) {
      controls.current.target.copy(target);
      controls.current.update();
    }
    applying.current = false;
    ready.current = true;
    invalidate();
    return () => { ready.current = false; };
  }, [camera, command.serial, command.kind, command.focus, extent, invalidate, selected]);

  useEffect(() => {
    const pose = cameraSync?.pose;
    if (!pose || !controls.current) return;
    applying.current = true;
    camera.position.fromArray(pose.position);
    camera.updateProjectionMatrix();
    controls.current.target.fromArray(pose.target);
    controls.current.update();
    applying.current = false;
    invalidate();
  }, [camera, cameraSync, invalidate]);

  return <>
    {projection === "perspective"
      ? <PerspectiveCamera makeDefault position={[distance * 0.75, distance * 0.58, distance]} fov={34} near={0.01} far={100} />
      : <OrthographicCamera makeDefault position={[distance * 0.75, distance * 0.58, distance]} zoom={orthoZoom} near={-100} far={100} />}
    <OrbitControls ref={controls} makeDefault enableDamping={!cameraSync} dampingFactor={0.09} minDistance={0.25} maxDistance={extent * 12} rotateSpeed={0.74} panSpeed={0.72} zoomSpeed={0.8} onChange={() => {
      if (!cameraSync || !ready.current || applying.current || !controls.current) return;
      cameraSync.onChange({ source: cameraSync.id, position: camera.position.toArray() as Vec3, target: controls.current.target.toArray() as Vec3, zoom: camera.zoom });
    }} />
  </>;
}

function componentExtent(component: TwinComponent): { x: number; y: number; z: number } {
  const geometry = component.geometry;
  if (geometry.kind === "bottle" || geometry.kind === "cylinder") return { x: millimetersToScene(geometry.diameterMm), y: millimetersToScene(geometry.heightMm), z: millimetersToScene(geometry.diameterMm) };
  if (geometry.kind === "group") return { x: 0.2, y: 0.2, z: 0.2 };
  return { x: millimetersToScene(geometry.widthMm), y: millimetersToScene(geometry.heightMm), z: millimetersToScene(geometry.depthMm) };
}

function SelectionMarker({ component }: { component: TwinComponent }) {
  const size = componentExtent(component);
  return <mesh position={[0, -size.y / 2 - 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    <ringGeometry args={[Math.max(size.x, size.z) * 0.54, Math.max(size.x, size.z) * 0.58, 40]} />
    <meshBasicMaterial color="#9fd3b4" transparent opacity={0.95} side={THREE.DoubleSide} />
  </mesh>;
}

function ComponentNode({
  component,
  selected,
  hovered,
  onHover,
  onSelect,
  onMove,
  canEdit,
  explosion,
  explosionKind,
  xray,
  opacity,
  primaryLayer,
  analysisOpacity,
  snapToGrid,
  wireframe,
  clippingPlane,
  showLabel,
  flapsOpen,
  onPointTest,
}: {
  component: TwinComponent;
  selected: boolean;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onSelect: (event: ThreeEvent<MouseEvent>, id: string) => void;
  onMove: (id: string, positionMm: Vec3) => void;
  canEdit: boolean;
  explosion: number;
  explosionKind: ExplosionKind;
  xray: boolean;
  opacity: { shell: number; product: number; protection: number };
  primaryLayer: TwinLayerId;
  analysisOpacity: number;
  snapToGrid: boolean;
  wireframe: boolean;
  clippingPlane: THREE.Plane | null;
  showLabel: boolean;
  flapsOpen: boolean;
  onPointTest: (point: THREE.Vector3) => boolean;
}) {
  const transformRef = useRef<THREE.Group>(null!);
  const positionMm = getDisplayedPosition(component, explosion, explosionKind);
  const style = useMemo(() => ({
    color: layerColor(component, primaryLayer),
    opacity: geometryOpacity(component, xray, opacity) * (primaryLayer === "structure" || primaryLayer === "materials" ? 1 : analysisOpacity),
    selected,
    wireframe,
    clippingPlane,
    onClick: (event: ThreeEvent<MouseEvent>) => onSelect(event, component.id),
    onPointerOver: () => onHover(component.id),
    onPointerOut: () => onHover(null),
  }), [component, primaryLayer, analysisOpacity, xray, opacity, selected, wireframe, clippingPlane, onSelect, onHover]);
  const position: [number, number, number] = positionMm.map(millimetersToScene) as Vec3;
  const rotation: [number, number, number] = component.assembledTransform.rotationDeg.map((value) => value * Math.PI / 180) as Vec3;
  const onClick = (event: ThreeEvent<MouseEvent>) => {
    if (onPointTest(event.point)) return;
    onSelect(event, component.id);
  };
  const renderComponent = component.geometry.kind === "carton" ? { ...component, geometry: { ...component.geometry, open: flapsOpen } } : component;
  const geometry = component.componentType === "carton-group" && component.geometry.kind === "group"
    ? <PalletCartonInstances component={component} style={style} onClick={onClick} />
    : <GeometryMesh component={renderComponent} style={{ ...style, onClick }} />;
  const child = (
    <group
      ref={transformRef}
      position={position}
      rotation={rotation}
      onPointerOver={() => onHover(component.id)}
      onPointerOut={() => onHover(null)}
    >
      {geometry}
      {selected && <SelectionMarker component={component} />}
      {showLabel && (selected || hovered) && component.geometry.kind !== "group" && <Html position={[0, componentExtent(component).y / 2 + 0.014, 0]} center distanceFactor={0.42} style={{ pointerEvents: "none" }}>
        <span className="twin-scene-label">{component.name}</span>
      </Html>}
    </group>
  );
  if (selected && canEdit && !component.locked && explosion === 0 && component.geometry.kind !== "group") {
    return <TransformControls object={transformRef} mode="translate" translationSnap={snapToGrid ? 0.01 : undefined} size={0.62} onObjectChange={() => undefined} onMouseUp={() => {
      if (!transformRef.current) return;
      onMove(component.id, transformRef.current.position.toArray().map(sceneToMillimeters) as Vec3);
    }}>{child}</TransformControls>;
  }
  return child;
}

function BottleInstances({ components, selectedId, showLabels, onSelect, onHover, xray, opacity, primaryLayer, analysisOpacity, wireframe, clippingPlane, explosion, explosionKind, onPointTest }: {
  components: TwinComponent[];
  selectedId: string | null;
  showLabels: boolean;
  onSelect: ComponentNodeProps["onSelect"];
  onHover: (id: string | null) => void;
  xray: boolean;
  opacity: { shell: number; product: number; protection: number };
  primaryLayer: TwinLayerId;
  analysisOpacity: number;
  wireframe: boolean;
  clippingPlane: THREE.Plane | null;
  explosion: number;
  explosionKind: ExplosionKind;
  onPointTest: (point: THREE.Vector3) => boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const first = components[0];
  const geometry = first?.geometry;
  const lathe = useMemo(() => {
    if (!geometry || geometry.kind !== "bottle") return new THREE.BufferGeometry();
    const r = millimetersToScene(geometry.diameterMm) / 2;
    const height = millimetersToScene(geometry.heightMm);
    const neckHeight = millimetersToScene(geometry.neckHeightMm);
    const shoulderHeight = millimetersToScene(geometry.shoulderHeightMm);
    const neckRadius = millimetersToScene(geometry.neckDiameterMm) / 2;
    return new THREE.LatheGeometry([
      new THREE.Vector2(0, -height / 2),
      new THREE.Vector2(r * 0.8, -height / 2),
      new THREE.Vector2(r * 0.94, -height / 2 + height * 0.025),
      new THREE.Vector2(r, -height / 2 + height * 0.08),
      new THREE.Vector2(r, height / 2 - neckHeight - shoulderHeight),
      new THREE.Vector2(r * 0.96, height / 2 - neckHeight - shoulderHeight * 0.66),
      new THREE.Vector2(r * 0.78, height / 2 - neckHeight - shoulderHeight * 0.31),
      new THREE.Vector2(neckRadius * 1.1, height / 2 - neckHeight),
      new THREE.Vector2(neckRadius, height / 2 - neckHeight * 0.92),
      new THREE.Vector2(neckRadius, height / 2),
      new THREE.Vector2(0, height / 2),
    ], 40);
  }, [geometry]);
  const material = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: layerColor(first, primaryLayer),
    roughness: 0.17,
    metalness: 0.02,
    transparent: true,
    opacity: Math.min(geometryOpacity(first, xray, opacity) * (primaryLayer === "structure" ? 1 : analysisOpacity), 0.74),
    transmission: 0.18,
    thickness: 0.035,
    ior: 1.48,
    clearcoat: 0.55,
    wireframe,
    clippingPlanes: clippingPlane ? [clippingPlane] : undefined,
  }), [first, primaryLayer, analysisOpacity, xray, opacity, wireframe, clippingPlane]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const temp = new THREE.Object3D();
    components.forEach((component, index) => {
      const pos = getDisplayedPosition(component, explosion, explosionKind).map(millimetersToScene) as Vec3;
      temp.position.set(...pos);
      temp.rotation.set(...component.assembledTransform.rotationDeg.map((value) => value * Math.PI / 180) as Vec3);
      temp.updateMatrix();
      mesh.setMatrixAt(index, temp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [components, explosion, explosionKind]);
  useEffect(() => () => { lathe.dispose(); material.dispose(); }, [lathe, material]);

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const index = event.instanceId ?? 0;
    const item = components[index];
    if (!item || onPointTest(event.point)) return;
    onSelect(event, item.id);
  };
  if (!components.length) return null;
  const selected = components.find((item) => item.id === selectedId);
  const selectedPosition = selected ? getDisplayedPosition(selected, explosion, explosionKind).map(millimetersToScene) as Vec3 : null;
  return <group>
    <instancedMesh ref={meshRef} args={[lathe, material, components.length]} castShadow receiveShadow onClick={handleClick} onPointerOver={(event) => onHover(components[event.instanceId ?? 0]?.id ?? null)} onPointerOut={() => onHover(null)} />
    {selected && selectedPosition && <group position={selectedPosition}>
      <SelectionMarker component={selected} />
      {showLabels && <Html position={[0, componentExtent(selected).y / 2 + 0.014, 0]} center distanceFactor={0.42}><span className="twin-scene-label">{selected.name}</span></Html>}
    </group>}
  </group>;
}

type ComponentNodeProps = Parameters<typeof ComponentNode>[0];

function PalletCartonInstances({ component, style, onClick }: { component: TwinComponent; style: Parameters<typeof GeometryMesh>[0]["style"]; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  const count = Math.min(24, Math.max(1, component.quantity));
  const width = 0.39;
  const height = 0.15;
  const depth = 0.45;
  const geometry = useMemo(() => new THREE.BoxGeometry(width, height, depth), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b27f4c", roughness: 0.88, transparent: style.opacity < 1, opacity: style.opacity, wireframe: style.wireframe, clippingPlanes: style.clippingPlane ? [style.clippingPlane] : undefined }), [style.opacity, style.wireframe, style.clippingPlane]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const object = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const row = i % 6;
      const layer = Math.floor(i / 6);
      const x = (row % 3 - 1) * 0.39;
      const z = (Math.floor(row / 3) - 0.5) * 0.45;
      const y = (layer - 0.5) * height;
      object.position.set(x, y, z);
      object.updateMatrix();
      ref.current.setMatrixAt(i, object.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [count]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  return <instancedMesh ref={ref} args={[geometry, material, count]} castShadow receiveShadow onClick={onClick} />;
}

function FindingOverlay({ findings, components, selectedId, onSelectFinding }: { findings: TwinFinding[]; components: TwinComponent[]; selectedId: string | null; onSelectFinding: (finding: TwinFinding) => void }) {
  return <group>
    {findings.map((finding) => {
      const component = components.find((item) => item.id === finding.componentIds[0]);
      const anchor = finding.anchorMm ?? component?.assembledTransform.positionMm ?? [0, 0, 0];
      const selected = finding.componentIds.includes(selectedId ?? "");
      const color = finding.layer === "risk" ? (finding.severity === "high" || finding.severity === "critical" ? "#c96565" : "#d6a45e") : finding.layer === "experience" ? "#b393e2" : finding.layer === "physics" ? "#719acb" : "#8fbd78";
      const point: [number, number, number] = anchor.map(millimetersToScene) as Vec3;
      return <group key={finding.id} position={point}>
        <mesh onClick={(event) => { event.stopPropagation(); onSelectFinding(finding); }}>
          <sphereGeometry args={[selected ? 0.012 : 0.008, 16, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <torusGeometry args={[selected ? 0.024 : 0.018, 0.0012, 6, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.84} />
        </mesh>
      </group>;
    })}
  </group>;
}

function MeasurementLines({ measurements, components, pendingMeasurePoint, explosion, explosionKind, exploded }: { measurements: TwinMeasurement[]; components: TwinComponent[]; pendingMeasurePoint: DigitalTwinCanvasProps["pendingMeasurePoint"]; explosion: number; explosionKind: ExplosionKind; exploded: boolean }) {
  const pointFor = (anchor: TwinMeasurement["start"], showExplosion: boolean) => {
    const component = components.find((item) => item.id === anchor.componentId);
    const base = component ? getDisplayedPosition(component, showExplosion ? explosion : 0, explosionKind) : [0, 0, 0];
    const local = new THREE.Vector3(...anchor.localPointMm.map(millimetersToScene));
    if (component) local.applyEuler(new THREE.Euler(...component.assembledTransform.rotationDeg.map((value) => value * Math.PI / 180) as Vec3));
    return [0, 1, 2].map((index) => millimetersToScene(base[index]) + local.toArray()[index]) as [number, number, number];
  };
  return <group>
    {measurements.map((measurement) => {
      const start = pointFor(measurement.start, exploded);
      const end = pointFor(measurement.end, exploded);
      const apartMm = Math.sqrt((end[0] - start[0]) ** 2 + (end[1] - start[1]) ** 2 + (end[2] - start[2]) ** 2) * 1000;
      const midpoint: [number, number, number] = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2];
      return <group key={measurement.id}>
        <Line points={[start, end]} color="#d9c390" lineWidth={1.2} dashed dashSize={0.012} gapSize={0.006} />
        <Html position={midpoint} center distanceFactor={1.2}><span className="twin-measure-label">{exploded && explosion > 0 ? `${measurement.valueMm.toFixed(1)} mm assembled · ${apartMm.toFixed(1)} mm apart` : `${measurement.valueMm.toFixed(1)} mm`}</span></Html>
      </group>;
    })}
    {pendingMeasurePoint && <mesh position={(() => {
      const component = components.find((item) => item.id === pendingMeasurePoint.componentId);
      const base = component ? getDisplayedPosition(component, exploded ? explosion : 0, explosionKind) : [0, 0, 0];
      const local = new THREE.Vector3(...pendingMeasurePoint.pointMm.map(millimetersToScene));
      if (component) local.applyEuler(new THREE.Euler(...component.assembledTransform.rotationDeg.map((value) => value * Math.PI / 180) as Vec3));
      return [0, 1, 2].map((index) => millimetersToScene(base[index]) + local.toArray()[index]) as Vec3;
    })()}>
      <sphereGeometry args={[0.006, 12, 8]} />
      <meshBasicMaterial color="#e5c79a" />
    </mesh>}
  </group>;
}

function PhysicsOverlay({ findings, components }: { findings: TwinFinding[]; components: TwinComponent[] }) {
  const finding = findings.find((item) => item.layer === "physics");
  if (!finding) return null;
  const component = components.find((item) => item.id === finding.componentIds[0]);
  const anchor = finding.anchorMm ?? component?.assembledTransform.positionMm ?? [0, 0, 0];
  const start: [number, number, number] = anchor.map(millimetersToScene) as Vec3;
  const end: [number, number, number] = [start[0], start[1] - 0.22, start[2]];
  return <group>
    <Line points={[start, end]} color="#719acb" lineWidth={2} />
    <mesh position={end} rotation={[Math.PI / 2, 0, 0]}>
      <coneGeometry args={[0.012, 0.028, 12]} />
      <meshStandardMaterial color="#719acb" />
    </mesh>
    <Html position={[end[0] + 0.05, end[1], end[2]]} distanceFactor={1.3}><span className="twin-demo-label">Illustrative load direction</span></Html>
  </group>;
}

function SceneContents(props: DigitalTwinCanvasProps) {
  const {
    snapshot, selectedId, setSelectedId, viewMode, explosion, explosionKind, section, projection,
    cameraCommand, layers, primaryLayer, xrayOpacity, showLabels, showDimensions, showGrid,
    wireframe, isolatedId, measureMode, measurementSnap, snapToGrid, pendingMeasurePoint, measurements, canEdit, flapsOpen, analysisOpacity,
    onMeasurePoint, onMoveComponent, onSelectFinding,
  } = props;
  const sectionActive = viewMode === "section";
  const clippingPlane = useMemo(() => createClipPlane(section, sectionActive), [section, sectionActive]);
  const extent = useMemo(() => {
    const sizes = snapshot.components.filter((item) => item.visible && item.geometry.kind !== "group").map(componentExtent);
    return Math.max(props.commonExtent ?? 0, 0.32, ...sizes.flatMap((size) => [size.x, size.y, size.z]));
  }, [snapshot.components, props.commonExtent]);
  const selected = snapshot.components.find((item) => item.id === selectedId);
  const visibleComponents = snapshot.components.filter((item) => item.visible && isWithinIsolation(item, snapshot.components, isolatedId));
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const bottles = visibleComponents.filter((item) => item.geometry.kind === "bottle" && item.id !== selectedId);
  const bottleGroups = new Map<string, TwinComponent[]>();
  for (const item of bottles) {
    const key = JSON.stringify([item.geometry, item.material]);
    bottleGroups.set(key, [...(bottleGroups.get(key) ?? []), item]);
  }
  const others = visibleComponents.filter((item) => (item.geometry.kind !== "bottle" || item.id === selectedId) && (item.geometry.kind !== "group" || item.componentType === "carton-group"));
  const visibleFindings = snapshot.findings.filter((finding) => layers.includes(finding.layer) && finding.layer !== "structure" && finding.layer !== "materials" && finding.layer !== "sensory");
  const onSelect = useCallback((event: ThreeEvent<MouseEvent>, id: string) => {
    event.stopPropagation();
    if (clippingPlane && isPointClipped(clippingPlane, event.point)) return;
    if (measureMode) {
      const item = snapshot.components.find((component) => component.id === id);
      if (!item) return;
      const displayPosition = getDisplayedPosition(item, explosion / 100, explosionKind).map(millimetersToScene) as Vec3;
      const local = event.point.clone().sub(new THREE.Vector3(...displayPosition));
      local.applyEuler(new THREE.Euler(...item.assembledTransform.rotationDeg.map((value) => -value * Math.PI / 180) as Vec3));
      onMeasurePoint(id, snapMeasurementPoint(item, local.toArray().map(sceneToMillimeters) as Vec3, measurementSnap));
      return;
    }
    setSelectedId(id);
  }, [clippingPlane, measureMode, measurementSnap, onMeasurePoint, setSelectedId, snapshot.components, explosion, explosionKind]);
  const onPointTest = useCallback((point: THREE.Vector3) => isPointClipped(clippingPlane, point), [clippingPlane]);
  const xray = viewMode === "xray" || (viewMode === "layers" && layers.some((layer) => layer === "risk" || layer === "physics" || layer === "experience"));

  return <>
    <color attach="background" args={["#14181b"]} />
    <ModelLights extent={extent} />
    <CameraRig command={cameraCommand} projection={projection} extent={extent} selected={cameraCommand.kind === "focus" ? selected : undefined} cameraSync={props.cameraSync} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -extent * 0.64, 0]} receiveShadow>
      <planeGeometry args={[extent * 8, extent * 8]} />
      <shadowMaterial transparent opacity={0.24} />
    </mesh>
    {showGrid && <Grid position={[0, -extent * 0.638, 0]} args={[extent * 7, extent * 7]} cellSize={0.1} cellThickness={0.45} cellColor="#26302d" sectionSize={0.5} sectionThickness={0.8} sectionColor="#394440" fadeDistance={extent * 6} fadeStrength={1.2} infiniteGrid={false} />}
    <group>
      {others.map((item) => (
        <ComponentNode
          key={item.id}
          component={item}
          selected={selectedId === item.id}
          hovered={hoveredId === item.id}
          onHover={setHoveredId}
          onSelect={onSelect}
          onMove={onMoveComponent}
          canEdit={canEdit}
          explosion={explosion / 100}
          explosionKind={explosionKind}
          xray={xray}
          opacity={xrayOpacity}
          primaryLayer={primaryLayer}
          analysisOpacity={analysisOpacity}
          snapToGrid={snapToGrid}
          wireframe={wireframe}
          clippingPlane={clippingPlane}
          showLabel={showLabels || selectedId === item.id}
          flapsOpen={flapsOpen}
          onPointTest={onPointTest}
        />
      ))}
      {[...bottleGroups.entries()].map(([key, group]) => <BottleInstances key={key}
        components={group}
        selectedId={selectedId}
        showLabels={showLabels}
        onSelect={onSelect}
        onHover={setHoveredId}
        xray={xray}
        opacity={xrayOpacity}
        primaryLayer={primaryLayer}
        analysisOpacity={analysisOpacity}
        wireframe={wireframe}
        clippingPlane={clippingPlane}
        explosion={explosion / 100}
        explosionKind={explosionKind}
        onPointTest={onPointTest}
      />)}
      {visibleFindings.length > 0 && <FindingOverlay findings={visibleFindings} components={snapshot.components} selectedId={selectedId} onSelectFinding={onSelectFinding} />}
      {layers.includes("physics") && <PhysicsOverlay findings={snapshot.findings} components={snapshot.components} />}
      {showDimensions && selected && selected.geometry.kind !== "group" && <DimensionAnnotation component={selected} positionMm={getDisplayedPosition(selected, explosion / 100, explosionKind)} />}
      <MeasurementLines measurements={measurements} components={snapshot.components} pendingMeasurePoint={pendingMeasurePoint} explosion={explosion / 100} explosionKind={explosionKind} exploded={viewMode === "exploded"} />
    </group>
    <GizmoHelper alignment="top-right" margin={[62, 62]}>
      <GizmoViewport axisColors={["#b87365", "#83a77b", "#7f9fc5"]} labelColor="#d7ded9" hideNegativeAxes={false} />
    </GizmoHelper>
  </>;
}

function DimensionAnnotation({ component, positionMm }: { component: TwinComponent; positionMm: Vec3 }) {
  const size = componentExtent(component);
  const position = positionMm.map(millimetersToScene) as Vec3;
  const top = position[1] + size.y / 2 + 0.018;
  const left = position[0] - size.x / 2;
  const right = position[0] + size.x / 2;
  return <group>
    <Line points={[[left, top, position[2]], [right, top, position[2]]]} color="#d9c390" lineWidth={1} />
    <Html position={[(left + right) / 2, top + 0.012, position[2]]} center distanceFactor={0.32}><span className="twin-measure-label">{Math.round(sceneToMillimeters(size.x))} mm</span></Html>
    <Line points={[[right + 0.015, position[1] - size.y / 2, position[2]], [right + 0.015, position[1] + size.y / 2, position[2]]]} color="#d9c390" lineWidth={1} />
    <Html position={[right + 0.025, position[1], position[2]]} center distanceFactor={0.32}><span className="twin-measure-label">{Math.round(sceneToMillimeters(size.y))} mm</span></Html>
  </group>;
}

export function DigitalTwinCanvas(props: DigitalTwinCanvasProps) {
  return <Canvas
    shadows
    dpr={[1, 1.5]}
    frameloop="demand"
    camera={{ position: [0.72, 0.54, 0.96], fov: 34, near: 0.01, far: 100 }}
    gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
    onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.setClearColor("#14181b", 1); }}
    onPointerMissed={() => { if (!props.measureMode) props.setSelectedId(null); }}
    fallback={<div className="anatomy-webgl-fallback" role="status">Interactive WebGL is unavailable. Use the component list, measurements and properties to inspect this revision.</div>}
  >
    <SceneContents {...props} />
  </Canvas>;
}
