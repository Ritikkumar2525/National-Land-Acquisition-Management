"use client";

import React, { useRef, useMemo } from "react";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import * as THREE from "three";
import { Environment, Float, PerspectiveCamera, Points, PointMaterial } from "@react-three/drei";
import { ArrowRight } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// ----------------------------------------------------
// 3D Scene Components
// ----------------------------------------------------

function Scene1_LandToInfra({ position }: { position: [number, number, number] }) {
  const planeGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(30, 30, 30, 30);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, Math.sin(pos.getX(i) * 0.5) * Math.cos(pos.getY(i) * 0.5) * 1.5);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <group position={position}>
      <mesh geometry={planeGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -5, 0]}>
        <meshStandardMaterial color="#ABFF02" wireframe transparent opacity={0.3} />
      </mesh>
      {/* Floating infra blocks */}
      {Array.from({ length: 15 }).map((_, i) => (
        <Float key={i} speed={2} rotationIntensity={1} floatIntensity={2}>
          <mesh position={[(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 20]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#FB6B3C" emissive="#FB6B3C" emissiveIntensity={0.5} transparent opacity={0.8} />
          </mesh>
        </Float>
      ))}
    </group>
  );
}

function Scene2_Ecosystem({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {Array.from({ length: 8 }).map((_, i) => {
        const theta = (i / 8) * Math.PI * 2;
        const x = Math.cos(theta) * 8;
        const y = Math.sin(theta) * 8;
        return (
          <Float key={i} speed={3} floatIntensity={4}>
            <mesh position={[x, y, (Math.random() - 0.5) * 5]}>
              <sphereGeometry args={[0.8, 16, 16]} />
              <meshStandardMaterial color="#5DFBC1" emissive="#5DFBC1" emissiveIntensity={0.8} />
            </mesh>
          </Float>
        );
      })}
      {/* Central Hub */}
      <mesh>
        <sphereGeometry args={[2, 32, 32]} />
        <meshStandardMaterial color="#ABFF02" emissive="#ABFF02" emissiveIntensity={0.4} wireframe />
      </mesh>
    </group>
  );
}

function Scene3_GIS({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Float speed={1} rotationIntensity={0.2} floatIntensity={1}>
        <mesh rotation={[-Math.PI / 3, 0, Math.PI / 4]}>
          <planeGeometry args={[40, 40, 20, 20]} />
          <meshStandardMaterial color="#ABFF02" wireframe transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, 1, 0]} rotation={[-Math.PI / 3, 0, Math.PI / 4]}>
          <planeGeometry args={[10, 10, 5, 5]} />
          <meshStandardMaterial color="#FB6B3C" wireframe transparent opacity={0.8} />
        </mesh>
      </Float>
    </group>
  );
}

