"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export function Introduction() {
  return (
    <section id="intro-section" className="py-28 md:py-40 bg-[#FBF8F3] px-6 sm:px-12 lg:px-16 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center">
          {/* Column 1: Editorial Architectural Photography */}
          <div className="lg:col-span-6 relative">
            <div className="relative h-[500px] sm:h-[620px] w-full rounded-sm overflow-hidden shadow-sacred border border-[#C5A15A]/30">
              <Image
                src="/images/arunachala/meditation-stillness.jpg"
                alt="Meditation and Inner Awareness at Gurusthan Arunachalam"
                fill
                className="object-cover editorial-zoom"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140E0B]/85 via-transparent to-transparent opacity-80" />
            </div>

            {/* Overlapping Floating Quote Plaque */}
            <div className="absolute -bottom-8 sm:-bottom-10 left-6 sm:left-10 right-6 sm:right-10 bg-[#140E0B]/95 backdrop-blur-md p-6 sm:p-8 rounded-sm border border-[#C5A15A]/40 shadow-sacred-lg text-spiritual-ivory">
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#C5A15A] block mb-2 font-sans font-semibold">
                Wisdom of the Silent Hill
              </span>
              <p className="text-sm sm:text-base font-serif italic text-spiritual-sand font-light leading-relaxed">
                "Silence is ever-speaking; it is the perennial flow of language. It is interrupted by speaking; for words obstruct this mute language."
              </p>
              <p className="text-[10px] uppercase tracking-widest text-[#E5CCA0] mt-2 font-sans">
                — Bhagavan Sri Ramana Maharshi
              </p>
            </div>
          </div>

          {/* Column 2: Deep Editorial Text */}
          <div className="lg:col-span-6 space-y-8 pt-8 lg:pt-0">
            <div>
              <span className="text-xs font-sans tracking-[0.3em] uppercase text-[#947228] font-bold block mb-3">
                The Sanctuary Genesis
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif text-spiritual-earth font-light leading-[1.12]">
                A Space to Discover the <br />
                <span className="italic font-normal text-[#B86624]">Silence Within</span>
              </h2>
            </div>

            <p className="text-base sm:text-lg text-spiritual-earth/85 font-light leading-relaxed">
              At the sacred foothills of Arunachala, Gurusthan Arunachalam welcomes seekers into an atmosphere of meditation, silence, and selfless service.
            </p>

            <p className="text-sm sm:text-base text-spiritual-earth/75 font-light leading-relaxed">
              Established by <strong>Vasudhaika Foundation</strong> in January 2025, Gurusthan provides an unhurried, serene refuge for individuals to explore meditation and inner awareness. Drawing deep inspiration from Mount Arunachala, Sri Ramana Maharshi, and Brahmarshi Patriji, our doors are open to every soul yearning for genuine quietude.
            </p>

            <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <Link
                href="/about"
                className="inline-flex items-center gap-3 text-xs uppercase tracking-[0.22em] font-sans text-spiritual-earth hover:text-[#947228] font-bold pb-1 border-b-2 border-[#C5A15A] transition-all group"
              >
                <span>Discover Our Journey</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 text-[#C5A15A]" />
              </Link>

              <Link
                href="/the-pyramid"
                className="inline-flex items-center gap-3 text-xs uppercase tracking-[0.22em] font-sans text-spiritual-goldDark hover:text-spiritual-earth font-bold pb-1 border-b border-spiritual-sand hover:border-spiritual-earth transition-colors group"
              >
                <span>Experience The Pyramid</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
