import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  MeshTransmissionMaterial,
  Sparkles,
  ContactShadows,
  Float,
} from "@react-three/drei";
import * as THREE from "three";

function squircleGeometry(size: number, depth: number, exponent: number) {
  const shape = new THREE.Shape();
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / exponent) * size;
    const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / exponent) * size;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.16,
    bevelSegments: 10,
    steps: 1,
  });
  geo.center();
  return geo;
}

function GlassPiece({
  position,
  rotation,
  geometry,
  tint,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  geometry: THREE.BufferGeometry;
  tint: string;
}) {
  return (
    <mesh position={position} rotation={rotation} geometry={geometry}>
      <MeshTransmissionMaterial
        samples={10}
        resolution={1024}
        transmission={1}
        thickness={0.85}
        roughness={0.0}
        ior={1.45}
        chromaticAberration={0.18}
        anisotropy={0.1}
        distortion={0.0}
        distortionScale={0.0}
        temporalDistortion={0.0}
        attenuationColor={tint}
        attenuationDistance={4.5}
        color={"#ffffff"}
        clearcoat={1}
        clearcoatRoughness={0.0}
      />
    </mesh>
  );
}

function Sculpture() {
  const group = useRef<THREE.Group>(null);

  const geo = useMemo(() => squircleGeometry(1.05, 0.95, 4.2), []);

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.rotation.y = Math.sin(t * 0.25) * 0.5;
    group.current.rotation.x = Math.sin(t * 0.18) * 0.12;
    group.current.position.y = Math.sin(t * 0.5) * 0.08;
  });

  return (
    <group ref={group}>
      <GlassPiece
        geometry={geo}
        tint={"#fff3e2"}
        position={[-0.85, 0.85, 0.0]}
        rotation={[0, 0, 0]}
      />
      <GlassPiece
        geometry={geo}
        tint={"#ffe8d2"}
        position={[0.85, -0.85, -0.1]}
        rotation={[0, 0, 0]}
      />
      <Sparkles
        count={26}
        scale={[4, 4, 2]}
        size={2.5}
        speed={0.25}
        opacity={0.35}
        color={"#ffd9a8"}
      />
    </group>
  );
}

export default function GlassPuzzleScene() {
  return (
    <Canvas
      style={{ width: "100%", height: "100%" }}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6.5], fov: 35 }}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={["#e6e4d8"]} />
      <fog attach="fog" args={["#e6e4d8", 10, 20]} />

      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 5]} intensity={2.4} color={"#fffaf0"} />
      <directionalLight position={[-5, 2, 3]} intensity={1.0} color={"#ffeed9"} />
      <pointLight position={[0, -3, 4]} intensity={1.0} color={"#fff6ea"} />
      <pointLight position={[3, 3, -4]} intensity={1.2} color={"#ffe3c4"} />

      <Float speed={1.1} rotationIntensity={0.15} floatIntensity={0.25}>
        <Sculpture />
      </Float>

      <ContactShadows
        position={[0, -2.2, 0]}
        opacity={0.35}
        scale={10}
        blur={2.8}
        far={4}
        color={"#6b6a60"}
      />

      <Environment preset="apartment" />

      <OrbitControls
        enablePan={false}
        minDistance={4}
        maxDistance={11}
        enableDamping
        dampingFactor={0.05}
      />
    </Canvas>
  );
}