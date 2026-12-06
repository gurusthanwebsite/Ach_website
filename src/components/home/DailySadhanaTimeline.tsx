"use client";

import React, { useState } from "react";
import { Clock, Sun, Moon, UtensilsCrossed, Wind } from "lucide-react";

export function DailySadhanaTimeline() {
  const [activeSlot, setActiveSlot] = useState(0);

  const schedule = [
    {
      time: "05:30 AM",
      phase: "Brahma Muhurtam",
      title: "Sanctuary Gates Open",
      desc: "Early morning silence begins. Seekers enter the quiet courtyards as golden dawn light crests Mount Arunachala.",
      icon: <Sun className="w-5 h-5 text-[#C5A15A]" />,
      tag: "Silence & Preparation",
    },
    {
      time: "06:00 AM – 07:30 AM",
      phase: "Morning Sadhana",
      title: "Anapanasati in the Pyramid",
      desc: "Silent group sitting in the consecrated meditation pyramid. Gentle awareness of the natural incoming and outgoing breath.",
      icon: <Wind className="w-5 h-5 text-[#C5A15A]" />,
      tag: "Pyramid Dhyanam",
    },
    {
      time: "12:00 PM – 01:30 PM",
      phase: "Midday Seva",
      title: "Guruprasadam Annadanam",
      desc: "Nourishing, pure satvik vegetarian meals served with love and reverence to all visitors, meditators, and pilgrims.",
      icon: <UtensilsCrossed className="w-5 h-5 text-[#C5A15A]" />,
      tag: "Free Vegetarian Dining",
    },
    {
      time: "06:00 PM – 07:30 PM",
      phase: "Twilight Stillness",
      title: "Evening Mouna Dhyanam",
      desc: "As the sun sets behind the sacred hill, seekers gather for sunset contemplation and noble silence in the pyramid chamber.",
      icon: <Moon className="w-5 h-5 text-[#C5A15A]" />,
      tag: "Evening Mounam",
    },
    {
      time: "07:30 PM – 08:30 PM",
      phase: "Night Fellowship",
      title: "Night Guruprasadam",
      desc: "Light vegetarian dinner service, warm spiritual fellowship, and quiet contemplation under the star-lit Arunachala sky.",
      icon: <UtensilsCrossed className="w-5 h-5 text-[#C5A15A]" />,
      tag: "Evening Annadanam",
    },
  ];

  return (
    <section className="py-24 md:py-36 bg-[#120D09] text-spiritual-ivory px-6 sm:px-12 lg:px-16 border-t border-[#C5A15A]/25 relative overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <span className="text-xs font-sans tracking-[0.35em] uppercase text-[#C5A15A] font-bold block mb-4">
            Daily Sanctuary Rhythm
          </span>
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-light text-spiritual-ivory leading-[1.12] mb-6">
            The Rhythm of <br />
            <span className="italic font-normal text-[#E5CCA0]">Silence & Service</span>
          </h2>
          <p className="text-sm sm:text-base text-spiritual-sand/80 font-light leading-relaxed">
            Gurusthan follows a timeless daily cadence designed to harmonize natural bio-rhythms with meditation, noble silence, and wholesome vegetarian dining.
          </p>
          <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#C5A15A] to-transparent mx-auto mt-8" />
        </div>

        {/* Horizontal Luxury Timeline Rail */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 lg:gap-6 mb-12">
          {schedule.map((item, idx) => {
            const isSelected = activeSlot === idx;
            return (
              <div
                key={idx}
                onClick={() => setActiveSlot(idx)}
                className={`p-6 rounded-sm border cursor-pointer transition-all duration-300 flex flex-col justify-between ${
                  isSelected
                    ? "bg-[#1C140E] border-[#C5A15A] shadow-gold-glow -translate-y-1.5"
                    : "bg-[#140E0A]/80 border-[#C5A15A]/20 hover:border-[#C5A15A]/50 hover:bg-[#18110C]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[10px] font-sans tracking-[0.2em] uppercase text-[#C5A15A]">
                      {item.phase}
                    </span>
                    {item.icon}
                  </div>
                  <div className="text-lg font-serif font-bold text-spiritual-ivory mb-2">
                    {item.time}
                  </div>
                  <h4 className="text-base font-serif text-[#E5CCA0] font-normal leading-snug mb-2">
                    {item.title}
                  </h4>
                </div>

                <div className="pt-4 border-t border-[#C5A15A]/15 mt-4">
                  <span className="text-[9px] uppercase tracking-widest text-spiritual-sand/70 block">
                    {item.tag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed Spotlight of Selected Time Window */}
        <div className="bg-[#17100B] border border-[#C5A15A]/35 p-8 sm:p-10 rounded-sm shadow-sacred-lg max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-[#C5A15A] block">
              Active Focus: {schedule[activeSlot].time} • {schedule[activeSlot].phase}
            </span>
            <h3 className="text-2xl font-serif text-spiritual-ivory">
              {schedule[activeSlot].title}
            </h3>
            <p className="text-xs sm:text-sm text-spiritual-sand/85 font-light leading-relaxed max-w-xl">
              {schedule[activeSlot].desc}
            </p>
          </div>

          <a
            href="/visit"
            className="px-6 py-3.5 text-xs font-sans tracking-[0.2em] uppercase bg-[#C5A15A] text-[#120E0B] font-bold rounded-sm hover:bg-[#E5CCA0] transition-colors whitespace-nowrap"
          >
            Visitor Guidelines
          </a>
        </div>
      </div>
    </section>
  );
}
