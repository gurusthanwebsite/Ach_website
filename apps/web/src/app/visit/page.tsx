import React from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { visitData } from "@/data/visit";
import { siteConfig } from "@/data/site";
import { MapPin, Phone, Mail, Compass, Clock, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Visit & Stay Guide | Gurusthan Arunachalam",
  description: "Directions, visiting hours, etiquette guidelines, and accommodation policies for Gurusthan Arunachalam, situated opposite Ramana Ashram in Tiruvannamalai.",
};

export default function VisitPage() {
  return (
    <>
      <PageHero
        badge="Plan Your Pilgrimage"
        title="Visiting Gurusthan Arunachalam"
        subtitle="A Sacred Refuge in Tiruvannamalai"
        description="Comprehensive visitor guidelines, directions, meditation hall etiquette, and practical travel information for your journey to the sacred hill."
        image="https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=2000&q=85"
      />

      {/* SECTION: LOCATION & CONTACT OVERVIEW */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Left Contact Card (6 cols) */}
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                Sanctuary Address
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif text-spiritual-earth leading-tight">
                Gurusthan – Arunachalam
              </h2>
              <p className="text-sm uppercase tracking-widest text-spiritual-goldDark font-medium">
                A Vasudhaika Foundation Initiative
              </p>

              <div className="space-y-4 p-6 bg-spiritual-mist border border-spiritual-gold/25 rounded-sm text-sm text-spiritual-earth/85 font-light">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {visitData.address.fullAddress}
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Compass className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {visitData.address.landmark}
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

              {/* General Opening Hours Box */}
              <div className="p-6 bg-spiritual-charcoal text-spiritual-ivory rounded-sm border border-spiritual-gold/30">
                <div className="flex items-center gap-2 text-spiritual-gold text-xs uppercase tracking-widest font-semibold mb-2">
                  <Clock className="w-4 h-4" />
                  <span>Sanctuary Hours (Reference Demo)</span>
                </div>
                <div className="space-y-1.5 text-xs text-spiritual-sand font-light">
                  <p><strong>Gates Open:</strong> {siteConfig.demoTimings.centreOpen}</p>
                  <p><strong>Morning Pyramid Dhyanam:</strong> {siteConfig.demoTimings.morningDhyanam}</p>
                  <p><strong>Evening Pyramid Dhyanam:</strong> {siteConfig.demoTimings.eveningDhyanam}</p>
                  <p><strong>Guruprasadam (Lunch):</strong> {siteConfig.demoTimings.guruprasadamLunch}</p>
                  <p><strong>Guruprasadam (Dinner):</strong> {siteConfig.demoTimings.guruprasadamDinner}</p>
                </div>
              </div>
            </div>

            {/* Right Map Placeholder (6 cols) */}
            <div className="lg:col-span-6">
              <div className="bg-spiritual-charcoal rounded-sm overflow-hidden border border-spiritual-gold/35 shadow-sacred h-[520px] flex flex-col justify-between p-8 text-spiritual-ivory relative">
                <div className="absolute inset-0 opacity-15 pointer-events-none">
                  <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id="visit-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#C5A15A" strokeWidth="0.8" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#visit-grid)" />
                  </svg>
                </div>

                <div className="relative z-10">
                  <span className="text-xs uppercase tracking-widest text-spiritual-gold block mb-1">
                    Girivalam Route Map
                  </span>
                  <h3 className="text-2xl font-serif text-spiritual-ivory">
                    Sacred Foothills of Arunachala
                  </h3>
                  <p className="text-xs text-spiritual-sand font-light mt-1">
                    Located near Swarnabhoomi and Vanadurga Temple, directly opposite Sri Ramanasramam.
                  </p>
                </div>

                <div className="relative z-10 my-auto text-center py-8">
                  <div className="inline-flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-spiritual-gold/20 border-2 border-spiritual-gold flex items-center justify-center text-spiritual-gold animate-bounce shadow-gold-glow mb-2">
                      <MapPin className="w-8 h-8" />
                    </div>
                    <span className="text-base font-serif text-spiritual-ivory tracking-wider uppercase">
                      GURUSTHAN ARUNACHALAM
                    </span>
                    <span className="text-xs text-spiritual-sand/80">
                      Opposite Ramana Maharshi Ashram, Tiruvannamalai
                    </span>
                  </div>
                </div>

                <div className="relative z-10 pt-4 border-t border-spiritual-sand/20 text-xs text-spiritual-sand flex items-center justify-between">
                  <span>Tamil Nadu, India • Pin 606601</span>
                  <span className="text-spiritual-gold font-mono">Girivalam Road</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: HOW TO REACH TIRUVANNAMALAI */}
      <section className="py-24 bg-spiritual-mist border-y border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Travel Logistics"
            title="How to Reach Gurusthan"
            subtitle="Air, Rail & Road Access"
            description="Tiruvannamalai is well-connected by road and rail from Chennai, Bengaluru, and Puducherry."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visitData.gettingHere.map((item, idx) => (
              <div
                key={idx}
                className="bg-spiritual-ivory p-6 rounded-sm border border-spiritual-gold/25 shadow-sm"
              >
                <span className="text-[10px] uppercase tracking-widest text-spiritual-goldDark font-semibold block mb-1">
                  {item.mode}
                </span>
                <h4 className="text-lg font-serif text-spiritual-earth mb-2">
                  {item.title}
                </h4>
                <p className="text-xs text-spiritual-earth/75 font-light leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: VISITOR ETIQUETTE & GUIDELINES */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <SectionHeading
            badge="Sanctuary Code"
            title="Meditation Etiquette & Guidelines"
            subtitle="Preserving the Field of Silence"
            description="We kindly request all visitors and meditators to respect the sacred discipline of the sanctuary."
          />

          <div className="space-y-4">
            {visitData.etiquette.map((item, idx) => (
              <div
                key={idx}
                className="p-6 bg-spiritual-mist border border-spiritual-gold/25 rounded-sm flex items-start gap-4"
              >
                <div className="w-8 h-8 rounded-full bg-spiritual-gold/15 text-spiritual-goldDark flex items-center justify-center flex-shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-serif text-spiritual-earth font-medium mb-1">
                    {item.rule}
                  </h4>
                  <p className="text-xs sm:text-sm text-spiritual-earth/75 font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: ACCOMMODATION INFORMATION (MARKED CLEARLY AS DEMO / UNCONFIRMED) */}
      <section className="py-20 bg-spiritual-charcoal text-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="p-8 sm:p-10 rounded-sm border-2 border-spiritual-saffron/40 bg-spiritual-earth/40 shadow-sacred">
            <div className="flex items-center gap-2.5 text-spiritual-saffronLight text-xs uppercase tracking-widest font-semibold mb-3">
              <AlertTriangle className="w-4 h-4 text-spiritual-saffron" />
              <span>{visitData.accommodationNotice.status}</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-serif text-spiritual-ivory mb-4">
              {visitData.accommodationNotice.title}
            </h3>

            <p className="text-sm text-spiritual-sand font-light leading-relaxed mb-6">
              {visitData.accommodationNotice.description}
            </p>

            <ul className="space-y-2.5 text-xs text-spiritual-sand/85 font-light mb-8">
              {visitData.accommodationNotice.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-spiritual-saffron flex-shrink-0 mt-1.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-spiritual-sand/20 flex flex-wrap gap-4 items-center">
              <Button href="/contact" variant="gold" size="md">
                Contact Office for Current Room Status
              </Button>
              <span className="text-[11px] text-spiritual-sand/70">
                Independent guest houses available along Girivalam Road
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
