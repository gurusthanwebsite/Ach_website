import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { meditationPractices } from "@/data/meditation";

export function MeditationSection() {
  return (
    <section className="py-28 md:py-36 bg-spiritual-ivory px-6 sm:px-12 lg:px-16">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <span className="text-xs font-sans tracking-[0.35em] uppercase text-spiritual-goldDark font-semibold block mb-4">
            Timeless Practices
          </span>
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-light text-spiritual-earth leading-[1.12] mb-6">
            Return to Your <br />
            <span className="italic font-normal text-spiritual-saffron">Natural Stillness</span>
          </h2>
          <p className="text-sm sm:text-base text-spiritual-earth/80 font-light leading-relaxed">
            Simple, natural, and profound spiritual practices centred upon mindful breath awareness, the sacred power of noble silence, and shared group presence.
          </p>
          <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-spiritual-gold/60 to-transparent mx-auto mt-8" />
        </div>

        {/* 3 Numbered Practice Showcases */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10 mb-16">
          {meditationPractices.map((practice, idx) => (
            <div
              key={practice.id}
              className="luxury-card rounded-sm overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-64 sm:h-72 w-full overflow-hidden bg-spiritual-charcoal/20">
                  <Image
                    src={practice.image}
                    alt={practice.title}
                    fill
                    className="object-cover editorial-zoom"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/80 via-transparent to-transparent opacity-80" />
                  <div className="absolute top-4 left-4">
                    <span className="text-[10px] font-sans tracking-[0.25em] uppercase px-3 py-1 rounded-sm bg-spiritual-charcoal/85 text-spiritual-goldLight border border-spiritual-gold/30">
                      Practice 0{idx + 1}
                    </span>
                  </div>
                </div>

                <div className="p-8">
                  <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-spiritual-goldDark font-semibold block mb-2">
                    {practice.subtitle}
                  </span>
                  <h3 className="text-2xl font-serif text-spiritual-earth mb-3 font-normal leading-snug">
                    {practice.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-spiritual-earth/80 leading-relaxed font-light mb-6">
                    {practice.shortDesc}
                  </p>
                </div>
              </div>

              <div className="p-8 pt-0 border-t border-spiritual-sand/30 flex items-center justify-between">
                <Link
                  href={`/meditation#${practice.id}`}
                  className="text-xs font-sans tracking-[0.2em] uppercase font-semibold text-spiritual-earth hover:text-spiritual-goldDark transition-colors inline-flex items-center gap-2 group"
                >
                  <span>Explore Practice</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 text-spiritual-gold" />
                </Link>
                <span className="text-[10px] uppercase tracking-widest text-spiritual-sand font-mono">
                  Daily Sittings
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link
            href="/meditation"
            className="inline-flex items-center gap-3 px-8 py-4 text-xs font-sans tracking-[0.22em] uppercase border border-spiritual-earth text-spiritual-earth hover:bg-spiritual-earth hover:text-spiritual-ivory transition-all duration-300 rounded-sm"
          >
            <span>View All Meditation Practices & Beginner's Guide</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
