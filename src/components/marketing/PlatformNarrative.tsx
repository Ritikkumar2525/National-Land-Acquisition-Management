"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import * as THREE from "three";
import { Environment, Float, PerspectiveCamera } from "@react-three/drei";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export const scrollState = { progress: 0 };

function SceneManager() {
  const s0 = useRef<THREE.Group>(null);
  const s1 = useRef<THREE.Group>(null);
  const s2 = useRef<THREE.Group>(null);
  const s3 = useRef<THREE.Group>(null);
  const s4 = useRef<THREE.Group>(null);
  const s5 = useRef<THREE.Group>(null);
  const s6 = useRef<THREE.Group>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);

  useFrame((state) => {
    const p = scrollState.progress;
    
    if (cameraRef.current) {
      const targetZ = p >= 1.5 && p <= 2.5 ? 4 : 10;
      const targetY = p >= 4.5 && p <= 5.5 ? 0 : 2;
      cameraRef.current.position.lerp(new THREE.Vector3(0, targetY, targetZ), 0.05);
      cameraRef.current.lookAt(0, 0, 0);
    }

    const opacities = [
      Math.max(0, 1 - Math.abs(p - 0)),
      Math.max(0, 1 - Math.abs(p - 1)),
      Math.max(0, 1 - Math.abs(p - 2)),
      Math.max(0, 1 - Math.abs(p - 3)),
      Math.max(0, 1 - Math.abs(p - 4)),
      Math.max(0, 1 - Math.abs(p - 5)),
      Math.max(0, 1 - Math.abs(p - 6))
    ];

    const groups = [s0, s1, s2, s3, s4, s5, s6];
    groups.forEach((ref, idx) => {
      if (ref.current) {
        ref.current.visible = opacities[idx] > 0;
        ref.current.children.forEach((child: any) => {
          if (child.material) {
            child.material.transparent = true;
            child.material.opacity = (child.userData.baseOpacity || 0.8) * opacities[idx];
          }
        });
        ref.current.rotation.y = state.clock.elapsedTime * 0.1;
      }
    });

    if (s0.current && opacities[0] > 0) {
      s0.current.children.forEach((mesh: any) => {
         const targetScaleY = mesh.userData.maxScaleY * opacities[0];
         mesh.scale.y = THREE.MathUtils.lerp(mesh.scale.y, Math.max(0.01, targetScaleY), 0.1);
         mesh.position.y = mesh.scale.y / 2 - 2;
      });
    }

    if (s1.current && opacities[1] > 0) {
       s1.current.rotation.y = state.clock.elapsedTime * 0.5;
    }
    
    if (s4.current && opacities[4] > 0) {
       s4.current.children.forEach((mesh: any, i) => {
          mesh.position.y = (i * 0.5 - 2) + Math.sin(state.clock.elapsedTime * 2 + i) * 0.1;
       });
    }
  });

  return (
    <>
      <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 2, 10]} />
      
      <group ref={s0}>
        {Array.from({ length: 64 }).map((_, i) => {
          const x = (i % 8) - 3.5;
          const z = Math.floor(i / 8) - 3.5;
          const maxScaleY = Math.random() * 3 + 0.5;
          return (
            <mesh key={i} position={[x, -2, z]} userData={{ maxScaleY, baseOpacity: 0.7 }}>
              <boxGeometry args={[0.8, 1, 0.8]} />
              <meshStandardMaterial color="#ABFF02" wireframe={Math.random() > 0.5} />
            </mesh>
          );
        })}
      </group>

      <group ref={s1}>
        <mesh userData={{ baseOpacity: 1 }}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshStandardMaterial color="#5DFBC1" wireframe={true} />
        </mesh>
        {Array.from({ length: 5 }).map((_, i) => {
          const angle = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 3, 0, Math.sin(angle) * 3]} userData={{ baseOpacity: 0.9 }}>
              <sphereGeometry args={[0.4, 16, 16]} />
              <meshStandardMaterial color="#ABFF02" />
            </mesh>
          );
        })}
      </group>

      <group ref={s2}>
        <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
          <mesh rotation={[-Math.PI / 3, 0, 0]} userData={{ baseOpacity: 0.3 }}>
            <planeGeometry args={[15, 15, 20, 20]} />
            <meshStandardMaterial color="#ABFF02" wireframe={true} />
          </mesh>
          <mesh position={[2, 0.5, 1]} userData={{ baseOpacity: 1 }}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial color="#FB6B3C" emissive="#FB6B3C" emissiveIntensity={2} />
          </mesh>
        </Float>
      </group>

      <group ref={s3}>
        <mesh userData={{ baseOpacity: 0.6 }}>
          <torusKnotGeometry args={[1.5, 0.4, 100, 16]} />
          <meshStandardMaterial color="#FB6B3C" wireframe={true} />
        </mesh>
        {Array.from({ length: 20 }).map((_, i) => (
          <mesh key={i} position={[(Math.random()-0.5)*5, (Math.random()-0.5)*5, (Math.random()-0.5)*5]} userData={{ baseOpacity: 0.6 }}>
            <boxGeometry args={[0.2, 0.2, 0.2]} />
            <meshStandardMaterial color="#ABFF02" />
          </mesh>
        ))}
      </group>

      <group ref={s4}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} userData={{ baseOpacity: 0.8 - (i * 0.05) }}>
            <cylinderGeometry args={[2, 2, 0.2, 32]} />
            <meshStandardMaterial color="#5DFBC1" wireframe={i % 2 === 0} />
          </mesh>
        ))}
      </group>

      <group ref={s5}>
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={i} userData={{ baseOpacity: 0.5 }}>
            <sphereGeometry args={[1 + i * 0.8, 32, 32]} />
            <meshStandardMaterial color="#ABFF02" wireframe={true} />
          </mesh>
        ))}
      </group>

      <group ref={s6}>
        <mesh userData={{ baseOpacity: 0.6 }} rotation={[Math.PI / 4, Math.PI / 4, 0]}>
          <boxGeometry args={[3, 3, 3]} />
          <meshStandardMaterial color="#ABFF02" wireframe={true} />
        </mesh>
        <mesh userData={{ baseOpacity: 1 }}>
          <sphereGeometry args={[0.8, 16, 16]} />
          <meshStandardMaterial color="#FB6B3C" emissive="#FB6B3C" />
        </mesh>
      </group>
    </>
  );
}

