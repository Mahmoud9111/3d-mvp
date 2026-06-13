import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  RoundedBox,
  Circle,
  Float,
  Edges,
  Sparkles,
} from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";

// ============================================================
// RGB FRAME SETTINGS — every knob for the ring, tweak in place
// ============================================================
const FRAME = {
  // --- shape ---
  size: 1.42, // overall radius of the ring
  roundness: 7.2, // 2 = circle, 4 = rounded square, 10 = nearly sharp square
  segments: 256, // outline resolution (more = smoother corners)
  thickness: 0.2, // bar height across the ring
  depth: 0.36, // bar depth front-to-back
  z: 0.5, // how far the ring sits in front of the body

  // --- colors ---
  saturation: 0.7, // 0 = grey … 1 = vivid
  lightness: 0.6, // 0 = black … 1 = white (keep mid for no contrast)
  hueShift: 0, // rotate the whole palette, in degrees

  // --- glow ---
  emissive: 0.2, // emissive intensity; raise above ~1 to feed the bloom pass
  colorBoost: 10, // how bright the bar surface itself is tinted
  roughness: 0.15,
  metalness: 0.1,

  // --- animation (the clock line) ---
  speed: 26, // degrees per second the gradient travels
  direction: 1 as 1 | -1, // 1 = forward, -1 = reverse
};

// rounded-square (superellipse) point
function superPoint(deg: number, R: number, n: number) {
  const t = (deg * Math.PI) / 180;
  const ct = Math.cos(t);
  const st = Math.sin(t);
  const x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / n) * R;
  const y = Math.sign(st) * Math.pow(Math.abs(st), 2 / n) * R;
  return new THREE.Vector2(x, y);
}