function Scene4_AI({ position }: { position: [number, number, number] }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.5;
      ringRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;
    }
  });

  return (
    <group position={position}>
      <mesh ref={ringRef}>
        <torusGeometry args={[8, 0.2, 16, 100]} />
        <meshStandardMaterial color="#5DFBC1" emissive="#5DFBC1" emissiveIntensity={2} />
      </mesh>
      {/* Passing Documents */}
      {Array.from({ length: 20 }).map((_, i) => (
        <mesh 
          key={i} 
          position={[(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 20]}
          rotation={[Math.random(), Math.random(), 0]}
        >
          <planeGeometry args={[1, 1.4]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function Scene5_Transparency({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} position={[Math.sin(i * 0.5) * 4, i * 1.5 - 8, Math.cos(i * 0.5) * 4]}>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshStandardMaterial color="#ABFF02" wireframe emissive="#ABFF02" emissiveIntensity={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function Scene6_Human({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.z = state.clock.elapsedTime * 0.2;
    }
  });

  return (
    <group position={position} ref={groupRef}>
      {[4, 8, 12, 16].map((radius, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius, radius + 0.1, 64]} />
          <meshStandardMaterial color="#FB6B3C" transparent opacity={1 - i * 0.2} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* Nodes on rings */}
      {Array.from({ length: 15 }).map((_, i) => {
        const radius = [4, 8, 12, 16][i % 4];
        const theta = Math.random() * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(theta) * radius, 0, Math.sin(theta) * radius]}>
            <sphereGeometry args={[0.5, 16, 16]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1} />
          </mesh>
        );
      })}
    </group>
  );
}

function Scene7_Closing({ position }: { position: [number, number, number] }) {
  const particles = useMemo(() => {
    const count = 2000;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 60;
    }
    return positions;
  }, []);

  const pointsRef = useRef<THREE.Points>(null);
  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.05;
      pointsRef.current.rotation.x = state.clock.elapsedTime * 0.025;
    }
  });

  return (
    <group position={position}>
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={2000}
            args={[particles, 3]}
          />
        </bufferGeometry>
        <pointsMaterial size={0.15} color="#ABFF02" transparent opacity={0.6} sizeAttenuation />
      </points>
      <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
        <mesh>
          <icosahedronGeometry args={[5, 1]} />
          <meshStandardMaterial color="#052424" emissive="#ABFF02" emissiveIntensity={0.6} wireframe transparent opacity={0.3} />
        </mesh>
      </Float>
    </group>
  );
}

function ExperienceCamera() {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);

  useGSAP(() => {
    if (!cameraRef.current) return;
    
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".experience-container",
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      },
    });

    // Fly camera backwards through the scenes
    tl.to(cameraRef.current.position, {
      z: -300,
      ease: "none",
    }, 0);

    // Subtle cinematic rotations
    tl.to(cameraRef.current.rotation, {
      z: Math.PI / 16,
      x: -Math.PI / 32,
      ease: "sine.inOut",
      yoyo: true,
      repeat: 3
    }, 0);
  });

  return <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 2, 15]} />;
}

// ----------------------------------------------------
// Main Component
// ----------------------------------------------------

