import React from "react";

interface LogoProps {
  className?: string;
  showText?: boolean;
}

export function Logo({ className, showText = true }: LogoProps) {
  return (
    <div className="flex items-center gap-3">
      {/* 
        This geometric isometric cube represents 'Land Parcels' and 'Digital Infrastructure'.
        The bright neon green (#ABFF02) and warning orange (#FB6B3C) nodes match 
        the Terminal Industries futuristic aesthetic.
      */}
      <svg 
        width="32" 
        height="32" 
        viewBox="0 0 32 32" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg" 
        className={className}
      >
        {/* Main Hexagon (Isometric Cube Outline) */}
        <path 
          d="M16 2 L30 9 V23 L16 30 L2 23 V9 Z" 
          stroke="#ABFF02" 
          strokeWidth="2" 
          strokeLinejoin="round" 
          fill="rgba(171, 255, 2, 0.05)" 
        />
        
        {/* Inner Y-Shape (Creating 3 visible faces) */}
        <path 
          d="M2 9 L16 16 L30 9" 
          stroke="#ABFF02" 
          strokeWidth="2" 
          strokeLinejoin="round" 
        />
        <path 
          d="M16 16 V30" 
          stroke="#ABFF02" 
          strokeWidth="2" 
          strokeLinejoin="round" 
        />
        
        {/* Abstract "N" (for NLAMS) integrated into the left face */}
        <path 
          d="M6 13.5 V20.5 L12 15.5 V22.5" 
          stroke="white" 
          strokeWidth="1.5" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />
        
        {/* Abstract data lines on the right face */}
        <path 
          d="M20 15 L26 11.5" 
          stroke="rgba(255,255,255,0.4)" 
          strokeWidth="1.5" 
          strokeLinecap="round" 
        />
        <path 
          d="M20 19 L26 15.5" 
          stroke="rgba(255,255,255,0.4)" 
          strokeWidth="1.5" 
          strokeLinecap="round" 
        />
        
        {/* Central Core Data Node */}
        <circle cx="16" cy="16" r="3.5" fill="#FB6B3C" />
        <circle cx="16" cy="16" r="1.5" fill="white" />
        
        {/* Perimeter Nodes */}
        <circle cx="16" cy="2" r="1.5" fill="#ABFF02" />
        <circle cx="30" cy="9" r="1.5" fill="#ABFF02" />
        <circle cx="30" cy="23" r="1.5" fill="#ABFF02" />
        <circle cx="16" cy="30" r="1.5" fill="#ABFF02" />
        <circle cx="2" cy="23" r="1.5" fill="#ABFF02" />
        <circle cx="2" cy="9" r="1.5" fill="#ABFF02" />
      </svg>

      {showText && (
        <div className="flex flex-col justify-center">
          <span className="font-mono font-bold tracking-tight text-lg text-white leading-none shadow-black drop-shadow-md">
            NLAMS
          </span>
          <span className="text-[8px] font-mono uppercase tracking-[0.2em] text-[#ABFF02] leading-none mt-1 opacity-80">
            System
          </span>
        </div>
      )}
    </div>
  );
}
