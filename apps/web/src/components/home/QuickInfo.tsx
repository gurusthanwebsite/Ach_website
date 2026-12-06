"use client";

import React from "react";
import { DoorOpen, MapPin, Wind, UtensilsCrossed } from "lucide-react";

export function QuickInfo() {
  const items = [
    {
      num: "01",
      label: "UNIVERSAL ADMISSION",
      heading: "Free & Open to All",
      desc: "All meditation sittings, pyramid sessions, and orientations are offered freely to every visiting seeker without fees, dogmas, or sectarian divides.",
      icon: <DoorOpen className="w-5 h-5 text-[#C5A15A]" />,
    },
    {
      num: "02",
      label: "SACRED LOCATION",
      heading: "Opp. Ramana Ashram",
      desc: "Nestled directly on the 14 km Girivalam circumambulation path, opposite Sri Ramanasramam and near Swarnabhoomi / Vanadurga Temple.",
      icon: <MapPin className="w-5 h-5 text-[#C5A15A]" />,
    },
    {
      num: "03",
      label: "MEDITATION SCIENCE",
      heading: "Anapanasati & Mounam",
      desc: "Pure mindfulness of the natural breath and the observation of noble silence, dissolving restless thoughts into enduring peace.",
      icon: <Wind className="w-5 h-5 text-[#C5A15A]" />,
    },
    {
      num: "04",
      label: "SELFLESS SERVICE",
      heading: "Free Satvik Annadanam",
      desc: "Wholesome, loving Guruprasadam vegetarian food prepared with mindfulness and served daily to meditators, seekers, and pilgrims.",
      icon: <UtensilsCrossed className="w-5 h-5 text-[#C5A15A]" />,
    },
  ];

  return (
    <section className="bg-[#140E0B] text-spiritual-ivory border-y border-[#C5A15A]/25 py-24 px-6 sm:px-12 lg:px-16">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-0 lg:divide-x lg:divide-[#C5A15A]/20">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="lg:px-10 first:lg:pl-0 last:lg:pr-0 space-y-4 group"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl text-[#C5A15A] font-light tracking-wider">
                  {item.num}
                </span>
                <div className="w-10 h-10 rounded-full bg-white/5 border border-[#C5A15A]/30 flex items-center justify-center group-hover:border-[#C5A15A] group-hover:bg-[#C5A15A]/10 transition-colors">
                  {item.icon}
                </div>
              </div>
              <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-[#C5A15A] font-semibold block">
                {item.label}
              </span>
              <h3 className="text-2xl font-serif text-spiritual-ivory font-normal group-hover:text-[#E5CCA0] transition-colors leading-snug">
                {item.heading}
              </h3>
              <p className="text-xs sm:text-sm text-spiritual-sand/75 font-light leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
