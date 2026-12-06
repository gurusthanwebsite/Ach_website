"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, ArrowRight } from "lucide-react";

export function FinalCTA() {
  return (
    <section className="relative py-32 md:py-48 bg-[#0C0806] text-spiritual-ivory px-6 sm:px-12 overflow-hidden">
      {/* Background Sunset over Holy Arunachala */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/arunachala/arunachala-sunset-final.jpg"
          alt="Peaceful Sunset on Holy Mount Arunachala"
          fill
          className="object-cover object-center opacity-45 scale-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0806] via-[#0C0806]/65 to-[#0C0806]/85" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto text-center">
        <span className="text-xs font-sans tracking-[0.35em] uppercase text-[#C5A15A] font-bold block mb-6">
          A Sacred Call to the Soul
        </span>

        <h2 className="text-4xl sm:text-6xl lg:text-7xl font-serif text-spiritual-ivory font-light leading-[1.1] mb-8">
          Take a Moment. Be Still. <br className="hidden sm:inline" />
          <span className="italic font-normal text-[#E5CCA0]">Begin Within.</span>
        </h2>

        <p className="text-base sm:text-lg md:text-xl text-spiritual-sand font-light leading-relaxed max-w-2xl mx-auto mb-12">
          Step into a space dedicated to meditation, silence, and selfless service at the foothills of Arunachala. Our sanctuary is open freely to every seeker.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-6">
          <Link
            href="/visit"
            className="w-full sm:w-auto px-9 py-4 text-xs font-sans tracking-[0.24em] uppercase bg-[#C5A15A] text-[#120E0B] font-bold rounded-sm shadow-gold-glow hover:bg-[#E5CCA0] hover:scale-105 transition-all duration-300 inline-flex items-center justify-center gap-2"
          >
            <MapPin className="w-4 h-4 text-[#120E0B]" />
            Plan Your Visit
          </Link>
          <Link
            href="/meditation"
            className="w-full sm:w-auto px-9 py-4 text-xs font-sans tracking-[0.24em] uppercase border border-spiritual-ivory/60 text-spiritual-ivory hover:bg-spiritual-ivory hover:text-[#120E0B] rounded-sm transition-all duration-300 inline-flex items-center justify-center gap-2"
          >
            <span>Explore Meditation</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#C5A15A]/60 to-transparent mx-auto mt-16" />
      </div>
    </section>
  );
}
