"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { Edges, RoundedBox } from "@react-three/drei";
import { dividerCutoutCenters, millimetersToScene, type GeometryDefinition, type TwinComponent, type TwinLayerId } from "@/lib/digital-twin";

type MeshStyle = {
  color: string;
  opacity: number;
  selected: boolean;
  wireframe: boolean;
  clippingPlane?: THREE.Plane | null;
  onClick: (event: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
};

function Surface({ color, opacity, wireframe = false, roughness = 0.82, metalness = 0.02, clippingPlane, physical = false }: {
  color: string;
  opacity: number;
  wireframe?: boolean;
  roughness?: number;
  metalness?: number;
  clippingPlane?: THREE.Plane | null;
  physical?: boolean;
}) {
  const materialProps = {
    color,
    roughness,
    metalness,
    transparent: opacity < 0.999 || physical,
    opacity,
    depthWrite: opacity >= 0.999,
    wireframe,
    clippingPlanes: clippingPlane ? [clippingPlane] : undefined,
    clipShadows: true,
  };
  return physical
    ? <meshPhysicalMaterial {...materialProps} transmission={0.18} thickness={0.035} ior={1.48} clearcoat={0.5} clearcoatRoughness={0.2} />
    : <meshStandardMaterial {...materialProps} />;
}

function Part({ args, position, rotation, style, color, roughness, metalness, physical, onClick }: {
  args: [number, number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
  style: MeshStyle;
  color?: string;
  roughness?: number;
  metalness?: number;
  physical?: boolean;
  onClick?: MeshStyle["onClick"];
}) {
  const partColor = color ?? style.color;
  return (
    <mesh
      castShadow
      receiveShadow
      position={position}
      rotation={rotation}
      onClick={onClick ?? style.onClick}
      onPointerOver={style.onPointerOver}
      onPointerOut={style.onPointerOut}
    >
      <boxGeometry args={args} />
      <Surface color={partColor} opacity={style.opacity} roughness={roughness} metalness={metalness} wireframe={style.wireframe} clippingPlane={style.clippingPlane} physical={physical} />
      {style.selected && <Edges scale={1.006} color="#a0d4b5" threshold={12} />}
    </mesh>
  );
}

function DividerPanel({ length, height, thickness, notchWidth, notchCount, centers, rotate, position, style }: {
  length: number;
  height: number;
  thickness: number;
  notchWidth: number;
  notchCount: number;
  centers: number[];
  rotate: boolean;
  position: [number, number, number];
  style: MeshStyle;
}) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const halfLength = length / 2;
    const halfHeight = height / 2;
    const notchDepth = Math.min(notchWidth, height * 0.45);
    const safeNotchWidth = Math.min(notchWidth, length / Math.max(1, notchCount) * 0.8);
    shape.moveTo(-halfLength, -halfHeight);
    shape.lineTo(halfLength, -halfHeight);
    shape.lineTo(halfLength, halfHeight);
    for (const center of centers.slice().reverse()) {
      shape.lineTo(center + safeNotchWidth / 2, halfHeight);
      shape.lineTo(center + safeNotchWidth / 2, halfHeight - notchDepth);
      shape.lineTo(center - safeNotchWidth / 2, halfHeight - notchDepth);
      shape.lineTo(center - safeNotchWidth / 2, halfHeight);
    }
    shape.lineTo(-halfLength, halfHeight);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 2 });
  }, [length, height, thickness, notchWidth, notchCount, centers]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={position} rotation={rotate ? [0, Math.PI / 2, 0] : undefined} castShadow receiveShadow onClick={style.onClick} onPointerOver={style.onPointerOver} onPointerOut={style.onPointerOut}>
    <Surface color={style.color} opacity={style.opacity} roughness={0.9} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
    {style.selected && <Edges scale={1.006} color="#a0d4b5" threshold={12} />}
  </mesh>;
}

