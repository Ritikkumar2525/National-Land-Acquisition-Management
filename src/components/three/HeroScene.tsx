"use client";

import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Stars, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

function Globe() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const wireframeRef = useRef<THREE.Mesh>(null!);
  const pointsRef = useRef<THREE.Points>(null!);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.05;
    }
    if (wireframeRef.current) {
      wireframeRef.current.rotation.y = t * 0.05;
    }
    if (pointsRef.current) {
      pointsRef.current.rotation.y = t * 0.05;
    }
  });

  // Create scattered points on sphere surface to simulate cities/parcels
  const pointsGeometry = useMemo(() => {
    const positions = new Float32Array(200 * 3);
    const colors = new Float32Array(200 * 3);
    const accentColor = new THREE.Color("#5DFBC1");
    const brightColor = new THREE.Color("#ABFF02");

    for (let i = 0; i < 200; i++) {
      // Random point on sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2.02;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const color = Math.random() > 0.7 ? brightColor : accentColor;
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geom;
  }, []);

  // India highlight arc
  const indiaArc = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.8, 0.5, 1.7),
      new THREE.Vector3(1.0, 0.8, 1.5),
      new THREE.Vector3(1.2, 1.0, 1.2),
      new THREE.Vector3(1.0, 1.2, 1.0),
      new THREE.Vector3(0.6, 1.0, 1.5),
    ]);
    const points = curve.getPoints(50);
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    return geometry;
  }, []);

  return (
    <group>
      {/* Main globe sphere */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[2, 64, 64]} />
        <meshPhongMaterial
          color="#052424"
          transparent
          opacity={0.85}
          shininess={30}
        />
      </mesh>

      {/* Wireframe overlay */}
      <mesh ref={wireframeRef}>
        <sphereGeometry args={[2.01, 32, 32]} />
        <meshBasicMaterial
          color="#5DFBC1"
          wireframe
          transparent
          opacity={0.08}
        />
      </mesh>

      {/* Scattered points */}
      <points ref={pointsRef} geometry={pointsGeometry}>
        <pointsMaterial
          vertexColors
          size={0.03}
          transparent
          opacity={0.8}
          sizeAttenuation
        />
      </points>

      {/* India highlight arc - using mesh instead of line to avoid SVG conflict */}
      <mesh>
        <bufferGeometry attach="geometry" {...indiaArc} />
        <lineBasicMaterial color="#ABFF02" transparent opacity={0.6} />
      </mesh>

      {/* Glow ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.3, 2.35, 128]} />
        <meshBasicMaterial
          color="#5DFBC1"
          transparent
          opacity={0.15}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Second ring tilted */}
      <mesh rotation={[Math.PI / 3, Math.PI / 6, 0]}>
        <ringGeometry args={[2.5, 2.53, 128]} />
        <meshBasicMaterial
          color="#ABFF02"
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function ParticleField() {
  const ref = useRef<THREE.Points>(null!);

  const particles = useMemo(() => {
    const positions = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geom;
  }, []);

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.getElapsedTime() * 0.02;
      ref.current.rotation.x = state.clock.getElapsedTime() * 0.01;
    }
  });

  return (
    <points ref={ref} geometry={particles}>
      <pointsMaterial
        color="#5DFBC1"
        size={0.015}
        transparent
        opacity={0.4}
        sizeAttenuation
      />
    </points>
  );
}

export function HeroScene() {
  return (
    <div className="absolute inset-0 z-0">
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        dpr={[1, 2]}
      >
        {/* Lighting */}
        <ambientLight intensity={0.3} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} color="#ffffff" />
        <pointLight position={[-5, -5, -5]} intensity={0.3} color="#5DFBC1" />
        <pointLight position={[3, 3, -3]} intensity={0.2} color="#ABFF02" />

        {/* Globe */}
        <Float speed={0.5} rotationIntensity={0.1} floatIntensity={0.3}>
          <Globe />
        </Float>

        {/* Background particles */}
        <ParticleField />
        <Stars
          radius={50}
          depth={50}
          count={1000}
          factor={2}
          saturation={0}
          fade
          speed={0.5}
        />

        {/* Subtle orbit control */}
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.3}
          maxPolarAngle={Math.PI / 1.5}
          minPolarAngle={Math.PI / 3}
        />
      </Canvas>
    </div>
  );
}
