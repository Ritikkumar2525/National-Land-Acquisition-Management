"use client";

import React, { useRef } from "react";
import { motion, useInView, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

interface TextRevealProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
  splitBy?: "word" | "char";
  staggerDelay?: number;
}

export function TextReveal({
  text,
  as: Tag = "p",
  className,
  delay = 0,
  splitBy = "word",
  staggerDelay = 0.05,
}: TextRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  const items = splitBy === "word" ? text.split(" ") : text.split("");

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: staggerDelay, delayChildren: delay },
    },
  };

  const childVariants: Variants = {
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring" as const,
        damping: 12,
        stiffness: 100,
      },
    },
    hidden: {
      opacity: 0,
      y: 20,
      transition: {
        type: "spring" as const,
        damping: 12,
        stiffness: 100,
      },
    },
  };

  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      variants={containerVariants}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      role="presentation"
    >
      <Tag>
        {items.map((item, index) => (
          <span
            key={index}
            style={{
              overflow: "hidden",
              display: "inline-block",
              marginRight: splitBy === "word" ? "0.25em" : "0",
            }}
          >
            <motion.span style={{ display: "inline-block" }} variants={childVariants}>
              {item === " " ? "\u00A0" : item}
            </motion.span>
          </span>
        ))}
      </Tag>
    </motion.div>
  );
}