function Carton({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "carton" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const wall = millimetersToScene(geometry.wallMm);
  const flap = millimetersToScene(geometry.flapMm);
  const material = style.color;
  const darkEdge = style.color === "#b6814b" ? "#8d6138" : style.color;
  const open = geometry.open;
  return (
    <group>
      <Part args={[w, wall, d]} position={[0, -h / 2 + wall / 2, 0]} style={style} color={darkEdge} />
      <Part args={[wall, h, d - 2 * wall]} position={[-w / 2 + wall / 2, 0, 0]} style={style} color={material} />
      <Part args={[wall, h, d - 2 * wall]} position={[w / 2 - wall / 2, 0, 0]} style={style} color={material} />
      <Part args={[w - 2 * wall, h, wall]} position={[0, 0, -d / 2 + wall / 2]} style={style} color={material} />
      <Part args={[w - 2 * wall, h, wall]} position={[0, 0, d / 2 - wall / 2]} style={style} color={material} />
      {flap > 0 && <>
        {open ? <>
          <Part args={[w - 2 * wall, flap, wall]} position={[0, h / 2 + flap / 2, -d / 2 + wall / 2]} style={style} color={darkEdge} />
          <Part args={[w - 2 * wall, flap, wall]} position={[0, h / 2 + flap / 2, d / 2 - wall / 2]} style={style} color={darkEdge} />
          <Part args={[wall, flap, d - 2 * wall]} position={[-w / 2 + wall / 2, h / 2 + flap / 2, 0]} style={style} color={darkEdge} />
          <Part args={[wall, flap, d - 2 * wall]} position={[w / 2 - wall / 2, h / 2 + flap / 2, 0]} style={style} color={darkEdge} />
        </> : <>
          <Part args={[w - 2 * wall, wall, flap]} position={[0, h / 2 + wall / 2, -d / 2 - flap / 2 + wall]} style={style} color={darkEdge} />
          <Part args={[w - 2 * wall, wall, flap]} position={[0, h / 2 + wall / 2, d / 2 + flap / 2 - wall]} style={style} color={darkEdge} />
          <Part args={[flap, wall, d - 2 * wall]} position={[-w / 2 - flap / 2 + wall, h / 2 + wall / 2, 0]} style={style} color={darkEdge} />
          <Part args={[flap, wall, d - 2 * wall]} position={[w / 2 + flap / 2 - wall, h / 2 + wall / 2, 0]} style={style} color={darkEdge} />
        </>}
      </>}
      <Part args={[w - wall * 2, wall * 0.38, wall * 0.38]} position={[0, -h / 2 + wall * 1.12, -d / 2 + wall * 0.72]} style={style} color="#d4ad78" />
    </group>
  );
}

function DividerGrid({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "divider-grid" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const thickness = millimetersToScene(geometry.thicknessMm);
  const columns = Math.max(1, geometry.columns);
  const rows = Math.max(1, geometry.rows);
  const cutout = millimetersToScene(geometry.fingerCutoutMm);
  const parts = [];
  for (let column = 1; column < columns; column += 1) {
    const x = -w / 2 + w * column / columns;
    const centers = dividerCutoutCenters(geometry, "depth", column).map(millimetersToScene);
    parts.push(centers.length
      ? <DividerPanel key={`v-${column}`} length={d} height={h} thickness={thickness} notchWidth={cutout} notchCount={rows} centers={centers} rotate position={[x - thickness / 2, 0, 0]} style={style} />
      : <Part key={`v-${column}`} args={[thickness, h, d]} position={[x, 0, 0]} style={style} />);
  }
  for (let row = 1; row < rows; row += 1) {
    const z = -d / 2 + d * row / rows;
    const centers = dividerCutoutCenters(geometry, "width", row).map(millimetersToScene);
    parts.push(centers.length
      ? <DividerPanel key={`h-${row}`} length={w} height={h} thickness={thickness} notchWidth={cutout} notchCount={columns} centers={centers} rotate={false} position={[0, 0, z - thickness / 2]} style={style} />
      : <Part key={`h-${row}`} args={[w, h, thickness]} position={[0, 0, z]} style={style} />);
  }
  return <group>{parts}</group>;
}

function PulpTray({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "pulp-tray" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const wall = millimetersToScene(Math.max(geometry.wallMm, 2));
  const cavityR = millimetersToScene(geometry.cavityDiameterMm / 2);
  const rows = Math.max(1, geometry.rows);
  const columns = Math.max(1, geometry.columns);
  const centers = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      centers.push([
        -w / 2 + w * (column + 0.5) / columns,
        h / 2 - wall * 0.72,
        -d / 2 + d * (row + 0.5) / rows,
      ] as [number, number, number]);
    }
  }
  return (
    <group>
      {!geometry.supportOnly && <Part args={[w, wall, d]} position={[0, -h / 2 + wall / 2, 0]} style={style} color="#bdb29a" />}
      <Part args={[w, h, wall]} position={[0, 0, -d / 2 + wall / 2]} style={style} color="#b8ad95" />
      <Part args={[w, h, wall]} position={[0, 0, d / 2 - wall / 2]} style={style} color="#b8ad95" />
      <Part args={[wall, h, d - wall * 2]} position={[-w / 2 + wall / 2, 0, 0]} style={style} color="#aaa18b" />
      <Part args={[wall, h, d - wall * 2]} position={[w / 2 - wall / 2, 0, 0]} style={style} color="#aaa18b" />
      {geometry.cavityCount > 0 && centers.slice(0, geometry.cavityCount).map(([x, y, z], index) => (
        <mesh key={index} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow onClick={style.onClick}>
          <torusGeometry args={[Math.max(cavityR - wall * 0.6, wall), wall * 0.72, 8, 28]} />
          <Surface color="#c4b99f" opacity={style.opacity} roughness={0.95} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
          {style.selected && <Edges scale={1.012} color="#a0d4b5" />}
        </mesh>
      ))}
    </group>
  );
}

function Bottle({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "bottle" }>; style: MeshStyle }) {
  const lathe = useMemo(() => {
    const diameter = millimetersToScene(geometry.diameterMm);
    const height = millimetersToScene(geometry.heightMm);
    const r = diameter / 2;
    const y0 = -height / 2;
    const neckHeight = millimetersToScene(geometry.neckHeightMm);
    const shoulderHeight = millimetersToScene(geometry.shoulderHeightMm);
    const neckR = millimetersToScene(geometry.neckDiameterMm / 2);
    const points = [
      new THREE.Vector2(0, y0),
      new THREE.Vector2(r * 0.8, y0),
      new THREE.Vector2(r * 0.94, y0 + height * 0.025),
      new THREE.Vector2(r, y0 + height * 0.08),
      new THREE.Vector2(r, y0 + height - neckHeight - shoulderHeight),
      new THREE.Vector2(r * 0.97, y0 + height - neckHeight - shoulderHeight * 0.68),
      new THREE.Vector2(r * 0.82, y0 + height - neckHeight - shoulderHeight * 0.36),
      new THREE.Vector2(neckR * 1.12, y0 + height - neckHeight),
      new THREE.Vector2(neckR, y0 + height - neckHeight * 0.94),
      new THREE.Vector2(neckR, height / 2),
      new THREE.Vector2(0, height / 2),
    ];
    return new THREE.LatheGeometry(points, 40);
  }, [geometry.diameterMm, geometry.heightMm, geometry.neckDiameterMm, geometry.neckHeightMm, geometry.shoulderHeightMm]);
  useEffect(() => () => lathe.dispose(), [lathe]);
  return (
    <mesh geometry={lathe} castShadow receiveShadow onClick={style.onClick} onPointerOver={style.onPointerOver} onPointerOut={style.onPointerOut}>
      <Surface color={style.color === "#9a7447" ? "#91693e" : style.color} opacity={Math.min(style.opacity, 0.7)} roughness={0.16} metalness={0.02} wireframe={style.wireframe} clippingPlane={style.clippingPlane} physical />
      {style.selected && <Edges scale={1.018} color="#a0d4b5" threshold={14} />}
    </mesh>
  );
}

