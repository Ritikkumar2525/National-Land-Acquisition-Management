"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";

const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Capabilities", href: "/#capabilities" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "WebGIS", href: "/map" },
  { label: "AI Review", href: "/ai-review" },
  { label: "Audit Ledger", href: "/audit" },
  { label: "Contact", href: "/#reach-us" },
];

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b border-transparent",
        isScrolled
          ? "bg-[#000000]/80 backdrop-blur-md border-white/5 py-4"
          : "bg-transparent py-5"
      )}
    >
      <div className="w-full max-w-[1400px] mx-auto px-6 flex items-center justify-between">
        <Link href="/" className="relative z-50 flex-shrink-0">
          <Logo />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6 absolute left-1/2 -translate-x-1/2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-[14px] font-medium text-white/70 hover:text-white transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-5 relative z-50">
          <Link
            href="/login"
            className="text-[14px] font-medium text-white/70 hover:text-white transition-colors"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/10 text-white text-[14px] font-medium rounded-full transition-all duration-200"
          >
            Get started
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          className="md:hidden relative z-50 p-2 -mr-2 text-white"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        {/* Mobile Menu Overlay */}
        <div
          className={cn(
            "fixed inset-0 bg-[#052424] z-40 flex flex-col justify-center px-8 transition-all duration-500",
            mobileMenuOpen
              ? "opacity-100 visible"
              : "opacity-0 invisible pointer-events-none"
          )}
        >
          <nav className="flex flex-col gap-5">
            {NAV_LINKS.map((link, i) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-3xl sm:text-4xl font-light tracking-tight text-white transition-all duration-500 hover:translate-x-2 flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  transitionDelay: mobileMenuOpen ? `${i * 40}ms` : "0ms",
                  transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
                  opacity: mobileMenuOpen ? 1 : 0,
                }}
              >
                {link.label}
              </Link>
            ))}

            <div className="mt-6 flex flex-col gap-4">
              <Link
                href="/login"
                className="text-xl font-medium text-white hover:text-white/80"
                onClick={() => setMobileMenuOpen(false)}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center px-8 py-4 bg-white/10 border border-white/10 text-white font-medium rounded-full hover:bg-white/20 transition-all"
                onClick={() => setMobileMenuOpen(false)}
              >
                Get started
              </Link>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
