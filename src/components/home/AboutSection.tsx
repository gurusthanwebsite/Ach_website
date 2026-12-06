"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function AboutSection() {
  const points = [
    {
      num: "01",
      title: "Consecrated January 2025",
      desc: "Founded by Vasudhaika Foundation as an enduring spiritual sanctuary for visitors to Tiruvannamalai.",
    },
    {
      num: "02",
      title: "Guided by the Sacred Mountain",
      desc: "Rooted in the eternal silence of holy Arunachala and the living guidance of Bhagavan Sri Ramana Maharshi.",
    },
    {
      num: "03",
      title: "Universal Meditation Science",
      desc: "Championing natural breath awareness (Anapanasati) as taught by Brahmarshi Pitamaha Patriji.",
    },
    {
      num: "04",
      title: "Pure Vegetarian Annadanam",
      desc: "Serving simple, loving Guruprasadam vegetarian food freely to all seekers and pilgrims daily.",
    },
  ];

  return (
    <section className="py-28 md:py-36 bg-spiritual-mist border-t border-spiritual-sand/40 px-6 sm:px-12 lg:px-16 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center">
          {/* Left: Narrative & Values */}
          <div className="lg:col-span-6 space-y-8">
            <div>
              <span className="text-xs font-sans tracking-[0.3em] uppercase text-spiritual-goldDark font-semibold block mb-3">
                A Sanctuary for Seekers
              </span>
              <h2 className="text-3xl sm:text-5xl font-serif text-spiritual-earth font-light leading-[1.15]">
                Quietude Rooted in <br />
                <span className="italic font-normal text-spiritual-saffron">Selfless Service</span>
              </h2>
            </div>

            <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
              Gurusthan Arunachalam was established by <strong>Vasudhaika Foundation</strong> to offer a pure, contemplative haven where any sincere soul can pause, sit in sacred silence, and reconnect with their original inner nature.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              {points.map((pt, idx) => (
                <div key={idx} className="space-y-1.5 border-l-2 border-spiritual-gold/40 pl-4">
                  <span className="text-[10px] font-sans tracking-[0.25em] text-spiritual-goldDark uppercase font-semibold block">
                    {pt.num}
                  </span>
                  <h4 className="text-base font-serif text-spiritual-earth font-normal">
                    {pt.title}
                  </h4>
                  <p className="text-xs text-spiritual-earth/75 font-light leading-relaxed">
                    {pt.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <Link
                href="/about"
                className="inline-flex items-center gap-3 text-xs uppercase tracking-[0.22em] font-sans text-spiritual-earth hover:text-spiritual-goldDark font-semibold pb-1 border-b border-spiritual-gold/60 transition-colors group"
              >
                <span>Read the Full Sanctuary Story</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 text-spiritual-gold" />
              </Link>
            </div>
          </div>

          {/* Right: Asymmetrical Visual Heritage Frame */}
          <div className="lg:col-span-6 relative">
            <div className="grid grid-cols-2 gap-5 items-end">
              <div className="relative h-80 sm:h-96 rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                <Image
                  src="https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=85"
                  alt="Silent Meditation at Gurusthan"
                  fill
                  className="object-cover editorial-zoom"
                />
              </div>
              <div className="relative h-64 sm:h-80 rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                <Image
                  src="https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=85"
                  alt="Mount Arunachala Peak"
                  fill
                  className="object-cover editorial-zoom"
                />
              </div>
            </div>

            {/* Heritage Seal Plaque */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-spiritual-charcoal/95 text-spiritual-ivory border border-spiritual-gold p-6 rounded-sm text-center shadow-sacred-lg backdrop-blur-md">
              <span className="text-[10px] uppercase tracking-[0.3em] text-spiritual-gold block mb-1">
                Vasudhaika Foundation
              </span>
              <span className="text-base font-serif block italic">
                Established January 2025
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
