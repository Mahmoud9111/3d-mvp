import { useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Float,
  Edges,
} from '@react-three/drei'
import * as THREE from 'three'

function GrooveRings({ count = 7, radius = 0.52, y = 0.9 }: { count?: number; radius?: number; y?: number }) {
  const rings = useMemo(() => Array.from({ length: count }, (_, i) => i), [count])
  return (
    <group position={[0, y, 0]}>
      {rings.map((i) => (
        <mesh key={i} position={[0, i * 0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius, 0.012, 12, 64]} />
          <meshStandardMaterial color="#1a1a1c" metalness={1} roughness={0.35} />
        </mesh>
      ))}
    </group>
  )
}

function GripSection({ count = 40, radius = 0.515, y = -0.55 }: { count?: number; radius?: number; y?: number }) {
  const slots = useMemo(() => Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2), [count])
  return (
    <group position={[0, y, 0]}>
      {slots.map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]} rotation={[0, -a, 0]}>
          <boxGeometry args={[0.02, 1.0, 0.05]} />
          <meshStandardMaterial color="#141416" metalness={1} roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

function FloatingCapComponents() {
  const grp = useRef<THREE.Group>(null!)
  useFrame((state, delta) => {
    if (grp.current) grp.current.rotation.y += delta * 0.6
  })
  return (
    <group ref={grp} position={[0, 1.55, 0]}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2
        return (
          <Float key={i} speed={3} floatIntensity={0.4} rotationIntensity={0.6}>
            <mesh position={[Math.cos(a) * 0.32, 0.12 + i * 0.04, Math.sin(a) * 0.32]}>
              <octahedronGeometry args={[0.08, 0]} />
              <meshStandardMaterial color="#2a2a2e" metalness={1} roughness={0.2} />
              <Edges color="#ff7518" />
            </mesh>
          </Float>
        )
      })}
      {/* central mechanical hub */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 0.12, 48]} />
        <meshStandardMaterial color="#161618" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <torusGeometry args={[0.2, 0.02, 16, 48]} />
        <meshStandardMaterial color="#ff7518" emissive="#ff7518" emissiveIntensity={2} metalness={0.5} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Device() {
  const grp = useRef<THREE.Group>(null!)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (grp.current) {
      grp.current.position.y = Math.sin(t * 0.6) * 0.08
      grp.current.rotation.y = Math.sin(t * 0.3) * 0.15
    }
  })

  return (
    <group ref={grp} rotation={[0.35, 0, 0.45]}>
      {/* Main body */}
      <mesh>
        <cylinderGeometry args={[0.5, 0.5, 2.6, 64]} />
        <meshStandardMaterial color="#101012" metalness={1} roughness={0.45} />
      </mesh>

      {/* Upper collar (slightly wider machined) */}
      <mesh position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.52, 0.52, 0.5, 64]} />
        <meshStandardMaterial color="#1c1c1f" metalness={1} roughness={0.3} />
      </mesh>
      <GrooveRings />

      {/* Lower grip */}
      <GripSection />
      <mesh position={[0, -0.55, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 1.05, 64]} />
        <meshStandardMaterial color="#0d0d0f" metalness={1} roughness={0.55} />
      </mesh>

      {/* Top cap base */}
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[0.45, 0.5, 0.18, 64]} />
        <meshStandardMaterial color="#161618" metalness={1} roughness={0.2} />
      </mesh>

      <FloatingCapComponents />

      {/* Power button on side */}
      <group position={[0, 0.1, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.1, 0.1, 0.05, 32]} />
          <meshStandardMaterial color="#0a0a0b" metalness={1} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.026, 0]}>
          <torusGeometry args={[0.085, 0.012, 16, 48]} />
          <meshStandardMaterial color="#ff7518" emissive="#ff7518" emissiveIntensity={3} roughness={0.3} />
        </mesh>
      </group>

      {/* Base accent ring */}
      <mesh position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.025, 16, 64]} />
        <meshStandardMaterial color="#ff7518" emissive="#ff7518" emissiveIntensity={2.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, -1.33, 0]}>
        <cylinderGeometry args={[0.48, 0.42, 0.1, 64]} />
        <meshStandardMaterial color="#0a0a0b" metalness={1} roughness={0.4} />
      </mesh>

      {/* base orange glow light */}
      <pointLight position={[0, -1.5, 0]} color="#ff7518" intensity={3} distance={2} />
    </group>
  )
}

function BackgroundGradient() {
  return (
    <mesh position={[0, 0, -6]} scale={[30, 20, 1]}>
      <planeGeometry />
      <shaderMaterial
        uniforms={{ topColor: { value: new THREE.Color('#1a1416') }, botColor: { value: new THREE.Color('#040405') } }}
        vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`varying vec2 vUv; uniform vec3 topColor; uniform vec3 botColor;
          void main(){
            float d = distance(vUv, vec2(0.5,0.6));
            vec3 c = mix(topColor, botColor, smoothstep(0.0,0.8,d));
            gl_FragColor = vec4(c,1.0);
          }`}
      />
    </mesh>
  )
}

export default function Scene() {
  return (
    <Canvas
      style={{ width: '100%', height: '100%' }}
      camera={{ position: [2.5, 1, 4], fov: 40 }}
      gl={{ antialias: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#060608']} />
      <BackgroundGradient />

      <ambientLight intensity={0.15} />
      <directionalLight position={[5, 6, 4]} intensity={2.5} color="#ffffff" />
      <spotLight position={[-5, 4, 3]} intensity={3} angle={0.5} penumbra={1} color="#aaccff" />
      <spotLight position={[3, -2, -4]} intensity={4} angle={0.6} penumbra={1} color="#ff7518" />
      <pointLight position={[-3, 0, 5]} intensity={1.5} color="#ffffff" />

      <Device />

      <ContactShadows position={[0, -2.6, 0]} opacity={0.6} scale={8} blur={2.5} far={5} color="#000000" />

      <Environment preset="studio" />

      <OrbitControls enablePan={false} minDistance={3} maxDistance={9} autoRotate autoRotateSpeed={0.4} />
    </Canvas>
  )
}