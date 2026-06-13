/**
 * Example AI-generated element — exactly the shape the generator outputs:
 * a single default-exported component that renders the whole scene, <Canvas> included.
 * Replace this with your own generated files and switch the export in ./index.ts.
 */
import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, Sparkles, MeshDistortMaterial } from "@react-three/drei";

function Blob() {
  const ref = useRef(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.25;
  });
  return (
    <Float speed={1.6} rotationIntensity={0.4} floatIntensity={1.2}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.2, 64]} />
        <MeshDistortMaterial
          color="#7c6cff"
          roughness={0.15}
          metalness={0.4}
          distort={0.35}
          speed={2}
        />
      </mesh>
    </Float>
  );
}

export default function SampleElement() {
  return (
    <Canvas
      style={{ width: "100%", height: "100%" }}
      camera={{ position: [0, 0, 5], fov: 50 }}
      dpr={[1, 2]}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} />
      <pointLight position={[-4, -2, -4]} intensity={0.6} color="#4cc9f0" />
      <Sparkles count={80} scale={6} size={2} speed={0.4} color="#9d8cff" />
      <Blob />
      <OrbitControls enablePan={false} />
    </Canvas>
  );
}