const SECTIONS = [
  {
    title: "From Land to Infrastructure",
    subtitle: "",
    body: "Every infrastructure project begins with land. Connect every stage of its journey through one intelligent digital ecosystem.",
    flow: ["Land", "Verification", "Acquisition", "Compensation", "Rehabilitation", "Possession", "Infrastructure"],
    color: "#ABFF02"
  },
  {
    title: "One Connected Ecosystem",
    subtitle: "One Platform. Every Stakeholder.",
    body: "Bring authorities, project teams, landowners, documents, spatial data, and workflows together in a single connected environment.",
    flow: ["Government", "Project Authority", "Land Records", "Landowners", "Field Teams"],
    color: "#5DFBC1"
  },
  {
    title: "See the Land. Understand the Project.",
    subtitle: "",
    body: "Transform complex land information into a clear spatial view of projects, parcels, boundaries, and acquisition progress.",
    flow: ["India Map", "State", "Project", "Land Parcel"],
    color: "#ABFF02"
  },
  {
    title: "Intelligence Behind Every Review",
    subtitle: "",
    body: "AI helps identify inconsistencies, surface critical information, and bring potential issues to attention before they become bottlenecks.",
    flow: ["Documents", "AI Agent", "Analysis", "Discrepancy", "Human Review"],
    color: "#FB6B3C"
  },
  {
    title: "Every Action Leaves a Trail",
    subtitle: "",
    body: "From documents and decisions to approvals and updates, maintain a clear, traceable record throughout the acquisition journey.",
    flow: [],
    color: "#5DFBC1"
  },
  {
    title: "Infrastructure Moves Forward. People Stay Informed.",
    subtitle: "",
    body: "Keep landowners and stakeholders connected with clear information, timely updates, and greater visibility throughout the acquisition journey.",
    flow: ["Notification", "Information", "Status", "Update"],
    color: "#ABFF02"
  },
  {
    title: "Building the digital foundation for India's next generation of infrastructure.",
    subtitle: "",
    body: "",
    flow: [],
    color: "#ABFF02",
    isClosing: true
  }
];

