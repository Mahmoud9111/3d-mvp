import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment, Float } from "@react-three/drei";
import { useRef, useMemo } from "react";
import * as THREE from "three";

const DIRECTIONS: [number, number, number][] = (() => {
  const a = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [1, 1, 1],
    [1, 1, -1],
    [1, -1, 1],
    [1, -1, -1],
    [-1, 1, 1],
    [-1, 1, -1],
    [-1, -1, 1],
    [-1, -1, -1],
  ];
  return a.map((d) => {
    const v = new THREE.Vector3(d[0], d[1], d[2]).normalize();
    return [v.x, v.y, v.z];
  });
})();

function Rod({
  dir,
  length,
  radius,
}: {
  dir: [number, number, number];
  length: number;
  radius: number;
}) {
  const quat = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const target = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, target);
    return q;
  }, [dir]);

  return (
    <group quaternion={quat}>
      <mesh position={[0, length / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, length, 48, 1, false]} />
        <meshPhysicalMaterial
          color="#000000"
          roughness={1.12}
          metalness={2}
          clearcoat={1}
          clearcoatRoughness={0.4}
          sheen={0.3}
          envMapIntensity={1.4}
        />
      </mesh>

    </group>
  );
}

function Jack({
  scale = 1,
  length = 1.6,
  radius = 0.42,
}: {
  scale?: number;
  length?: number;
  radius?: number;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.rotation.y = t * 0.18;
    ref.current.rotation.x = Math.sin(t * 0.13) * 0.25;
    ref.current.rotation.z = Math.cos(t * 0.1) * 0.12;
  });
  return (
    <group ref={ref} scale={scale}>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[radius * 1.25, 48, 32]} />
        <meshPhysicalMaterial
          color="#0a0a0a"
          roughness={0.12}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.04}
          sheen={0.3}
          envMapIntensity={1.4}
        />
      </mesh>
      {DIRECTIONS.map((d, i) => (
        <Rod key={i} dir={d} length={length} radius={radius} />
      ))}
    </group>
  );
}

export default function Scene() {
  return (
    <Canvas
      style={{ width: "100%", height: "100%" }}
      dpr={[1, 2]}
      shadows
      camera={{ position: [0, 0.6, 6.5], fov: 42 }}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <color attach="background" args={["#0c0e12"]} />
      <fog attach="fog" args={["#0c0e12", 9, 20]} />

      {/* key light */}
      <spotLight
        position={[6, 7, 6]}
        angle={0.5}
        penumbra={0.9}
        intensity={120}
        color="#dfe4ea"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      {/* fill */}
      <directionalLight position={[-5, 2, 3]} intensity={1.1} color="#7a8290" />
      {/* rim */}
      <pointLight position={[-4, -3, -5]} intensity={40} color="#aab2bd" />
      <ambientLight intensity={0.12} />

      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.3}>
        <Jack scale={1} length={1.7} radius={0.42} />
      </Float>

      <Environment preset="warehouse" environmentIntensity={0.4} />

      <OrbitControls
        enablePan={false}
        minDistance={4}
        maxDistance={11}
        autoRotate
        autoRotateSpeed={0.3}
      />
    </Canvas>
  );
}