"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

type FlowStage = "families" | "rr" | "compensation" | "possession";

const STAGES: Array<{
  key: FlowStage;
  step: number;
  title: string;
  subtitle: string;
  href: string;
}> = [
  {
    key: "families",
    step: 1,
    title: "Affected Families",
    subtitle: "Landowners & Households",
    href: "/families",
  },
  {
    key: "rr",
    step: 2,
    title: "R&R Workflow",
    subtitle: "All Project Parcels",
    href: "/rr",
  },
  {
    key: "compensation",
    step: 3,
    title: "Compensation",
    subtitle: "R&R Plots Only",
    href: "/compensation",
  },
  {
    key: "possession",
    step: 4,
    title: "Possession Records",
    subtitle: "Disbursed Plots Only",
    href: "/possession",
  },
];

export function AcquisitionFlowBar({ currentStage }: { currentStage: FlowStage }) {
  return (
    <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-3">
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2">
        {STAGES.map((stage, idx) => {
          const active = stage.key === currentStage;
          return (
            <React.Fragment key={stage.key}>
              <Link
                href={stage.href}
                className={`flex-1 flex items-center gap-3 px-3.5 py-2.5 rounded-lg border transition-colors ${
                  active
                    ? "bg-[#ABFF02]/15 border-[#ABFF02]/40 text-white"
                    : "bg-white/[0.02] border-white/5 text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-mono flex items-center justify-center shrink-0 ${
                    active ? "bg-[#ABFF02] text-black font-semibold" : "bg-white/10 text-white/70"
                  }`}
                >
                  {stage.step}
                </span>
                <div className="min-w-0">
                  <p className={`text-xs font-medium truncate ${active ? "text-[#ABFF02]" : "text-white"}`}>
                    {stage.title}
                  </p>
                  <p className="text-[10px] font-mono text-white/45 truncate">{stage.subtitle}</p>
                </div>
              </Link>
              {idx < STAGES.length - 1 && (
                <ChevronRight className="hidden md:block w-4 h-4 text-white/25 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
