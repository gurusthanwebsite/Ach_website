"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, MapPin, UserCheck } from "lucide-react";
import { navigationLinks, desktopNavLinks } from "@/data/navigation";
import { cn } from "@/lib/utils";

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const isHome = pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Completely disconnect the public website header on administrative and leadership dashboard routes
  if (pathname.startsWith("/connect/admin") || pathname.startsWith("/connect/leader")) {
    return null;
  }

  const navDark = !isScrolled && isHome;

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-40 transition-all duration-500 ease-out",
          navDark
            ? "bg-gradient-to-b from-spiritual-charcoal/90 via-spiritual-charcoal/50 to-transparent py-3.5 sm:py-4 text-spiritual-ivory"
            : "bg-spiritual-ivory/95 backdrop-blur-md py-2.5 sm:py-3 shadow-sacred border-b border-spiritual-gold/20 text-spiritual-earth"
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Brand Identity (Monogram & Sacred Typography) */}
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-3 group focus:outline-none shrink-0"
            >
              <div
                className={cn(
                  "w-8 h-8 sm:w-10 sm:h-10 rounded-sm flex items-center justify-center transition-all duration-500 border shrink-0",
                  navDark
                    ? "border-spiritual-gold/40 bg-spiritual-charcoal/40 text-spiritual-goldLight group-hover:border-spiritual-gold"
                    : "border-spiritual-gold/50 bg-spiritual-mist text-spiritual-goldDark group-hover:bg-spiritual-gold group-hover:text-spiritual-charcoal"
                )}
              >
                <span className="font-serif text-xs sm:text-base font-light tracking-widest text-spiritual-gold">
                  GA
                </span>
              </div>
              <div className="flex flex-col">
                <span
                  className={cn(
                    "text-xs sm:text-base font-serif tracking-[0.1em] sm:tracking-[0.12em] uppercase font-normal leading-none",
                    navDark ? "text-spiritual-ivory" : "text-spiritual-earth"
                  )}
                >
                  GURUSTHAN <span className="text-spiritual-gold italic">ARUNACHALAM</span>
                </span>
                <span
                  className={cn(
                    "text-[7.5px] sm:text-[8.5px] tracking-[0.16em] sm:tracking-[0.2em] uppercase font-sans mt-1",
                    navDark ? "text-spiritual-sand/75" : "text-spiritual-earth/70"
                  )}
                >
                  A Vasudhaika Foundation Initiative
                </span>
              </div>
            </Link>

            {/* Center: Curated Desktop Navigation (Clean, Spacious, Zero Overflow) */}
            <nav
              className="hidden lg:flex items-center space-x-0.5 xl:space-x-1"
              aria-label="Main Navigation"
            >
              {desktopNavLinks.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "px-2.5 py-1 text-[11px] tracking-[0.14em] uppercase transition-all duration-300 relative group font-sans whitespace-nowrap",
                      isActive
                        ? navDark
                          ? "text-spiritual-gold font-medium"
                          : "text-spiritual-goldDark font-semibold"
                        : navDark
                        ? "text-spiritual-ivory/80 hover:text-spiritual-gold"
                        : "text-spiritual-earth/75 hover:text-spiritual-goldDark"
                    )}
                  >
                    {item.title}
                    <span
                      className={cn(
                        "absolute bottom-0 left-2.5 right-2.5 h-[1.5px] transition-all duration-300",
                        isActive
                          ? "bg-spiritual-gold scale-x-100"
                          : "bg-spiritual-gold scale-x-0 group-hover:scale-x-100"
                      )}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* Right: Actions & Mobile Hamburger */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Connect Portal Pill */}
              <Link
                href="/connect"
                className={cn(
                  "hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] sm:text-[11px] font-sans tracking-[0.14em] uppercase rounded-full transition-all duration-300 border",
                  pathname.startsWith("/connect")
                    ? "border-spiritual-gold bg-spiritual-gold/20 text-spiritual-gold font-medium"
                    : navDark
                    ? "border-spiritual-gold/30 bg-spiritual-charcoal/40 text-spiritual-goldLight/90 hover:border-spiritual-gold hover:text-spiritual-gold hover:bg-spiritual-gold/10"
                    : "border-spiritual-sand/80 bg-spiritual-mist/60 text-spiritual-earth hover:border-spiritual-gold/60 hover:text-spiritual-goldDark hover:bg-spiritual-gold/10"
                )}
                title="Gurusthan Connect — Devotee & Seva Portal"
              >
                <UserCheck className="w-3 h-3 text-spiritual-gold shrink-0" />
                <span>Connect</span>
              </Link>

              {/* Primary Sacred CTA: Plan Visit */}
              <Link
                href="/visit"
                className={cn(
                  "hidden sm:inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-[11px] font-sans tracking-[0.16em] uppercase rounded-sm transition-all duration-300 font-medium whitespace-nowrap",
                  navDark
                    ? "bg-spiritual-gold text-spiritual-charcoal hover:bg-spiritual-goldLight shadow-sm"
                    : "bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-charcoal shadow-sm border border-spiritual-gold/30"
                )}
              >
                <MapPin className="w-3 h-3 opacity-80 shrink-0" />
                <span className="hidden sm:inline">Plan</span>
                <span>Visit</span>
              </Link>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className={cn(
                  "lg:hidden p-1.5 sm:p-2 rounded-sm transition-colors focus:outline-none",
                  navDark
                    ? "text-spiritual-ivory hover:bg-white/10"
                    : "text-spiritual-earth hover:bg-spiritual-sand/30"
                )}
                aria-label={isMobileMenuOpen ? "Close Menu" : "Open Menu"}
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-spiritual-charcoal/98 backdrop-blur-2xl flex flex-col justify-between p-6 sm:p-8 overflow-y-auto animate-fade-in">
          <div>
            <div className="flex items-center justify-between pb-5 border-b border-spiritual-gold/20">
              <div>
                <div className="text-base sm:text-lg font-serif text-spiritual-ivory tracking-[0.14em] uppercase">
                  GURUSTHAN ARUNACHALAM
                </div>
                <div className="text-[9px] tracking-[0.24em] text-spiritual-sand/75 uppercase mt-1">
                  Vasudhaika Foundation
                </div>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-spiritual-sand hover:text-spiritual-ivory p-2 rounded focus:outline-none"
                aria-label="Close menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Mobile Navigation Links */}
            <nav className="mt-6 space-y-1.5">
              {navigationLinks.map((item) => {
                const isActive = pathname === item.href;
                const isConnect = item.href === "/connect";
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "block px-3.5 py-2.5 text-xs sm:text-sm font-sans tracking-[0.18em] uppercase transition-all rounded-sm flex items-center justify-between",
                      isActive
                        ? "text-spiritual-gold font-semibold bg-spiritual-gold/10 border-l-2 border-spiritual-gold"
                        : isConnect
                        ? "text-spiritual-goldLight font-medium bg-spiritual-charcoal/50 border border-spiritual-gold/30 hover:border-spiritual-gold/60"
                        : "text-spiritual-sand hover:text-spiritual-ivory hover:bg-white/5"
                    )}
                  >
                    <span>{item.title}</span>
                    {isConnect && <UserCheck className="w-3.5 h-3.5 text-spiritual-gold" />}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Mobile Bottom Actions */}
          <div className="pt-6 border-t border-spiritual-gold/20 space-y-3 mt-8">
            <Link
              href="/visit"
              className="block w-full py-3 text-center text-xs uppercase tracking-[0.22em] font-sans bg-spiritual-gold text-spiritual-charcoal font-semibold rounded-sm hover:bg-spiritual-goldLight transition-colors shadow-sm"
            >
              Plan Your Visit
            </Link>
            <p className="text-center text-[10px] text-spiritual-sand/60 font-light font-sans">
              Opp. Ramana Ashram, Girivalam Road, Tiruvannamalai
            </p>
          </div>
        </div>
      )}
    </>
  );
}
