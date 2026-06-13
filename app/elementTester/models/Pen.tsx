import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Cylinder,
  Sphere,
  Torus,
  Ring,
  Circle,
  Text,
  Float,
  GradientTexture,
} from "@react-three/drei";
import * as THREE from "three";

const BODY_COLOR = "#222427";
const DARK = "#16181a";
// deeper, more saturated orange so the emissives read orange instead of
// blowing out to yellow under ACES tone mapping
const ORANGE = "#ff5a00";

// A flat right-pointing triangle (the "play" glyph) centered on the origin.
function PlayTriangleGeometry() {
  const geometry = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.05, 0.062);
    s.lineTo(0.072, 0);
    s.lineTo(-0.05, -0.062);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  return <primitive object={geometry} attach="geometry" />;
}

function ThreadRings({
  count,
  radius,
  yStart,
  gap,
  tube = 0.012,
}: {
  count: number;
  radius: number;
  yStart: number;
  gap: number;
  tube?: number;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <Torus
          key={i}
          args={[radius, tube, 8, 64]}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, yStart - i * gap, 0]}
        >
          <meshStandardMaterial
            color={DARK}
            roughness={0.55}
            metalness={0.8}
          />
        </Torus>
      ))}
    </>
  );
}

function Knurling({
  radius,
  yCenter,
  height,
}: {
  radius: number;
  yCenter: number;
  height: number;
}) {
  const ribs = 80;
  return (
    <group position={[0, yCenter, 0]}>
      {Array.from({ length: ribs }).map((_, i) => {
        const a = (i / ribs) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]}
            rotation={[0, -a, 0]}
          >
            <boxGeometry args={[0.018, height, 0.022]} />
            <meshStandardMaterial
              color={"#1b1d1f"}
              roughness={0.7}
              metalness={0.6}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function Device() {
  const grp = useRef<THREE.Group>(null);
  const cap = useRef<THREE.Group>(null);
  const ringMat = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (grp.current) {
      grp.current.position.y = Math.sin(t * 0.6) * 0.12;
      grp.current.rotation.y = Math.sin(t * 0.25) * 0.15;
    }
    if (cap.current) {
      cap.current.position.y = 3.35 + Math.sin(t * 0.6 + 1.2) * 0.07;
      cap.current.rotation.y = t * 0.3;
    }
    if (ringMat.current) {
      ringMat.current.emissiveIntensity =
        2.4 + Math.sin(t * 1.6) * 0.5;
    }
  });

  const bodyMat = useMemo(
    () => (
      <meshStandardMaterial
        color={BODY_COLOR}
        roughness={0.62}
        metalness={0.78}
      />
    ),
    []
  );

  return (
    <group rotation={[0, 0, Math.PI * 0.21]}>
      <group ref={grp}>
        {/* main body */}
        <Cylinder args={[0.45, 0.45, 4.0, 64]} position={[0, 0, 0]}>
          {bodyMat}
        </Cylinder>

        {/* rounded top end */}
        <Sphere args={[0.45, 48, 48]} position={[0, 2.0, 0]} scale={[1, 0.5, 1]}>
          {bodyMat}
        </Sphere>

        {/* threaded top section */}
        <ThreadRings count={8} radius={0.452} yStart={2.18} gap={0.05} />

        {/* PLAY button — a raised circular puck protruding from the barrel */}
        <group position={[0, 1.4, 0.43]} rotation={[0.05, 0, 0]}>
          {/* the circular button body (cylinder laid on its side so the round
              face points outward toward the camera) */}
          <Cylinder
            args={[0.16, 0.17, 0.07, 48]}
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0, 0.02]}
          >
            <meshStandardMaterial
              color={DARK}
              roughness={0.35}
              metalness={0.6}
            />
          </Cylinder>
          {/* orange rim ring seated on the front face of the puck */}
          <Ring args={[0.16, 0.185, 48]} position={[0, 0, 0.056]}>
            <meshStandardMaterial
              color={ORANGE}
              emissive={ORANGE}
              emissiveIntensity={1.2}
            />
          </Ring>
          {/* the play triangle on the button face — slightly offset right so it
              reads optically centered */}
          <mesh position={[0.014, 0, 0.058]}>
            <PlayTriangleGeometry />
            <meshStandardMaterial
              color={ORANGE}
              emissive={ORANGE}
              emissiveIntensity={1.4}
              roughness={0.3}
              metalness={0.2}
            />
          </mesh>
        </group>

        {/* PLAY label engraved flush on the barrel surface, below the button */}
        <Text
          position={[0, 1.06, 0.452]}
          fontSize={0.07}
          color="#888c90"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.18}
        >
          PLAY
        </Text>

        {/* knurled grip lower third */}
        <Knurling radius={0.452} yCenter={-1.05} height={1.0} />

        {/* asterisk icon */}
        <Text
          position={[0, -0.75, 0.46]}
          fontSize={0.16}
          color={ORANGE}
          anchorX="center"
          anchorY="middle"
        >
          ✳
        </Text>

        {/* AT50X label */}
        <Text
          position={[0.0, -1.3, 0.45]}
          rotation={[0, 0, Math.PI / 2]}
          fontSize={0.085}
          color="#7a7e82"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.1}
        >
          AT50X
        </Text>

        {/* glowing accent ring near base */}
        <Torus
          args={[0.452, 0.018, 12, 64]}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, -1.72, 0]}
        >
          <meshStandardMaterial
            ref={ringMat}
            color={ORANGE}
            emissive={ORANGE}
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </Torus>

        {/* bottom cap section */}
        <Cylinder args={[0.43, 0.42, 0.35, 64]} position={[0, -2.0, 0]}>
          <meshStandardMaterial color={DARK} roughness={0.5} metalness={0.85} />
        </Cylinder>
        <Sphere
          args={[0.42, 48, 48]}
          position={[0, -2.15, 0]}
          scale={[1, 0.45, 1]}
        >
          <meshStandardMaterial color={DARK} roughness={0.5} metalness={0.85} />
        </Sphere>
        {/* faint orange under-glow on base */}
        <Circle
          args={[0.4, 48]}
          position={[0, -2.28, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            color={ORANGE}
            emissive={ORANGE}
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </Circle>
      </group>

      {/* detached floating cap */}
      <group ref={cap} position={[0, 3.35, 0]}>
        <Cylinder args={[0.5, 0.5, 0.5, 64]}>
          <meshStandardMaterial
            color={BODY_COLOR}
            roughness={0.6}
            metalness={0.8}
          />
        </Cylinder>
        {/* rounded cap top */}
        <Sphere args={[0.5, 48, 48]} position={[0, 0.25, 0]} scale={[1, 0.4, 1]}>
          <meshStandardMaterial
            color={BODY_COLOR}
            roughness={0.6}
            metalness={0.8}
          />
        </Sphere>
        {/* inner threading visible */}
        <Cylinder args={[0.44, 0.44, 0.46, 48, 1, true]}>
          <meshStandardMaterial
            color={"#101113"}
            roughness={0.5}
            metalness={0.7}
            side={THREE.BackSide}
          />
        </Cylinder>
        <ThreadRings
          count={4}
          radius={0.44}
          yStart={0.12}
          gap={0.07}
          tube={0.01}
        />
      </group>
    </group>
  );
}

