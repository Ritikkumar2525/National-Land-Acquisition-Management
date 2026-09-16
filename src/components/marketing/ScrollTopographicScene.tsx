"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import * as THREE from "three";
import { Environment, Float, PerspectiveCamera } from "@react-three/drei";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const PARCEL_COUNT = 150;
const BAR_COUNT = 40;

const CONTENT = [
  { text: "AI-powered technology that transforms complex operations into one connected, intelligent system.", highlights: ["AI-powered", "technology"] },
  { text: "Real-time visibility across every asset, movement, and workflow.", highlights: ["Real-time", "visibility"] },
  { text: "Automate repetitive operations and reduce manual work.", highlights: ["Automate"] },
  { text: "Connect teams, data, and systems through one unified platform.", highlights: ["unified", "platform"] },
  { text: "Make faster decisions with intelligent analytics and actionable insights.", highlights: ["intelligent", "analytics"] },
  { text: "Scale from a single operation to an entire network with complete control.", highlights: ["Scale"] },
  { text: "One connected system. Smarter operations. Better decisions.", highlights: ["One", "connected", "system"] }
];

function TopographyModel() {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const barsRef = useRef<THREE.InstancedMesh>(null);
  const auditGridRef = useRef<THREE.GridHelper>(null);

  const barPositions = useMemo(() => {
    return Array.from({ length: BAR_COUNT }).map(() => ({
      x: (Math.random() - 0.5) * 20,
      y: (Math.random() - 0.5) * 20, 
      h: Math.random() * 3 + 1
    }));
  }, []);

  useGSAP(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".topo-container",
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      },
    });

    // --- 0.0 to 0.2: Base tracking, slight rotation ---
    if (groupRef.current) {
      tl.to(groupRef.current.rotation, {
        y: Math.PI / 4,
        x: -Math.PI / 4.5,
        ease: "none",
      }, 0);
      tl.to(groupRef.current.position, {
        y: -2,
        z: 3,
        ease: "none",
      }, 0);
    }

    // --- 0.2 to 0.4: AI Detection (Orange) ---
    if (materialRef.current) {
      tl.to(materialRef.current.color, {
        r: 251 / 255, g: 107 / 255, b: 60 / 255,
        ease: "none",
      }, 0.2);
    }
    if (pointsRef.current) {
      tl.fromTo(pointsRef.current.scale, 
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 1, z: 1, ease: "power2.out" }, 
        0.2
      );
    }

    // --- 0.4 to 0.6: Compensation & R&R (Teal #5DFBC1) ---
    if (materialRef.current) {
      tl.to(materialRef.current.color, {
        r: 93 / 255, g: 251 / 255, b: 193 / 255,
        ease: "none",
      }, 0.4);
    }
    if (barsRef.current) {
      tl.fromTo(barsRef.current.scale,
        { x: 1, y: 1, z: 0.001 },
        { x: 1, y: 1, z: 1, ease: "power2.out" },
        0.4
      );
    }

    // --- 0.6 to 0.8: Audit Trails (Cyan #00F0FF) ---
    if (materialRef.current) {
      tl.to(materialRef.current.color, {
        r: 0, g: 240 / 255, b: 255 / 255,
        ease: "none",
      }, 0.6);
      tl.to(materialRef.current, {
        wireframe: false,
        opacity: 0.8,
        ease: "none"
      }, 0.6);
    }
    if (auditGridRef.current) {
      const mat = auditGridRef.current.material as THREE.Material;
      mat.transparent = true;
      mat.opacity = 0;
      
      tl.fromTo(auditGridRef.current.position,
        { z: -2 },
        { z: 0.1, ease: "power2.out" },
        0.6
      );
      tl.fromTo(mat,
        { opacity: 0 },
        { opacity: 0.8, ease: "power2.out" },
        0.6
      );
    }

    // --- 0.8 to 1.0: Unified Stakeholder (Top Down pan) ---
    if (groupRef.current) {
      tl.to(groupRef.current.rotation, {
        x: 0,
        y: 0,
        z: 0,
        ease: "power2.inOut",
      }, 0.8);
      tl.to(groupRef.current.position, {
        y: 0,
        z: -10,
        ease: "power2.inOut",
      }, 0.8);
    }

  });

  const planeGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(30, 30, 40, 40);
    const posAttribute = geo.attributes.position;
    for (let i = 0; i < posAttribute.count; i++) {
      const x = posAttribute.getX(i);
      const y = posAttribute.getY(i);
      const z = Math.sin(x * 0.5) * Math.cos(y * 0.5) * 1.5 + (Math.random() - 0.5) * 0.2;
      posAttribute.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useFrame(() => {
    if (barsRef.current) {
      const dummy = new THREE.Object3D();
      barPositions.forEach((pos, i) => {
        dummy.position.set(pos.x, pos.y, pos.h / 2);
        dummy.scale.set(1, 1, pos.h);
        dummy.updateMatrix();
        barsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      barsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} rotation={[-Math.PI / 3, 0, 0]}>
      <mesh geometry={planeGeo}>
        <meshStandardMaterial 
          ref={materialRef}
          color="#ABFF02" 
          wireframe={true} 
          transparent={true} 
          opacity={0.4} 
        />
      </mesh>
      
      <gridHelper 
        ref={auditGridRef} 
        args={[30, 30, 0x00F0FF, 0x00F0FF]} 
        position={[0, 0, -2]} 
        rotation={[Math.PI / 2, 0, 0]}
      />
      
      <points ref={pointsRef} position={[0, 0, 1]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={PARCEL_COUNT}
            args={[new Float32Array(PARCEL_COUNT * 3).map(() => (Math.random() - 0.5) * 20), 3]}
          />
        </bufferGeometry>
        <pointsMaterial size={0.15} color="#FB6B3C" sizeAttenuation transparent opacity={0.9} />
      </points>

      <instancedMesh ref={barsRef} args={[undefined, undefined, BAR_COUNT]} scale={[1, 1, 0.001]}>
        <boxGeometry args={[0.3, 0.3, 1]} />
        <meshStandardMaterial color="#5DFBC1" emissive="#5DFBC1" emissiveIntensity={0.6} transparent opacity={0.85} />
      </instancedMesh>
      
      {Array.from({ length: 20 }).map((_, i) => (
        <Float key={i} speed={2} rotationIntensity={1} floatIntensity={2}>
          <mesh position={[(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, Math.random() * 3 + 1]}>
            <boxGeometry args={[0.5, 0.5, 0.1]} />
            <meshStandardMaterial color="#ABFF02" emissive="#ABFF02" emissiveIntensity={0.5} transparent opacity={0.5} />
          </mesh>
        </Float>
      ))}
    </group>
  );
}

export function ScrollTopographicScene() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const totalSentences = CONTENT.length;

    CONTENT.forEach((_, i) => {
      const chars = gsap.utils.toArray(`.char-${i}`);
      
      const startSlot = i / totalSentences;
      const endSlot = (i + 1) / totalSentences;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ".topo-container",
          start: `${startSlot * 100}% top`,
          end: `${endSlot * 100}% top`,
          scrub: 1, // Smooth scrubbing
        }
      });

      // Ensure the container is visible at the start of this block
      tl.set(`.sentence-container-${i}`, { opacity: 1 }, 0);

      // Typewriter reveal: stagger character opacity
      // We use a portion of the timeline duration for typing
      tl.to(chars, {
        opacity: 1,
        stagger: 0.1,
        ease: "none",
        duration: 0.7 // takes up 70% of the sentence's scroll slot
      }, 0);
      
      // Hold on screen fully typed
      tl.to({}, { duration: 0.2 });

      // Fade out the entire sentence at the very end
      tl.to(`.sentence-container-${i}`, {
        opacity: 0,
        ease: "none",
        duration: 0.1
      });
    });
  }, { scope: containerRef });

  return (
    <section ref={containerRef} className="topo-container relative w-full h-[800vh] bg-[#052424] border-t border-white/10">
      {/* Sticky Container for 3D and Text */}
      <div className="sticky top-0 left-0 w-full h-screen z-0 overflow-hidden bg-[#052424]">
        <Canvas>
          <PerspectiveCamera makeDefault position={[0, 2, 12]} />
          <ambientLight intensity={0.2} />
          <pointLight position={[10, 10, 10]} intensity={1.5} color="#ABFF02" />
          <Environment preset="city" />
          <TopographyModel />
        </Canvas>
        
        {/* Overlay Vignette to darken edges slightly, keeping text readable */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,#052424_100%)] pointer-events-none opacity-80" />

        {/* Absolutely Positioned Text Overlays tied to Scroll */}
        {CONTENT.map((sentence, index) => {
          const words = sentence.text.split(' ');
          
          return (
            <div 
              key={index}
              className={`sentence-container-${index} absolute inset-0 z-10 flex flex-col items-center justify-center p-8 md:p-24 pointer-events-none opacity-0`}
            >
              <h2 className="text-4xl md:text-6xl lg:text-7xl font-primary font-semibold leading-[1.1] max-w-6xl text-center">
                {words.map((word, wIdx) => {
                  const cleanWord = word.replace(/[.,]/g, '');
                  const isHighlight = sentence.highlights.includes(cleanWord);
                  
                  return (
                    <span key={wIdx} className="inline-block whitespace-nowrap mr-[0.25em]">
                      {word.split('').map((char, cIdx) => (
                        <span 
                          key={cIdx} 
                          className={`char-${index} opacity-0 ${isHighlight ? 'text-[#ABFF02]' : 'text-white'}`}
                        >
                          {char}
                        </span>
                      ))}
                    </span>
                  );
                })}
              </h2>
            </div>
          );
        })}
      </div>
    </section>
  );
}
