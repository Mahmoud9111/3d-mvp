import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  RoundedBox,
  Cylinder,
  Circle,
  Text,
  Edges,
  Float,
} from "@react-three/drei";
import * as THREE from "three";

const GUNMETAL = "#3a3d42";
const PANEL = "#0a0b0d";
const RUBBER = "#141518";
const NEON = "#1e90ff";
const COBALT = "#2f7ff0";
const SILVER = "#9aa0a6";

type Vec = [number, number, number];

function RubberButton({
  pos,
  size = 1.05,
  icon,
}: {
  pos: Vec;
  size?: number;
  icon?: string;
}) {
  return (
    <group position={pos}>
      <RoundedBox args={[size, size, 0.34]} radius={0.16} smoothness={6}>
        <meshStandardMaterial
          color={RUBBER}
          roughness={0.85}
          metalness={0.1}
        />
      </RoundedBox>
      {/* concave inset */}
      <RoundedBox
        args={[size * 0.82, size * 0.82, 0.16]}
        radius={0.13}
        smoothness={6}
        position={[0, 0, 0.12]}
      >
        <meshStandardMaterial color={"#1c1d21"} roughness={0.95} metalness={0.05} />
      </RoundedBox>
      {icon && (
        <Text
          position={[0, 0, 0.22]}
          fontSize={0.3}
          color="#f4f6f8"
          anchorX="center"
          anchorY="middle"
        >
          {icon}
        </Text>
      )}
    </group>
  );
}

function HexScrew({ pos }: { pos: Vec }) {
  return (
    <group position={pos}>
      <Cylinder args={[0.13, 0.13, 0.08, 6]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color={"#050506"} roughness={0.2} metalness={0.9} />
      </Cylinder>
      <Cylinder
        args={[0.09, 0.09, 0.04, 6]}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, 0.05]}
      >
        <meshStandardMaterial color={"#18191c"} roughness={0.3} metalness={0.8} />
      </Cylinder>
    </group>
  );
}

function Knob({ pos }: { pos: Vec }) {
  return (
    <group position={pos}>
      <Cylinder args={[0.6, 0.62, 0.42, 64]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.05]}>
        <meshStandardMaterial color={COBALT} roughness={0.55} metalness={0.2} />
      </Cylinder>
      {/* indicator line */}
      <RoundedBox
        args={[0.04, 1.18, 0.02]}
        radius={0.01}
        position={[0, 0, 0.28]}
      >
        <meshStandardMaterial color={"#1b5fc0"} roughness={0.4} />
      </RoundedBox>
    </group>
  );
}

function Encoder({ pos }: { pos: Vec }) {
  const ring = useRef<THREE.Group>(null!);
  useFrame((s) => {
    if (ring.current) ring.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.4) * 0.25;
  });
  return (
    <group position={pos}>
      <group ref={ring}>
        <Cylinder args={[0.54, 0.54, 0.4, 40]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.05]}>
          <meshStandardMaterial color={SILVER} roughness={0.35} metalness={0.95} />
          <Edges threshold={15} color={"#cfd4d8"} />
        </Cylinder>
      </group>
      <Cylinder args={[0.34, 0.34, 0.44, 40]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1]}>
        <meshStandardMaterial color={"#26282c"} roughness={0.5} metalness={0.7} />
      </Cylinder>
    </group>
  );
}

function PublishButton({ pos }: { pos: Vec }) {
  const mat = useRef<THREE.MeshPhysicalMaterial>(null!);
  useFrame((s) => {
    if (mat.current)
      mat.current.emissiveIntensity = 0.55 + Math.sin(s.clock.elapsedTime * 1.5) * 0.18;
  });
  return (
    <group position={pos}>
      <RoundedBox args={[2.35, 1.05, 0.36]} radius={0.28} smoothness={8}>
        <meshPhysicalMaterial
          ref={mat}
          color={"#3ea6ff"}
          emissive={"#1e7fe0"}
          emissiveIntensity={0.6}
          roughness={0.15}
          metalness={0.0}
          transmission={0.25}
          thickness={0.5}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </RoundedBox>
      <Text
        position={[0, 0, 0.22]}
        fontSize={0.3}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.02}
      >
        Publish
      </Text>
    </group>
  );
}