export default function Scene() {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.5, 9], fov: 38 }}
      style={{ width: "100%", height: "100%" }}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <color attach="background" args={["#0a0b0c"]} />
      <fog attach="fog" args={["#0a0b0c", 11, 22]} />

      {/* gradient backdrop */}
      <mesh position={[0, 0, -8]} scale={[40, 30, 1]}>
        <planeGeometry />
        <meshBasicMaterial>
          <GradientTexture
            stops={[0, 0.5, 1]}
            colors={["#26282b", "#141517", "#050506"]}
          />
        </meshBasicMaterial>
      </mesh>

      {/* key light - warm from upper left */}
      <spotLight
        position={[-6, 8, 6]}
        angle={0.5}
        penumbra={1}
        intensity={120}
        color="#fff0e0"
        distance={30}
      />
      {/* fill - cool soft */}
      <directionalLight position={[5, 2, 4]} intensity={0.8} color="#7090b0" />
      {/* rim accent - orange from behind */}
      <pointLight position={[3, -2, -3]} intensity={30} color={ORANGE} distance={15} />
      <ambientLight intensity={0.15} />

      <Float speed={1.4} rotationIntensity={0.15} floatIntensity={0.3}>
        <Device />
      </Float>

      <ContactShadows
        position={[0, -3.4, 0]}
        opacity={0.55}
        scale={18}
        blur={3}
        far={8}
        color="#000000"
      />

      <Environment preset="studio" />

      <OrbitControls
        enablePan={false}
        minDistance={5}
        maxDistance={14}
        autoRotate
        autoRotateSpeed={0.3}
      />
    </Canvas>
  );
}