export function PlatformNarrative() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.to(scrollState, {
      progress: SECTIONS.length - 1,
      ease: "none",
      scrollTrigger: {
        trigger: containerRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      }
    });

    const sections = gsap.utils.toArray('.narrative-panel');
    sections.forEach((sec: any, i) => {
      gsap.fromTo(sec, 
        { opacity: 0, y: 100 },
        {
          opacity: 1, 
          y: 0,
          scrollTrigger: {
            trigger: containerRef.current,
            start: `${(i / SECTIONS.length) * 100}% center`,
            end: `${((i + 0.2) / SECTIONS.length) * 100}% center`,
            scrub: true,
          }
        }
      );
      
      if (i < SECTIONS.length - 1) {
        gsap.to(sec, {
          opacity: 0,
          y: -100,
          scrollTrigger: {
            trigger: containerRef.current,
            start: `${((i + 0.8) / SECTIONS.length) * 100}% center`,
            end: `${((i + 1) / SECTIONS.length) * 100}% center`,
            scrub: true,
          }
        });
      }
    });
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="relative w-full bg-[#052424] border-t border-white/10" style={{ height: `${SECTIONS.length * 100}vh` }}>
      
      <div className="sticky top-0 left-0 w-full h-screen overflow-hidden z-0 bg-[#052424]">
        <Canvas>
          <ambientLight intensity={0.2} />
          <pointLight position={[10, 10, 10]} intensity={1.5} color="#ABFF02" />
          <Environment preset="city" />
          <SceneManager />
        </Canvas>
        
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,#052424_100%)] pointer-events-none opacity-90" />
      </div>

      <div className="absolute top-0 left-0 w-full h-full z-10 pointer-events-none flex flex-col justify-between py-[50vh]">
        {SECTIONS.map((sec, i) => (
          <div key={i} className="flex flex-col items-center justify-center h-screen w-full narrative-panel pointer-events-auto px-6">
            <div 
              className="max-w-5xl text-center bg-black/60 backdrop-blur-xl border p-10 md:p-16 rounded-3xl"
              style={{ borderColor: `${sec.color}30`, boxShadow: `0 0 40px ${sec.color}15` }}
            >
              {sec.subtitle && (
                <div className="text-[10px] md:text-xs font-mono tracking-widest uppercase mb-4" style={{ color: sec.color }}>
                  {sec.subtitle}
                </div>
              )}
              
              <h2 className="text-3xl md:text-5xl lg:text-6xl font-medium text-white mb-6 tracking-tight font-primary leading-tight">
                {sec.title}
              </h2>
              
              {sec.body && (
                <p className="text-white/70 font-secondary text-base md:text-xl leading-relaxed mb-10 max-w-3xl mx-auto">
                  {sec.body}
                </p>
              )}

              {sec.flow && sec.flow.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 md:gap-4">
                  {sec.flow.map((step, idx) => (
                    <React.Fragment key={idx}>
                      <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs md:text-sm font-mono text-white/90 whitespace-nowrap">
                        {step}
                      </span>
                      {idx < sec.flow.length - 1 && (
                        <span className="text-white/30 text-xs md:text-sm">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {sec.isClosing && (
                <div className="mt-12 flex justify-center">
                  <Link href="/dashboard" className="inline-flex items-center gap-2 px-8 py-4 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold rounded-full transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(171,255,2,0.2)] hover:shadow-[0_0_40px_rgba(171,255,2,0.4)] pointer-events-auto">
                    Explore the Platform
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