function Pallet({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "pallet" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const board = millimetersToScene(geometry.boardMm);
  const count = Math.max(3, geometry.slats);
  return (
    <group>
      {Array.from({ length: count }, (_, index) => {
        const x = -w / 2 + w * (index + 0.5) / count;
        return <Part key={`deck-${index}`} args={[w / count * 0.88, board, d]} position={[x, h / 2 - board / 2, 0]} style={style} color={index % 2 ? "#9a7650" : "#a9845b"} />;
      })}
      {[-w * 0.34, 0, w * 0.34].map((x, index) => <Part key={`runner-${index}`} args={[w * 0.13, h - board, d * 0.88]} position={[x, -board / 2, 0]} style={style} color="#795f43" />)}
      {Array.from({ length: Math.max(3, count - 1) }, (_, index) => {
        const x = -w / 2 + w * (index + 1) / Math.max(3, count);
        return <Part key={`lower-${index}`} args={[w / Math.max(3, count) * 0.84, board * 0.65, d * 0.88]} position={[x, -h / 2 + board * 0.4, 0]} style={style} color="#8f704d" />;
      })}
    </group>
  );
}

function Sleeve({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "sleeve" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const wall = millimetersToScene(geometry.wallMm);
  return <group>
    <Part args={[wall, h, d]} position={[-w / 2 + wall / 2, 0, 0]} style={style} />
    <Part args={[wall, h, d]} position={[w / 2 - wall / 2, 0, 0]} style={style} />
    <Part args={[w - wall * 2, h, wall]} position={[0, 0, -d / 2 + wall / 2]} style={style} />
    <Part args={[w - wall * 2, h, wall]} position={[0, 0, d / 2 - wall / 2]} style={style} />
    <Part args={[w, wall, d]} position={[0, -h / 2 + wall / 2, 0]} style={style} />
  </group>;
}

function StretchWrap({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "stretch-wrap" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const thickness = millimetersToScene(geometry.thicknessMm);
  const filmStyle = { ...style, opacity: Math.min(style.opacity, 0.42) };
  return <group>
    <Part args={[w, h, thickness]} position={[0, 0, -d / 2 + thickness / 2]} style={filmStyle} color="#b5cec1" />
    <Part args={[w, h, thickness]} position={[0, 0, d / 2 - thickness / 2]} style={filmStyle} color="#b5cec1" />
    <Part args={[thickness, h, d - thickness * 2]} position={[-w / 2 + thickness / 2, 0, 0]} style={filmStyle} color="#b5cec1" />
    <Part args={[thickness, h, d - thickness * 2]} position={[w / 2 - thickness / 2, 0, 0]} style={filmStyle} color="#b5cec1" />
  </group>;
}

function CornerProtector({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "corner-protector" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const wall = millimetersToScene(geometry.wallMm);
  return <group>
    <Part args={[w, h, wall]} position={[0, 0, -d / 2 + wall / 2]} style={style} color="#ad895f" />
    <Part args={[wall, h, d]} position={[-w / 2 + wall / 2, 0, 0]} style={style} color="#99744e" />
  </group>;
}

function Crate({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "crate" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  const rail = millimetersToScene(geometry.railMm);
  const rows = Math.max(3, Math.floor(geometry.heightMm / 90));
  return <group>
    {[-1, 1].flatMap((side) => Array.from({ length: rows }, (_, index) => <Part key={`rail-${side}-${index}`} args={[w, rail, rail]} position={[0, -h / 2 + h * (index + 0.5) / rows, side * (d / 2 - rail / 2)]} style={style} color="#9a8a68" />))}
    {[-1, 1].flatMap((side) => Array.from({ length: rows }, (_, index) => <Part key={`post-${side}-${index}`} args={[rail, rail, d]} position={[side * (w / 2 - rail / 2), -h / 2 + h * (index + 0.5) / rows, 0]} style={style} color="#a3916d" />))}
    {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Part key={`corner-${x}-${z}`} args={[rail * 1.1, h, rail * 1.1]} position={[x * (w / 2 - rail / 2), 0, z * (d / 2 - rail / 2)]} style={style} color="#806c4f" />))}
  </group>;
}

function Sensor({ geometry, style }: { geometry: Extract<GeometryDefinition, { kind: "sensor" }>; style: MeshStyle }) {
  const w = millimetersToScene(geometry.widthMm);
  const h = millimetersToScene(geometry.heightMm);
  const d = millimetersToScene(geometry.depthMm);
  return <group>
    <RoundedBox args={[w, h, d]} radius={Math.min(w, h, d) * 0.16} smoothness={3} castShadow receiveShadow onClick={style.onClick}>
      <Surface color="#353c3b" opacity={style.opacity} roughness={0.42} metalness={0.22} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.025} color="#a0d4b5" />}
    </RoundedBox>
    <Part args={[w * 0.28, h * 0.2, d * 0.1]} position={[w * 0.2, h * 0.18, d / 2 + 0.0001]} style={style} color="#87bfa7" />
    {[-1, 1].map((x) => <Part key={x} args={[w * 0.26, h * 0.4, d * 0.18]} position={[x * w * 0.4, -h * 0.22, -d * 0.42]} style={style} color="#252b2a" />)}
  </group>;
}

export function GeometryMesh({ component, style }: { component: TwinComponent; style: MeshStyle }) {
  const geometry = component.geometry;
  switch (geometry.kind) {
    case "group": return null;
    case "carton": return <Carton geometry={geometry} style={style} />;
    case "bottle": return <Bottle geometry={geometry} style={style} />;
    case "divider-grid": return <DividerGrid geometry={geometry} style={style} />;
    case "pulp-tray": return <PulpTray geometry={geometry} style={style} />;
    case "pallet": return <Pallet geometry={geometry} style={style} />;
    case "sleeve": return <Sleeve geometry={geometry} style={style} />;
    case "stretch-wrap": return <StretchWrap geometry={geometry} style={style} />;
    case "corner-protector": return <CornerProtector geometry={geometry} style={style} />;
    case "crate": return <Crate geometry={geometry} style={style} />;
    case "sensor": return <Sensor geometry={geometry} style={style} />;
    case "rounded-box": return <RoundedBox args={[millimetersToScene(geometry.widthMm), millimetersToScene(geometry.heightMm), millimetersToScene(geometry.depthMm)]} radius={millimetersToScene(geometry.radiusMm)} smoothness={4} castShadow receiveShadow onClick={style.onClick} onPointerOver={style.onPointerOver} onPointerOut={style.onPointerOut}>
      <Surface color={style.color} opacity={style.opacity} roughness={component.material.roughness} metalness={component.material.metalness} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.012} color="#a0d4b5" />}
    </RoundedBox>;
    case "cylinder": return <mesh castShadow receiveShadow onClick={style.onClick} onPointerOver={style.onPointerOver} onPointerOut={style.onPointerOut}>
      <cylinderGeometry args={[millimetersToScene(geometry.diameterMm / 2), millimetersToScene(geometry.diameterMm / 2), millimetersToScene(geometry.heightMm), 32]} />
      <Surface color={style.color} opacity={style.opacity} roughness={component.material.roughness} metalness={component.material.metalness} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.012} color="#a0d4b5" />}
    </mesh>;
    case "sheet": return <Part args={[millimetersToScene(geometry.widthMm), millimetersToScene(geometry.heightMm), millimetersToScene(Math.max(geometry.depthMm, 1))]} position={[0, 0, 0]} style={style} />;
    case "cushion": return <RoundedBox args={[millimetersToScene(geometry.widthMm), millimetersToScene(geometry.heightMm), millimetersToScene(geometry.depthMm)]} radius={millimetersToScene(geometry.bevelMm)} smoothness={4} castShadow receiveShadow onClick={style.onClick}>
      <Surface color={style.color} opacity={style.opacity} roughness={0.98} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.012} color="#a0d4b5" />}
    </RoundedBox>;
    case "flexible": return <mesh scale={[millimetersToScene(geometry.widthMm / 2), millimetersToScene(geometry.heightMm / 2), millimetersToScene(geometry.depthMm / 2)]} castShadow receiveShadow onClick={style.onClick}>
      <sphereGeometry args={[1, 20, 14]} />
      <Surface color={style.color} opacity={style.opacity} roughness={0.95} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.018} color="#a0d4b5" />}
    </mesh>;
    case "irregular": return <mesh scale={[millimetersToScene(geometry.widthMm / 2), millimetersToScene(geometry.heightMm / 2), millimetersToScene(geometry.depthMm / 2)]} castShadow receiveShadow onClick={style.onClick}>
      <dodecahedronGeometry args={[1, 1]} />
      <Surface color={style.color} opacity={style.opacity} roughness={0.93} wireframe={style.wireframe} clippingPlane={style.clippingPlane} />
      {style.selected && <Edges scale={1.02} color="#a0d4b5" />}
    </mesh>;
  }
}

