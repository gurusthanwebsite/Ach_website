"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass, Wind, Moon } from "lucide-react";

export function PyramidSection() {
  const pillars = [
    {
      num: "I",
      title: "Sacred Geometry",
      subtitle: "51° 51' Golden Ratio",
      desc: "Constructed adhering to classical pyramid slope geometry, designed to foster natural stillness and minimize sensory distractions.",
      icon: <Compass className="w-5 h-5 text-spiritual-goldLight opacity-70" />,
    },
    {
      num: "II",
      title: "Anapanasati Sadhana",
      subtitle: "Pure Breath Observation",
      desc: "Sitting within the pyramid observing solely the natural incoming and outgoing breath, bringing the mind into deep quietude.",
      icon: <Wind className="w-5 h-5 text-spiritual-goldLight opacity-70" />,
    },
    {
      num: "III",
      title: "Soul Stillness",
      subtitle: "Universal Peace",
      desc: "A contemplative haven where individual meditation blossoms naturally without dogmas, rituals, or complicated techniques.",
      icon: <Moon className="w-5 h-5 text-spiritual-goldLight opacity-70" />,
    },
  ];

  return (
    <section className="py-28 md:py-40 bg-[#0E0A08] text-spiritual-ivory px-6 sm:px-12 lg:px-16 relative overflow-hidden">
      {/* Subtle ambient lighting vignette */}
      <div className="absolute inset-0 bg-radial-gradient from-spiritual-gold/10 via-transparent to-[#0E0A08]/90 pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <span className="text-xs font-sans tracking-[0.35em] uppercase text-[#C5A15A] font-bold block mb-4">
            Sacred Geometry & Stillness
          </span>
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-light text-spiritual-ivory leading-[1.12] mb-6">
            Experience the Stillness of <br />
            <span className="italic font-normal text-[#E5CCA0]">Pyramid Meditation</span>
          </h2>
          <p className="text-sm sm:text-base text-spiritual-sand/85 font-light leading-relaxed">
            Discover a dedicated sanctuary for quiet breath awareness and inner exploration within an architecturally consecrated pyramid environment, at the foot of Arunachala.
          </p>
          <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#C5A15A] to-transparent mx-auto mt-8" />
        </div>

        {/* Large Cinematic Pyramid Architectural Showcase */}
        <div className="relative h-[380px] sm:h-[520px] lg:h-[600px] w-full rounded-sm overflow-hidden border border-[#C5A15A]/35 shadow-sacred-lg mb-16">
          <Image
            src="/images/arunachala/pyramid-sacred-hall.jpg"
            alt="Interior Ambiance of the Meditation Pyramid at Gurusthan"
            fill
            className="object-cover editorial-zoom"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E0A08] via-[#0E0A08]/25 to-[#0E0A08]/60" />

          {/* Luxury Editorial Inscription Card */}
          <div className="absolute bottom-8 left-8 right-8 max-w-2xl bg-[#0E0A08]/90 backdrop-blur-md p-6 sm:p-8 rounded-sm border border-[#C5A15A]/35">
            <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-[#C5A15A] block mb-1 font-semibold">
              Spiritual Philosophy
            </span>
            <p className="text-xs sm:text-sm text-spiritual-sand font-light leading-relaxed">
              Pyramid meditation is embraced at Gurusthan as an intentional geometric sanctuary that fosters deep personal silence, calm presence, and harmonious self-awareness. It is offered as a pure spiritual practice without medical claims.
            </p>
          </div>
        </div>

        {/* 3 Architectural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {pillars.map((p, idx) => (
            <div
              key={idx}
              className="bg-[#17110C]/90 border border-[#C5A15A]/25 p-8 rounded-sm space-y-4 hover:border-[#C5A15A]/60 transition-all duration-300"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl text-[#C5A15A] font-light">
                  {p.num}
                </span>
                {p.icon}
              </div>
              <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-[#C5A15A] block font-semibold">
                {p.subtitle}
              </span>
              <h3 className="text-2xl font-serif text-spiritual-ivory font-normal">
                {p.title}
              </h3>
              <p className="text-xs sm:text-sm text-spiritual-sand/80 font-light leading-relaxed">
                {p.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Section Action */}
        <div className="text-center">
          <Link
            href="/the-pyramid"
            className="inline-flex items-center gap-3 px-9 py-4 text-xs font-sans tracking-[0.24em] uppercase bg-[#C5A15A] text-[#120E0B] font-bold rounded-sm hover:bg-[#E5CCA0] hover:scale-105 transition-all duration-300 shadow-gold-glow"
          >
            <span>Explore the Pyramid Sanctuary</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
