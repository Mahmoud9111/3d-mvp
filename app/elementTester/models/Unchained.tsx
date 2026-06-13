import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  MeshTransmissionMaterial,
  Float,
} from "@react-three/drei";
import * as THREE from "three";

function makeOvalGeometry(
  a: number,
  b: number,
  r: number,
  tube: number
): THREE.TubeGeometry {
  const shape = new THREE.Shape();
  const x = b - r;
  const y = a - r;
  shape.absarc(x, y, r, 0, Math.PI / 2, false);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI, false);
  shape.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI, false);
  const pts2 = shape.getPoints(180);
  const pts3 = pts2.map((p) => new THREE.Vector3(p.x, p.y, 0));
  const curve = new THREE.CatmullRomCurve3(pts3, true, "catmullrom", 0.5);
  return new THREE.TubeGeometry(curve, 300, tube, 28, true);
}

interface LinkProps {
  position: [number, number, number];
  rotY: number;
  geom: THREE.TubeGeometry;
}

function Link({ position, rotY, geom }: LinkProps) {
  return (
    <mesh geometry={geom} position={position} rotation={[0, rotY, 0]}>
      <MeshTransmissionMaterial
        transmission={1}
        thickness={1.1}
        roughness={0.04}
        ior={1.55}
        chromaticAberration={0.9}
        anisotropicBlur={0.3}
        distortion={0.45}
        distortionScale={0.4}
        temporalDistortion={0.15}
        attenuationDistance={2.2}
        attenuationColor="#3050b0"
        color="#0a1444"
        background={new THREE.Color("#05030f")}
        samples={8}
        resolution={512}
        clearcoat={1}
        clearcoatRoughness={0.05}
      />
    </mesh>
  );
}

function Chain() {
  const group = useRef<THREE.Group>(null);
  const geom = useMemo(() => makeOvalGeometry(1.0, 0.62, 0.5, 0.15), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.z = -0.62 + Math.sin(t * 0.18) * 0.04;
      group.current.rotation.y = Math.sin(t * 0.25) * 0.18;
      group.current.rotation.x = -0.18 + Math.cos(t * 0.2) * 0.04;
    }
  });

  const spacing = 1.67;
  const links = useMemo(() => {
    const arr: LinkProps[] = [];
    const count = 4;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      arr.push({
        position: [0, offset, 0],
        rotY: i % 2 === 0 ? 0 : Math.PI / 2,
        geom,
      });
    }
    return arr;
  }, [geom]);

  return (
    <group ref={group}>
      {links.map((l, i) => (
        <Link key={i} {...l} />
      ))}
    </group>
  );
}

export default function ChainScene() {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 7.5], fov: 42 }}
      gl={{ antialias: true }}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 9, 16]} />

      {/* key light */}
      <directionalLight position={[5, 6, 5]} intensity={2.2} color="#ffffff" />
      {/* cool fill */}
      <directionalLight position={[-6, 2, 3]} intensity={1.0} color="#2a4cff" />
      {/* spectral rim lights for dispersion */}
      <pointLight position={[-4, 5, -3]} intensity={40} color="#ff3df0" distance={18} />
      <pointLight position={[5, -3, -2]} intensity={36} color="#00e5ff" distance={18} />
      <pointLight position={[-3, -4, 2]} intensity={28} color="#7a3dff" distance={16} />
      <pointLight position={[3, 4, 3]} intensity={22} color="#3dff9e" distance={16} />

      <Float speed={1.4} rotationIntensity={0.15} floatIntensity={0.4}>
        <Chain />
      </Float>

      <Environment preset="studio" background={false} environmentIntensity={0.7} />

      <OrbitControls
        enablePan={false}
        minDistance={5}
        maxDistance={12}
        autoRotate
        autoRotateSpeed={0.3}
      />
    </Canvas>
  );
}