// One continuous ring mesh; the gradient is computed PER PIXEL in the shader
// (hue = angle around the ring + time), so it is perfectly smooth in both
// space and time — no per-bar color steps.
function RGBFrame() {
  const geometry = useMemo(() => {
    const outer: THREE.Vector2[] = [];
    const inner: THREE.Vector2[] = [];
    for (let i = 0; i < FRAME.segments; i++) {
      const a = (i / FRAME.segments) * 360;
      outer.push(superPoint(a, FRAME.size + FRAME.thickness / 2, FRAME.roundness));
      inner.push(superPoint(a, FRAME.size - FRAME.thickness / 2, FRAME.roundness));
    }
    const shape = new THREE.Shape(outer);
    shape.holes.push(new THREE.Path(inner.reverse()));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: FRAME.depth,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -FRAME.depth / 2);
    return geo;
  }, []);

  const uTime = useRef({ value: 0 });

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      roughness: FRAME.roughness,
      metalness: FRAME.metalness,
    });
    // inject the animated hue sweep into the standard material
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 vRing;"
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRing = position.xy;"
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec2 vRing;
uniform float uTime;
vec3 ringColor() {
  float deg = degrees(atan(vRing.y, vRing.x));
  float h = fract((deg + ${FRAME.hueShift.toFixed(4)} + uTime * ${(
            FRAME.speed * FRAME.direction
          ).toFixed(4)}) / 360.0);
  vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  vec3 srgb = ${FRAME.lightness.toFixed(4)} + ${FRAME.saturation.toFixed(
            4
          )} * (rgb - 0.5) * (1.0 - abs(2.0 * ${FRAME.lightness.toFixed(4)} - 1.0));
  return pow(srgb, vec3(2.2)); // sRGB -> linear
}`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  diffuseColor.rgb = ringColor() * ${FRAME.colorBoost.toFixed(4)};`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
  totalEmissiveRadiance = ringColor() * ${FRAME.emissive.toFixed(4)};`
        );
    };
    return m;
  }, [uTime]);

  useFrame(({ clock }) => {
    uTime.current.value = clock.elapsedTime;
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, 0, FRAME.z]}
    />
  );
}

function DisplayGrid() {
  const lines = [];
  const span = 1.0;
  const count = 5;
  for (let i = 0; i <= count; i++) {
    const p = -span + (2 * span * i) / count;
    lines.push(
      <mesh key={`v${i}`} position={[p, 0, 0]}>
        <boxGeometry args={[0.01, span * 2, 0.005]} />
        <meshStandardMaterial
          color="#1c2230"
          emissive="#243042"
          emissiveIntensity={0.5}
          roughness={0.4}
        />
      </mesh>,
      <mesh key={`h${i}`} position={[0, p, 0]}>
        <boxGeometry args={[span * 2, 0.01, 0.005]} />
        <meshStandardMaterial
          color="#1c2230"
          emissive="#243042"
          emissiveIntensity={0.5}
          roughness={0.4}
        />
      </mesh>
    );
  }
  return <group position={[0, 0, 0.71]}>{lines}</group>;
}

function Eye({ x }: { x: number }) {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (ref.current)
      ref.current.emissiveIntensity = 3 + Math.sin(clock.elapsedTime * 2) * 0.5;
  });
  return (
    <group position={[x, -0.06, 0.73]}>
      <Circle args={[0.17, 48]}>
        <meshStandardMaterial
          ref={ref}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={3.2}
          roughness={0.2}
        />
      </Circle>
      <Circle args={[0.28, 48]} position={[0, 0, -0.01]}>
        <meshBasicMaterial color="#bcd6ff" transparent opacity={0.12} />
      </Circle>
    </group>
  );
}

function SideModule({ side }: { side: 1 | -1 }) {
  return (
    <group position={[side * 1.82, -0.02, -0.475]}>
      {/* pipe connecting the ear to the body */}
      <mesh position={[-side * 0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.13, 0.13, 0.55, 24]} />
        <meshStandardMaterial color="#0c0d10" roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.28, 40]} />
        <meshStandardMaterial color="#141519" roughness={0.55} metalness={0.6} />
      </mesh>
      <mesh
        position={[side * 0.15, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.31, 0.28, 0.05, 40]} />
        <meshStandardMaterial color="#2a2c34" roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh
        position={[side * 0.18, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.18, 0.18, 0.03, 32]} />
        <meshStandardMaterial color="#0a0b0e" roughness={0.2} metalness={0.4} />
      </mesh>
    </group>
  );
}

function Cable() {
  return (
    <mesh position={[-1.62, -0.5, 0.35]} rotation={[Math.PI / 2, 0, -0.5]}>
      <torusGeometry args={[0.34, 0.045, 16, 40, Math.PI * 1.1]} />
      <meshStandardMaterial color="#0c0d10" roughness={0.5} metalness={0.5} />
    </mesh>
  );
}

function Robot() {
  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.4}>
      <group>
        {/* main body */}
        <RoundedBox
          args={[3.2, 3.2, 2.2]}
          radius={0.32}
          smoothness={8}
          position={[0, 0, -0.475]}
        >
          <meshStandardMaterial
            color="#16171b"
            roughness={0.62}
            metalness={0.5}
          />
          <Edges threshold={20} color="#33363f" />
        </RoundedBox>

        {/* bezel ring behind RGB */}
        <RoundedBox
          args={[3.05, 3.05, 0.3]}
          radius={0.3}
          smoothness={6}
          position={[0, 0, 0.45]}
        >
          <meshStandardMaterial color="#0c0d10" roughness={0.55} metalness={0.5} />
        </RoundedBox>

        <RGBFrame />

        {/* glossy display panel */}
        <RoundedBox
          args={[2.35, 2.35, 0.22]}
          radius={0.22}
          smoothness={6}
          position={[0, 0, 0.6]}
        >
          <meshPhysicalMaterial
            color="#050608"
            roughness={0.12}
            metalness={0.3}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </RoundedBox>

        <DisplayGrid />
        <Eye x={-0.42} />
        <Eye x={0.42} />

        <SideModule side={1} />
        <SideModule side={-1} />
        <Cable />

        <Sparkles
          count={18}
          scale={[3, 3, 0.5]}
          position={[0, 0, 0.8]}
          size={1.5}
          speed={0.3}
          color="#7fd8ff"
          opacity={0.4}
        />
      </group>
    </Float>
  );
}

function BackdropGrid() {
  const lines = [];
  const n = 9;
  const s = 7;
  for (let i = 0; i <= n; i++) {
    const p = -s + (2 * s * i) / n;
    const strong = i === Math.floor(n / 2);
    lines.push(
      <mesh key={`bv${i}`} position={[p, 0, 0]}>
        <boxGeometry args={[0.015, s * 2, 0.01]} />
        <meshBasicMaterial color={strong ? "#2a3140" : "#171a22"} />
      </mesh>,
      <mesh key={`bh${i}`} position={[0, p, 0]}>
        <boxGeometry args={[s * 2, 0.015, 0.01]} />
        <meshBasicMaterial color={strong ? "#2a3140" : "#171a22"} />
      </mesh>
    );
  }
  return <group position={[0, 0, -3]}>{lines}</group>;
}

export default function Scene() {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.2, 6.4], fov: 32 }}
      style={{ width: "100%", height: "100%" }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={["#080a0e"]} />
      <fog attach="fog" args={["#080a0e", 8, 16]} />

      <ambientLight intensity={0.25} />
      <directionalLight
        position={[-4, 5, 5]}
        intensity={1.6}
        color="#cfe6ff"
      />
      <directionalLight position={[5, 1, 3]} intensity={0.7} color="#ffd9b0" />
      <pointLight position={[0, -3, 4]} intensity={0.5} color="#ffe27a" />
      <pointLight position={[-3, 2, 3]} intensity={0.5} color="#3fe0d0" />

      <BackdropGrid />
      <Robot />

      <ContactShadows
        position={[0, -2.1, 0]}
        opacity={0.5}
        scale={9}
        blur={2.6}
        far={4}
        color="#000000"
      />

      <Environment preset="city" />

      {/* bloom only catches HDR emissives (RGB frame, eyes) */}
      <EffectComposer>
        <Bloom
          mipmapBlur
          intensity={1.5}
          radius={0.55}
          luminanceThreshold={0.65}
          luminanceSmoothing={0.4}
        />
      </EffectComposer>

      <OrbitControls
        enablePan={false}
        minDistance={4.5}
        maxDistance={29}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(2 * Math.PI) / 3}
      />
    </Canvas>
  );
}