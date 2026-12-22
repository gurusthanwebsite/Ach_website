"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/data/site";
import { footerQuickLinks } from "@/data/navigation";
import { Sparkles, MapPin, Phone, Mail, Heart, ArrowUp } from "lucide-react";

export function Footer() {
  const pathname = usePathname();
  const currentYear = new Date().getFullYear();

  // Completely disconnect the public website footer on administrative and leadership dashboard routes
  if (pathname.startsWith("/connect/admin") || pathname.startsWith("/connect/leader")) {
    return null;
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-spiritual-charcoal text-spiritual-sand border-t border-spiritual-gold/25 relative overflow-hidden">
      {/* Decorative top gold line */}
      <div className="h-1 w-full bg-gradient-to-r from-spiritual-earth via-spiritual-gold to-spiritual-earth opacity-75" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-spiritual-sand/15">
          {/* Column 1: Brand & Philosophy (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-spiritual-gold/20 border border-spiritual-gold/40 flex items-center justify-center text-spiritual-gold">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-serif text-spiritual-ivory font-bold tracking-[0.14em] uppercase block">
                  GURUSTHAN <span className="text-spiritual-gold">ARUNACHALAM</span>
                </span>
                <span className="text-xs uppercase tracking-widest text-spiritual-sand/80 block mt-0.5">
                  A Vasudhaika Foundation Initiative
                </span>
              </div>
            </div>

            <p className="text-sm font-light text-spiritual-sand/85 leading-relaxed max-w-md">
              Established in January 2025 by Vasudhaika Foundation as a sanctuary of stillness, 
              Anapanasati meditation, Mouna Dhyanam, and loving Guruprasadam annadanam at the sacred foothills of Arunachala.
            </p>

            <div className="pt-2">
              <p className="text-xs tracking-widest uppercase text-spiritual-gold font-semibold mb-2">
                Core Spiritual Pillars
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                {["Meditation", "Mounam", "Guruprasadam", "Selfless Service"].map((pillar) => (
                  <span
                    key={pillar}
                    className="px-3 py-1 rounded-full bg-spiritual-earth/60 border border-spiritual-gold/25 text-spiritual-sand/90"
                  >
                    {pillar}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-sm font-serif uppercase tracking-[0.2em] text-spiritual-ivory border-b border-spiritual-gold/30 pb-2 inline-block">
              Sanctuary Navigation
            </h4>
            <ul className="space-y-2.5 text-xs font-light">
              {footerQuickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-spiritual-gold transition-colors inline-flex items-center gap-2 group"
                  >
                    <span className="text-spiritual-gold/60 group-hover:translate-x-1 transition-transform">
                      ›
                    </span>
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact & Visiting Info (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <h4 className="text-sm font-serif uppercase tracking-[0.2em] text-spiritual-ivory border-b border-spiritual-gold/30 pb-2 inline-block">
              Visit & Contact
            </h4>

            <div className="space-y-3.5 text-xs font-light text-spiritual-sand/85">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-spiritual-gold flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  {siteConfig.contact.address.full}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {siteConfig.contact.phones.map((p, idx) =>
                    p.value ? (
                      <a
                        key={idx}
                        href={`tel:${p.value}`}
                        className="hover:text-spiritual-gold transition-colors font-mono"
                      >
                        {p.display}
                      </a>
                    ) : (
                      <span key={idx} className="font-mono text-spiritual-sand/75">
                        {p.display}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <a
                  href={`mailto:${siteConfig.contact.email}`}
                  className="hover:text-spiritual-gold transition-colors"
                >
                  {siteConfig.contact.email}
                </a>
              </div>
            </div>

            <div className="p-4 rounded bg-spiritual-earth/40 border border-spiritual-gold/20 text-xs">
              <p className="font-medium text-spiritual-goldLight mb-1">
                Open Daily for Seekers
              </p>
              <p className="text-spiritual-sand/80 text-[11px] leading-relaxed">
                Free & Open to All. Dedicated to the silent grace of Mount Arunachala, Bhagavan Sri Ramana Maharshi & Brahmarshi Patriji.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Copyright, Policies & Back to Top */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-spiritual-sand/60 gap-4">
          <p className="text-center md:text-left">
            © {currentYear} {siteConfig.name} • {siteConfig.legal.legalName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/privacy-policy" className="hover:text-spiritual-gold transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-spiritual-gold transition-colors">
              Terms & Conditions
            </Link>
            <Link href="/refund-policy" className="hover:text-spiritual-gold transition-colors">
              Refund Policy
            </Link>
            <Link href="/contact" className="hover:text-spiritual-gold transition-colors">
              Contact Us
            </Link>
            <button
              onClick={scrollToTop}
              className="inline-flex items-center gap-1.5 text-spiritual-gold hover:text-spiritual-ivory transition-colors cursor-pointer"
            >
              <span>Back to Top</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
