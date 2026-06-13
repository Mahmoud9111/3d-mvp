import { useRef, useMemo } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import {
  OrbitControls,
  Environment,
  Float,
  TorusKnot,
  Sparkles,
} from "@react-three/drei"
import * as THREE from "three"

function Knot() {
  const group = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.PointLight>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (group.current) {
      group.current.rotation.y = t * 0.18
      group.current.rotation.z = Math.sin(t * 0.15) * 0.1
    }
    if (glowRef.current) {
      glowRef.current.intensity = 6 + Math.sin(t * 1.4) * 2
    }
  })

  return (
    <group ref={group}>
      {/* Glossy obsidian body */}
      <TorusKnot args={[1, 0.16, 320, 48, 2, 5]}>
        <meshPhysicalMaterial
          color="#050506"
          metalness={0.95}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          reflectivity={1}
          envMapIntensity={1.6}
        />
      </TorusKnot>

      {/* Inner emissive violet core, slightly smaller tube */}
      <TorusKnot args={[1, 0.08, 320, 32, 2, 5]}>
        <meshStandardMaterial
          color="#9d4bff"
          emissive="#7b2cff"
          emissiveIntensity={2.4}
          roughness={0.5}
          metalness={0}
          toneMapped={false}
        />
      </TorusKnot>

      {/* Internal point light casting violet glow */}
      <pointLight
        ref={glowRef}
        color="#8b3dff"
        intensity={6}
        distance={6}
        position={[0, 0, 0]}
      />
    </group>
  )
}

export default function Scene() {
  const sparkleColor = useMemo(() => new THREE.Color("#9d5bff"), [])

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5], fov: 42 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#0a0a0c"]} />
      <fog attach="fog" args={["#0a0a0c", 6, 14]} />

      {/* Key light — crisp cool specular */}
      <spotLight
        position={[5, 6, 5]}
        angle={0.5}
        penumbra={0.8}
        intensity={60}
        color="#dfe6ff"
        distance={20}
      />
      {/* Fill — soft violet */}
      <pointLight position={[-5, -2, 3]} intensity={12} color="#6a2fb0" />
      {/* Rim light — backlight edge */}
      <spotLight
        position={[-3, 3, -6]}
        angle={0.7}
        penumbra={1}
        intensity={40}
        color="#b48bff"
      />
      <ambientLight intensity={0.08} />

      <Float speed={1.2} rotationIntensity={0.2} floatIntensity={0.4}>
        <Knot />
      </Float>

      <Sparkles
        count={40}
        scale={6}
        size={2}
        speed={0.3}
        opacity={0.5}
        color={sparkleColor}
      />

      <Environment preset="night" />

      <OrbitControls
        enablePan={false}
        minDistance={3}
        maxDistance={9}
        autoRotate
        autoRotateSpeed={0.4}
      />
    </Canvas>
  )
}