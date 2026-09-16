"use client";

import React, { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import * as THREE from "three";
import { Environment, Float, PerspectiveCamera } from "@react-three/drei";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const FEATURES = [
  { title: "Real-time visibility", desc: "See what is happening across your operations with live, connected data." },
  { title: "Intelligent automation", desc: "Automate repetitive workflows and reduce unnecessary manual work." },
  { title: "Unified operations", desc: "Connect people, processes, data, and systems in one place." },
  { title: "Actionable analytics", desc: "Turn operational data into clear insights and actionable decisions." },
  { title: "Smarter decisions", desc: "Use intelligent insights to identify problems, understand trends, and act faster." },
  { title: "Scalable platform", desc: "Start with what you need today and scale as your operations grow." },
];

function NetworkModel() {
  const groupRef = useRef<THREE.Group>(null);
  
  useGSAP(() => {
    gsap.to(groupRef.current!.rotation, {
      y: Math.PI * 2,
      x: Math.PI / 4,
      ease: "none",
      scrollTrigger: {
        trigger: ".capabilities-container",
        start: "20% top",
        end: "100% bottom",
        scrub: 1,
      }
    });
  });

  return (
    <group ref={groupRef} position={[4, 0, 0]}>
      {/* Central Data Core */}
      <mesh>
        <icosahedronGeometry args={[2.5, 1]} />
        <meshStandardMaterial color="#052424" emissive="#ABFF02" emissiveIntensity={0.2} wireframe={true} transparent opacity={0.6} />
      </mesh>
      
      {/* Floating Connectivity Nodes */}
      {Array.from({ length: 24 }).map((_, i) => (
        <Float key={i} speed={2} rotationIntensity={2} floatIntensity={2}>
          <mesh position={[(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12]}>
            <boxGeometry args={[0.3, 0.3, 0.3]} />
            <meshStandardMaterial 
              color={i % 3 === 0 ? "#FB6B3C" : (i % 2 === 0 ? "#5DFBC1" : "#ABFF02")} 
              emissive={i % 3 === 0 ? "#FB6B3C" : (i % 2 === 0 ? "#5DFBC1" : "#ABFF02")}
              emissiveIntensity={0.5}
              transparent opacity={0.8} 
            />
          </mesh>
        </Float>
      ))}

      {/* Orbit Rings representing Unified Systems */}
      <mesh rotation={[Math.PI/2, 0, 0]}>
        <torusGeometry args={[4, 0.02, 16, 100]} />
        <meshBasicMaterial color="#5DFBC1" transparent opacity={0.3} />
      </mesh>
      <mesh rotation={[0, Math.PI/3, 0]}>
        <torusGeometry args={[5, 0.02, 16, 100]} />
        <meshBasicMaterial color="#FB6B3C" transparent opacity={0.3} />
      </mesh>
      <mesh rotation={[Math.PI/4, Math.PI/4, 0]}>
        <torusGeometry args={[6, 0.02, 16, 100]} />
        <meshBasicMaterial color="#ABFF02" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

export function CapabilitiesStory() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // 1. Editorial Statement fade in/out
    gsap.fromTo(".editorial-text",
      { opacity: 0, y: 40 },
      {
        opacity: 1, y: 0,
        scrollTrigger: {
          trigger: ".capabilities-container",
          start: "0% top",
          end: "5% top",
          scrub: 1,
        }
      }
    );
    gsap.to(".editorial-text", {
      opacity: 0, y: -40,
      scrollTrigger: {
        trigger: ".capabilities-container",
        start: "15% top",
        end: "20% top",
        scrub: 1,
      }
    });

    // 2. Features Sequential Reveal
    FEATURES.forEach((_, i) => {
      const startPct = 20 + (i * 13.33);
      const endPct = 20 + ((i + 1) * 13.33);
      const featureClass = `.feature-${i}`;

      // Fade in and slide up
      gsap.fromTo(featureClass,
        { opacity: 0, y: 60 },
        {
          opacity: 1, y: 0,
          scrollTrigger: {
            trigger: ".capabilities-container",
            start: `${startPct}% top`,
            end: `${startPct + 3}% top`,
            scrub: 1,
          }
        }
      );

      // Fade out and slide up (except for the last one so it stays when scrolling finishes)
      if (i < FEATURES.length - 1) {
        gsap.to(featureClass, {
          opacity: 0, y: -60,
          scrollTrigger: {
            trigger: ".capabilities-container",
            start: `${endPct - 3}% top`,
            end: `${endPct}% top`,
            scrub: 1,
          }
        });
      }
    });
  }, { scope: containerRef });

  return (
    <section ref={containerRef} className="capabilities-container relative w-full h-[800vh] bg-[#052424]">
      {/* Sticky Container */}
      <div className="sticky top-0 left-0 w-full h-screen overflow-hidden flex items-center bg-[#052424]">
        
        {/* Background 3D Canvas */}
        <div className="absolute inset-0 z-0">
          <Canvas>
            <PerspectiveCamera makeDefault position={[0, 0, 15]} />
            <ambientLight intensity={0.2} />
            <pointLight position={[10, 10, 10]} intensity={1.5} color="#ABFF02" />
            <Environment preset="city" />
            <NetworkModel />
          </Canvas>
          <div className="absolute inset-0 bg-gradient-to-r from-[#052424] via-[#052424]/90 to-transparent pointer-events-none" />
        </div>

        {/* 1. Editorial Statement */}
        <div className="editorial-text absolute inset-0 z-10 flex items-center justify-center p-8 pointer-events-none opacity-0">
          <h2 className="text-4xl md:text-5xl lg:text-7xl font-primary font-medium text-white max-w-5xl text-center leading-[1.1] tracking-tight">
            Everything you need to understand, manage, and improve your operations.
          </h2>
        </div>

        {/* 2. Capabilities Story */}
        <div className="absolute inset-0 z-20 flex items-center justify-start pl-8 md:pl-24 lg:pl-40 pointer-events-none">
          <div className="relative w-full max-w-xl h-[300px]">
            {FEATURES.map((feature, i) => (
              <div key={i} className={`feature-${i} absolute inset-0 flex flex-col justify-center opacity-0`}>
                <div className="flex items-center gap-3 mb-6">
                  <span className="w-2 h-2 rounded-full bg-[#ABFF02] animate-pulse" />
                  <span className="text-[#ABFF02] font-mono text-sm tracking-widest uppercase">Capability 0{i + 1}</span>
                </div>
                <h2 className="text-4xl md:text-5xl lg:text-6xl font-primary font-medium text-white mb-6 leading-tight tracking-tight">
                  {feature.title}
                </h2>
                <p className="text-xl md:text-2xl text-white/60 font-secondary leading-relaxed">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
        
      </div>
    </section>
  );
}