function ControlPad() {
  const group = useRef<THREE.Group>(null!);
  const neon = useRef<THREE.MeshStandardMaterial>(null!);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y = Math.sin(t * 0.3) * 0.12;
      group.current.rotation.x = -0.1 + Math.sin(t * 0.22) * 0.05;
    }
    if (neon.current)
      neon.current.emissiveIntensity = 1.6 + Math.sin(t * 1.2) * 0.4;
  });

  // Uniform 4x4 grid: equal pitch on both axes, equal outer margin.
  const PITCH = 1.28;
  const cols = useMemo(
    () => [-1.5 * PITCH, -0.5 * PITCH, 0.5 * PITCH, 1.5 * PITCH],
    []
  );
  const rows = useMemo(
    () => [1.5 * PITCH, 0.5 * PITCH, -0.5 * PITCH, -1.5 * PITCH],
    []
  );

  return (
    <group ref={group}>
      {/* Outer gunmetal frame */}
      <RoundedBox args={[6.5, 6.5, 0.7]} radius={0.55} smoothness={10} position={[0, 0, -0.15]}>
        <meshStandardMaterial color={GUNMETAL} roughness={0.4} metalness={0.95} />
        <Edges threshold={20} color={"#7d828a"} />
      </RoundedBox>

      {/* Neon blue rim layer */}
      <RoundedBox args={[5.75, 5.75, 0.4]} radius={0.42} smoothness={8} position={[0, 0, 0.12]}>
        <meshStandardMaterial
          ref={neon}
          color={NEON}
          emissive={NEON}
          emissiveIntensity={1.8}
          roughness={0.3}
          metalness={0.2}
        />
      </RoundedBox>

      {/* Black anodized panel */}
      <RoundedBox args={[5.5, 5.5, 0.35]} radius={0.32} smoothness={8} position={[0, 0, 0.2]}>
        <meshStandardMaterial color={PANEL} roughness={0.7} metalness={0.35} />
      </RoundedBox>

      {/* Corner hex screws */}
      <HexScrew pos={[-2.35, 2.35, 0.4]} />
      <HexScrew pos={[2.35, 2.35, 0.4]} />
      <HexScrew pos={[-2.35, -2.35, 0.4]} />
      <HexScrew pos={[2.35, -2.35, 0.4]} />

      <group position={[0, 0, 0.45]}>
        {/* Row 1 */}
        <Knob pos={[cols[0], rows[0], 0.1]} />
        <RubberButton pos={[cols[1], rows[0], 0]} icon="⧉" />
        <RubberButton pos={[cols[2], rows[0], 0]} icon="✦" />
        <Encoder pos={[cols[3], rows[0], 0.1]} />

        {/* Row 2 */}
        <RubberButton pos={[cols[0], rows[1], 0]} icon="+" />
        <RubberButton pos={[cols[1], rows[1], 0]} icon="∞" />
        <RubberButton pos={[cols[2], rows[1], 0]} icon="T" />
        <RubberButton pos={[cols[3], rows[1], 0]} icon="✚" />

        {/* Row 3 */}
        <RubberButton pos={[cols[0], rows[2], 0]} icon="✤" />
        <RubberButton pos={[cols[1], rows[2], 0]} icon="▤" />
        <RubberButton pos={[cols[2], rows[2], 0]} icon="■" />
        <RubberButton pos={[cols[3], rows[2], 0]} icon="◌" />

        {/* Row 4 */}
        <group position={[cols[0], rows[3], 0]}>
          <Cylinder args={[0.42, 0.42, 0.3, 48]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color={"#141518"} roughness={0.8} metalness={0.1} />
          </Cylinder>
          <Text position={[0, 0, 0.2]} fontSize={0.28} color="#fff" anchorX="center" anchorY="middle">
            ◢
          </Text>
        </group>

        {/* Publish spans the two middle columns of row 4 */}
        <PublishButton pos={[(cols[1] + cols[2]) / 2, rows[3], 0]} />
        <RubberButton pos={[cols[3], rows[3], 0]} icon="▶" />

        {/* indicator LEDs */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-2.45 + i * 0.13, -1.5 - i * 0.02, 0.05]} rotation={[0, 0, 0.5]}>
            <boxGeometry args={[0.12, 0.04, 0.02]} />
            <meshStandardMaterial color={"#dfe3e6"} emissive={"#ffffff"} emissiveIntensity={0.6} />
          </mesh>
        ))}

        {/* side micro text */}
        <Text
          position={[-2.55, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          fontSize={0.12}
          color="#cfd4d8"
          anchorX="center"
        >
          Work Louder x Framer © 2025
        </Text>
        <Text position={[0, 2.45, 0]} fontSize={0.2} color="#cfd4d8" anchorX="center">
          ↑
        </Text>
        <Text position={[0, -2.45, 0]} fontSize={0.14} color="#cfd4d8" anchorX="center">
          Just publish it
        </Text>
      </group>
    </group>
  );
}

export default function Scene() {
  return (
    <Canvas
      style={{ width: "100%", height: "100%" }}
      dpr={[1, 2]}
      shadows
      camera={{ position: [0, 0, 11], fov: 38 }}
    >
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 14, 26]} />

      {/* Key light */}
      <directionalLight position={[4, 7, 6]} intensity={2.2} color={"#ffffff"} castShadow />
      {/* Fill */}
      <directionalLight position={[-6, -2, 4]} intensity={0.6} color={"#9fc0ff"} />
      {/* Rim blue */}
      <directionalLight position={[0, 0, -6]} intensity={1.4} color={NEON} />
      <ambientLight intensity={0.25} />
      <pointLight position={[0, -2, 4]} intensity={1.2} color={"#3ea6ff"} distance={9} />

      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.4}>
        <ControlPad />
      </Float>

      <Environment preset="city" />

      <OrbitControls
        enablePan={false}
        minDistance={8}
        maxDistance={16}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(2 * Math.PI) / 3}
      />
    </Canvas>
  );
}