"use client";

import React from "react";
import { siteConfig } from "@/data/site";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { MapPin, Phone, Mail, Compass, Clock, CheckCircle } from "lucide-react";

export function VisitSection() {
  return (
    <section className="py-24 md:py-32 bg-spiritual-mist border-t border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <SectionHeading
          badge="Pilgrimage & Directions"
          title="Your Journey to Stillness Begins Here"
          subtitle="Plan Your Visit to Tiruvannamalai"
          description="Situated directly opposite Sri Ramana Maharshi Ashram on the holy Girivalam road, Gurusthan welcomes all seekers with warmth and open arms."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-14">
          {/* Left: Contact & Key Highlights (6 cols) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-spiritual-ivory p-8 rounded-sm border border-spiritual-gold/25 shadow-sm space-y-6">
              <h3 className="text-2xl font-serif text-spiritual-earth">
                Gurusthan – Arunachalam
              </h3>
              <p className="text-xs uppercase tracking-widest text-spiritual-goldDark font-semibold">
                Vanadurga Temple, Near Swarnabhoomi
              </p>

              <div className="space-y-4 text-sm text-spiritual-earth/85 font-light">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {siteConfig.contact.address.full}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-spiritual-gold flex-shrink-0" />
                  <div className="flex flex-wrap gap-x-4">
                    {siteConfig.contact.phones.map((p) => (
                      <a
                        key={p.value}
                        href={`tel:${p.value}`}
                        className="hover:text-spiritual-goldDark font-mono transition-colors"
                      >
                        {p.display}
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-spiritual-gold flex-shrink-0" />
                  <a
                    href={`mailto:${siteConfig.contact.email}`}
                    className="hover:text-spiritual-goldDark transition-colors"
                  >
                    {siteConfig.contact.email}
                  </a>
                </div>
              </div>

              <div className="pt-4 border-t border-spiritual-sand/40 flex flex-wrap gap-4">
                <Button href="/visit" variant="primary" size="md">
                  Complete Visitor Guide
                </Button>
                <Button href="/contact" variant="outline" size="md">
                  Contact Us
                </Button>
              </div>
            </div>

            {/* Quick Visitor Etiquette Box */}
            <div className="p-6 bg-spiritual-earth/5 border border-spiritual-gold/30 rounded-sm">
              <h4 className="text-xs uppercase tracking-widest text-spiritual-goldDark font-semibold mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Visitor Guidelines Summary
              </h4>
              <ul className="space-y-2 text-xs text-spiritual-earth/80 font-light">
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-spiritual-forest flex-shrink-0" />
                  <span>Maintain silence in all meditation halls and pyramid sittings.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-spiritual-forest flex-shrink-0" />
                  <span>Dress modestly and respectfully for a sacred space.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-spiritual-forest flex-shrink-0" />
                  <span>Strictly non-smoking, alcohol-free, vegetarian sanctuary.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right: Map & Directions Placeholder (6 cols) */}
          <div className="lg:col-span-6">
            <div className="bg-spiritual-charcoal rounded-sm overflow-hidden border border-spiritual-gold/35 shadow-sacred relative h-[450px] flex flex-col justify-between p-8 text-spiritual-ivory">
              <div className="absolute inset-0 opacity-20 pointer-events-none">
                <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#C5A15A" strokeWidth="0.8" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid-pattern)" />
                </svg>
              </div>

              <div className="relative z-10">
                <span className="text-[11px] font-semibold uppercase tracking-widest px-3 py-1 rounded bg-spiritual-gold/20 text-spiritual-goldLight border border-spiritual-gold/40">
                  Location Overview
                </span>
                <h4 className="text-2xl font-serif text-spiritual-ivory mt-4 mb-2">
                  Tiruvannamalai, Tamil Nadu
                </h4>
                <p className="text-xs text-spiritual-sand font-light leading-relaxed max-w-md">
                  Nestled on the famous 14 km Girivalam circumambulation path, just footsteps from Sri Ramanasramam.
                </p>
              </div>

              <div className="relative z-10 my-auto text-center py-6">
                <div className="inline-flex flex-col items-center">
                  <div className="w-14 h-14 rounded-full bg-spiritual-gold/25 border-2 border-spiritual-gold flex items-center justify-center text-spiritual-gold animate-bounce shadow-gold-glow">
                    <MapPin className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-serif text-spiritual-goldLight mt-2 tracking-wider">
                    GURUSTHAN ARUNACHALAM
                  </span>
                  <span className="text-[10px] text-spiritual-sand/70 uppercase tracking-widest">
                    Opposite Ramana Maharshi Ashram
                  </span>
                </div>
              </div>

              <div className="relative z-10 pt-4 border-t border-spiritual-sand/20 flex items-center justify-between text-xs text-spiritual-sand">
                <span>Verified Location Coordinates</span>
                <span className="font-mono text-spiritual-gold">12.2253° N, 79.0747° E (Approx)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