export function layerColor(component: TwinComponent, primaryLayer: TwinLayerId | "structure"): string {
  if (primaryLayer === "structure") return component.material.color;
  if (primaryLayer === "materials") {
    const family = component.material.family.toLowerCase();
    if (family.includes("fibre") || family.includes("fiber") || family.includes("paper")) return "#ba9366";
    if (family.includes("glass")) return "#a7804f";
    if (family.includes("metal")) return "#9e9a82";
    if (family.includes("plastic") || family.includes("polymer")) return "#66706d";
    return "#7b817a";
  }
  if (primaryLayer === "physics") return component.roles.includes("load-distribution") ? "#7298c6" : "#8a9eb3";
  if (primaryLayer === "risk") return "#c88655";
  if (primaryLayer === "circularity") return component.material.family.toLowerCase().includes("fibre") ? "#8fbd78" : "#858f78";
  if (primaryLayer === "economics") return "#b7a371";
  if (primaryLayer === "experience") return component.roles.includes("accessibility") ? "#b393e2" : "#85808f";
  return "#8bc5b2";
}

export function geometryOpacity(component: TwinComponent, xray: boolean, opacity: { shell: number; product: number; protection: number }): number {
  if (component.investigativelyExcluded) return 0.28;
  if (!xray) return component.material.transparency > 0 ? 1 : 1;
  if (component.geometry.kind === "carton" || component.componentType === "carton" || component.componentType === "punnet") return opacity.shell;
  if (component.isProduct) return opacity.product;
  return opacity.protection;
}