export function ProductExperience() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // Animate the text overlays
    const sections = gsap.utils.toArray('.scroll-section');
    
    sections.forEach((section: any, i) => {
      // Fade In
      gsap.fromTo(section, 
        { opacity: 0, scale: 0.95 },
        {
          opacity: 1,
          scale: 1,
          scrollTrigger: {
            trigger: ".experience-container",
            start: `${(i / sections.length) * 100}% center`,
            end: `${((i + 0.3) / sections.length) * 100}% center`,
            scrub: true,
          }
        }
      );
      
      // Fade Out
      gsap.to(section, {
        opacity: 0,
        scale: 1.05,
        scrollTrigger: {
          trigger: ".experience-container",
          start: `${((i + 0.7) / sections.length) * 100}% center`,
          end: `${((i + 1) / sections.length) * 100}% center`,
          scrub: true,
        }
      });
    });
  }, { scope: containerRef });

  return (
    <section ref={containerRef} className="experience-container relative w-full h-[700vh] bg-[#052424] border-t border-white/10">
      
      {/* Sticky 3D Canvas */}
      <div className="sticky top-0 left-0 w-full h-screen z-0 overflow-hidden bg-[#052424]">
        <Canvas>
          <ExperienceCamera />
          <ambientLight intensity={0.2} />
          <pointLight position={[10, 10, 10]} intensity={1.5} color="#ABFF02" />
          <pointLight position={[-10, -10, -50]} intensity={1.5} color="#FB6B3C" />
          <pointLight position={[0, 10, -150]} intensity={2} color="#5DFBC1" />
          <Environment preset="city" />
          
          <Scene1_LandToInfra position={[0, 0, 0]} />
          <Scene2_Ecosystem position={[0, 0, -50]} />
          <Scene3_GIS position={[0, 0, -100]} />
          <Scene4_AI position={[0, 0, -150]} />
          <Scene5_Transparency position={[0, 0, -200]} />
          <Scene6_Human position={[0, 0, -250]} />
          <Scene7_Closing position={[0, 0, -300]} />
        </Canvas>
        
        {/* Overlay Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,#052424_100%)] pointer-events-none opacity-90" />
      </div>

      {/* HTML Overlays Layer */}
      <div className="absolute top-0 left-0 w-full h-full z-10 pointer-events-none flex flex-col justify-between py-[50vh]">
        
        {/* 1. Land to Infrastructure */}
        <div className="scroll-section h-screen w-full flex items-center justify-center">
          <div className="bg-black/60 backdrop-blur-xl border border-[#ABFF02]/30 p-10 rounded-3xl max-w-3xl text-center shadow-[0_0_50px_rgba(171,255,2,0.1)] mx-4 pointer-events-auto">
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary">
              From Land to Infrastructure
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl mb-8 leading-relaxed">
              Every infrastructure project begins with land. Connect every stage of its journey through one intelligent digital ecosystem.
            </p>
            <div className="flex flex-wrap justify-center items-center gap-2 md:gap-4 text-[10px] md:text-xs font-mono text-[#ABFF02] uppercase tracking-widest">
              <span>Land</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span>Verification</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span>Acquisition</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span>Compensation</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span>Rehabilitation</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span>Possession</span> <ArrowRight className="w-3 h-3 opacity-50" />
              <span className="text-white">Infrastructure</span>
            </div>
          </div>
        </div>

        {/* 2. Connected Ecosystem */}
        <div className="scroll-section h-screen w-full flex items-center justify-start pl-4 md:pl-24 lg:pl-48">
          <div className="bg-black/60 backdrop-blur-xl border border-[#5DFBC1]/30 p-10 rounded-3xl max-w-2xl shadow-[0_0_50px_rgba(93,251,193,0.1)] pointer-events-auto text-left">
            <div className="text-[#5DFBC1] font-mono text-sm uppercase tracking-widest mb-3">One Platform. Every Stakeholder.</div>
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary">
              One Connected Ecosystem
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl mb-8 leading-relaxed">
              Bring authorities, project teams, landowners, documents, spatial data, and workflows together in a single connected environment.
            </p>
            <div className="flex flex-col gap-3 font-mono text-xs text-white/80">
              <div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-[#5DFBC1]" /> Government ↔ Project Authority</div>
              <div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-[#5DFBC1]" /> Land Records ↔ Landowners</div>
              <div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-[#5DFBC1]" /> Field Teams ↔ Central Command</div>
            </div>
          </div>
        </div>

        {/* 3. GIS Section */}
        <div className="scroll-section h-screen w-full flex items-center justify-end pr-4 md:pr-24 lg:pr-48">
          <div className="bg-black/60 backdrop-blur-xl border border-[#ABFF02]/30 p-10 rounded-3xl max-w-2xl shadow-[0_0_50px_rgba(171,255,2,0.1)] pointer-events-auto text-left">
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary">
              See the Land.<br/>Understand the Project.
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl mb-8 leading-relaxed">
              Transform complex land information into a clear spatial view of projects, parcels, boundaries, and acquisition progress.
            </p>
            <div className="flex items-center gap-2 md:gap-4 text-xs font-mono text-[#ABFF02] uppercase tracking-widest bg-[#ABFF02]/10 p-4 rounded-xl border border-[#ABFF02]/20">
              <span>India Map</span> <ArrowRight className="w-4 h-4 opacity-50" />
              <span>State</span> <ArrowRight className="w-4 h-4 opacity-50" />
              <span>Project</span> <ArrowRight className="w-4 h-4 opacity-50" />
              <span className="text-white">Land Parcel</span>
            </div>
          </div>
        </div>

        {/* 4. AI Section */}
        <div className="scroll-section h-screen w-full flex items-center justify-start pl-4 md:pl-24 lg:pl-48">
          <div className="bg-black/60 backdrop-blur-xl border border-[#FB6B3C]/30 p-10 rounded-3xl max-w-2xl shadow-[0_0_50px_rgba(251,107,60,0.1)] pointer-events-auto text-left">
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary flex items-center gap-4">
              <span className="w-4 h-4 rounded-full bg-[#FB6B3C] animate-pulse" />
              Intelligence Behind Every Review
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl mb-8 leading-relaxed">
              AI helps identify inconsistencies, surface critical information, and bring potential issues to attention before they become bottlenecks.
            </p>
            <div className="grid grid-cols-5 gap-2 text-center text-[9px] md:text-xs font-mono text-white/60 uppercase">
              <div className="bg-white/5 p-2 rounded-lg border border-white/10">Documents</div>
              <div className="bg-[#FB6B3C]/10 text-[#FB6B3C] p-2 rounded-lg border border-[#FB6B3C]/30">AI Agent</div>
              <div className="bg-white/5 p-2 rounded-lg border border-white/10">Analysis</div>
              <div className="bg-white/5 p-2 rounded-lg border border-white/10">Discrepancy</div>
              <div className="bg-[#ABFF02]/10 text-[#ABFF02] p-2 rounded-lg border border-[#ABFF02]/30">Human Review</div>
            </div>
          </div>
        </div>

        {/* 5. Transparency Section */}
        <div className="scroll-section h-screen w-full flex items-center justify-center">
          <div className="bg-black/60 backdrop-blur-xl border border-[#ABFF02]/30 p-10 rounded-3xl max-w-3xl text-center shadow-[0_0_50px_rgba(171,255,2,0.1)] mx-4 pointer-events-auto">
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary">
              Every Action Leaves a Trail
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl leading-relaxed">
              From documents and decisions to approvals and updates, maintain a clear, traceable record throughout the acquisition journey.
            </p>
          </div>
        </div>

        {/* 6. Human-Centric Section */}
        <div className="scroll-section h-screen w-full flex items-center justify-end pr-4 md:pr-24 lg:pr-48">
          <div className="bg-black/60 backdrop-blur-xl border border-white/20 p-10 rounded-3xl max-w-2xl shadow-[0_0_50px_rgba(255,255,255,0.05)] pointer-events-auto text-left">
            <h2 className="text-3xl md:text-5xl font-medium text-white mb-6 tracking-tight font-primary">
              Infrastructure Moves Forward.<br/>People Stay Informed.
            </h2>
            <p className="text-white/70 font-secondary text-base md:text-xl mb-8 leading-relaxed">
              Keep landowners and stakeholders connected with clear information, timely updates, and greater visibility throughout the acquisition journey.
            </p>
            <div className="flex items-center gap-2 md:gap-6 text-xs font-mono text-white/80 uppercase tracking-widest">
              <span>Notification</span> <ArrowRight className="w-4 h-4 text-[#FB6B3C]" />
              <span>Information</span> <ArrowRight className="w-4 h-4 text-[#FB6B3C]" />
              <span>Status</span> <ArrowRight className="w-4 h-4 text-[#FB6B3C]" />
              <span className="text-[#ABFF02]">Update</span>
            </div>
          </div>
        </div>

        {/* 7. Closing Section */}
        <div className="scroll-section h-screen w-full flex items-center justify-center">
          <div className="text-center pointer-events-auto max-w-4xl mx-4">
            <h2 className="text-4xl md:text-6xl font-medium text-white mb-10 tracking-tight font-primary leading-tight drop-shadow-2xl">
              Building the digital foundation for India's next generation of infrastructure.
            </h2>
            <Link
              href="/dashboard"
              className="px-8 py-4 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold font-secondary rounded-xl transition-all shadow-[0_0_30px_rgba(171,255,2,0.2)] hover:shadow-[0_0_50px_rgba(171,255,2,0.4)] inline-flex items-center gap-3 mx-auto group text-lg"
            >
              Explore the Platform
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
        
      </div>
    </section>
  );
}
