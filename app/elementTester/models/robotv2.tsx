import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Float,
  Torus,
  Sphere,
  Cylinder,
  GradientTexture,
} from "@react-three/drei";
import * as THREE from "three";

const domeVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const domeFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  uniform float uTime;
  void main(){
    vec3 N = normalize(vNormal);
    float fres = pow(1.0 - max(dot(N, normalize(vView)), 0.0), 2.0);

    // spatial gradient across the dome (top-left to bottom-right drift)
    float g = clamp(N.y * 0.5 + N.x * 0.3 + 0.5 + fres * 0.25, 0.0, 1.0);
    g += sin(uTime * 0.5 + N.x * 2.0) * 0.08;

    // look A: cyan / lime, look B: pink / violet
    vec3 colA = mix(vec3(0.72, 0.98, 0.45), vec3(0.25, 0.95, 0.88), g);
    vec3 colB = mix(vec3(0.55, 0.40, 0.95), vec3(0.96, 0.38, 0.75), g);

    // slowly cycle between the two looks
    float phase = sin(uTime * 0.45) * 0.5 + 0.5;
    vec3 col = mix(colA, colB, smoothstep(0.15, 0.85, phase));

    col = mix(col, vec3(1.0), fres * 0.6);
    col += 0.08;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function HoloDome() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((s) => {
    if (mat.current) mat.current.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <Sphere args={[0.8, 64, 64]} position={[0, 1.59, 0]}>
      <shaderMaterial
        ref={mat}
        vertexShader={domeVertex}
        fragmentShader={domeFragment}
        uniforms={uniforms}
        toneMapped={false}
      />
    </Sphere>
  );
}

function GlassShell() {
  return (
    <Sphere args={[0.815, 48, 48]} position={[0, 1.59, 0]}>
      <meshPhysicalMaterial
        transparent
        opacity={0.25}
        roughness={0.04}
        metalness={0}
        transmission={0.6}
        thickness={0.4}
        clearcoat={1}
        clearcoatRoughness={0.05}
        ior={1.45}
        color="#ffffff"
      />
    </Sphere>
  );
}

function Eyes() {
  const glow = (
    <meshStandardMaterial
      color="#ffffff"
      emissive="#ffffff"
      emissiveIntensity={1.4}
      roughness={0.3}
      toneMapped={false}
    />
  );
  // Rounded-rectangle ("stadium") outline: semicircle arcs top and bottom
  // joined by straight sides. Sits proud of the dome, tilted to face outward.
  const r = 0.07; // corner radius (half the eye width)
  const s = 0.13; // straight side length
  const tube = 0.016;
  const eye = (x: number) => (
    <group key={x} position={[x, 1.61, 0.82]} rotation={[0, x * 1.2, 0]}>
      <Torus args={[r, tube, 16, 24, Math.PI]} position={[0, s / 2, 0]}>
        {glow}
      </Torus>
      <Torus
        args={[r, tube, 16, 24, Math.PI]}
        position={[0, -s / 2, 0]}
        rotation={[0, 0, Math.PI]}
      >
        {glow}
      </Torus>
      {[-1, 1].map((d) => (
        <Cylinder key={d} args={[tube, tube, s, 12]} position={[d * r, 0, 0]}>
          {glow}
        </Cylinder>
      ))}
    </group>
  );
  return (
    <group>
      {eye(-0.17)}
      {eye(0.17)}
    </group>
  );
}

function Robot() {
  const group = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (group.current)
      group.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.25) * 0.18;
  });

  const white = (
    <meshStandardMaterial color="#f4f4f5" roughness={0.55} metalness={0} />
  );

  return (
    <Float speed={1.4} rotationIntensity={0.12} floatIntensity={0.4}>
      <group ref={group}>
        {/* Body */}
        <Sphere args={[1.3, 64, 64]} position={[0, 0, 0]}>
          <meshStandardMaterial color="#f2f2f3" roughness={0.85} metalness={0} />
        </Sphere>

        {/* Seat ring — rests on the body surface, head dome nests in it */}
        <Torus
          args={[0.66, 0.09, 24, 64]}
          position={[0, 1.14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1, 1, 0.6]}
        >
          {white}
        </Torus>

        {/* Head glass dome (center 1.59 so the sphere meets the ring at y=1.14) */}
        <HoloDome />
        <GlassShell />
        <Eyes />

        {/* Side ear caps */}
        {[-1, 1].map((d) => (
          <Cylinder
            key={d}
            args={[0.17, 0.17, 0.16, 32]}
            position={[d * 0.82, 1.56, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            {white}
          </Cylinder>
        ))}

        {/* Antenna */}
        <Cylinder
          args={[0.012, 0.012, 0.4, 8]}
          position={[-0.45, 2.26, 0.18]}
          rotation={[0, 0, 0.25]}
        >
          <meshStandardMaterial color="#e8e8ea" roughness={0.5} />
        </Cylinder>
        <Sphere args={[0.035, 16, 16]} position={[-0.5, 2.46, 0.18]}>
          <meshStandardMaterial color="#f4f4f5" roughness={0.4} />
        </Sphere>
      </group>
    </Float>
  );
}

export default function Scene() {
  return (
    <Canvas
      dpr={[1, 2]}
      shadows
      camera={{ position: [0.6, 0.9, 6], fov: 33 }}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#e9e9ec"]} />
      <fog attach="fog" args={["#e9e9ec", 9, 18]} />

      {/* Gradient backdrop */}
      <mesh position={[0, 1, -6]} scale={[40, 24, 1]}>
        <planeGeometry />
        <meshBasicMaterial>
          <GradientTexture
            stops={[0, 0.5, 1]}
            colors={["#f6f6f8", "#e6e6ea", "#d8d8dd"]}
          />
        </meshBasicMaterial>
      </mesh>

      <group position={[0, -0.7, 0]}>
        <Robot />
        <ContactShadows
          position={[0, -1.32, 0]}
          opacity={0.45}
          scale={9}
          blur={2.6}
          far={5}
          color="#9a9aa0"
        />
      </group>

      {/* Studio lighting */}
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[4, 6, 5]}
        intensity={1.6}
        color="#ffffff"
        castShadow
      />
      <directionalLight position={[-5, 2, 3]} intensity={0.5} color="#cfe0ff" />
      <directionalLight position={[0, 3, -6]} intensity={0.9} color="#ffe8f2" />

      <Environment preset="studio" />

      <OrbitControls
        enablePan={false}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.9}
        minDistance={4}
        maxDistance={9}
        target={[0, 0.2, 0]}
      />
    </Canvas>
  );
}