"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, UtensilsCrossed, HeartHandshake, Sparkles } from "lucide-react";

export function AnnadanamSection() {
  const pillars = [
    {
      title: "Guruprasadam Dining",
      subtitle: "Universal Satvik Meals",
      desc: "Nourishing, pure vegetarian food prepared with mindfulness and served freely to every pilgrim, meditator, and visitor.",
      icon: <UtensilsCrossed className="w-5 h-5 text-[#C5A15A]" />,
    },
    {
      title: "Selfless Seva",
      subtitle: "Hands in Service",
      desc: "Volunteers contributing their energy in the kitchen, dining hall, and garden, grounding spiritual insights into humble daily action.",
      icon: <HeartHandshake className="w-5 h-5 text-[#C5A15A]" />,
    },
    {
      title: "Ahimsa & Compassion",
      subtitle: "Reverence for Life",
      desc: "Honouring all living beings through compassionate plant-based living, reflecting the universal principles of Vasudhaika Foundation.",
      icon: <Sparkles className="w-5 h-5 text-[#C5A15A]" />,
    },
  ];

  return (
    <section className="py-28 md:py-40 bg-[#F4EFEA] border-y border-[#C5A15A]/25 px-6 sm:px-12 lg:px-16">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <span className="text-xs font-sans tracking-[0.35em] uppercase text-[#947228] font-bold block mb-4">
            Universal Service
          </span>
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-light text-spiritual-earth leading-[1.12] mb-6">
            The Joy of Selfless Service <br />
            <span className="italic font-normal text-[#B86624]">Guruprasadam — Food Served with Love</span>
          </h2>
          <p className="text-sm sm:text-base text-spiritual-earth/80 font-light leading-relaxed">
            At Gurusthan, vegetarian food service is an expression of care, compassion, and selfless service. Visitors and seekers are welcomed to receive simple vegetarian annaprasadam.
          </p>
          <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#C5A15A]/60 to-transparent mx-auto mt-8" />
        </div>

        {/* 2-Column Split Feature */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center mb-20">
          <div className="lg:col-span-6 relative">
            <div className="relative h-[440px] sm:h-[540px] w-full rounded-sm overflow-hidden border border-[#C5A15A]/35 shadow-sacred">
              <Image
                src="/images/arunachala/guruprasadam-annadanam.jpg"
                alt="Loving Vegetarian Food Service at Gurusthan"
                fill
                className="object-cover editorial-zoom"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140E0B]/85 via-transparent to-transparent opacity-80" />
            </div>

            <div className="absolute bottom-8 left-8 right-8 bg-[#140E0B]/95 backdrop-blur-md p-6 rounded-sm border border-[#C5A15A]/35 text-spiritual-ivory">
              <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-[#C5A15A] block mb-1 font-semibold">
                Open Offering
              </span>
              <p className="text-xs sm:text-sm text-spiritual-sand font-light leading-relaxed">
                Guruprasadam refers strictly to the nourishing vegetarian food served to visitors and devotees. It is offered free of cost with love and reverence.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-8">
            <h3 className="text-2xl sm:text-4xl lg:text-5xl font-serif text-spiritual-earth font-light leading-snug">
              Food as a Divine Expression of <br />
              <span className="italic font-normal text-[#B86624]">Fellowship & Ahimsa</span>
            </h3>

            <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
              In the sacred presence of Mount Arunachala, the sharing of food transcends physical sustenance. Every meal at Gurusthan is prepared with mindfulness, cleanliness, and universal goodwill.
            </p>

            <p className="text-sm text-spiritual-earth/75 font-light leading-relaxed">
              Whether you are sitting for silent meditation in the pyramid or walking the sacred Girivalam path, you are invited to partake in simple satvik meals served by dedicated volunteers.
            </p>

            <div className="pt-2">
              <Link
                href="/seva"
                className="inline-flex items-center gap-3 px-8 py-4 text-xs font-sans tracking-[0.22em] uppercase bg-spiritual-earth text-spiritual-ivory font-bold rounded-sm hover:bg-spiritual-forest transition-all duration-300 shadow-sacred"
              >
                <span>Be Part of Seva & Volunteering</span>
                <ArrowRight className="w-4 h-4 text-[#C5A15A]" />
              </Link>
            </div>
          </div>
        </div>

        {/* 3 Value Panels */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {pillars.map((item, idx) => (
            <div
              key={idx}
              className="bg-white p-8 rounded-sm border border-[#C5A15A]/25 shadow-sm space-y-3 hover:border-[#C5A15A] transition-all duration-300"
            >
              <div className="w-10 h-10 rounded-full bg-[#C5A15A]/15 text-[#947228] flex items-center justify-center mb-4">
                {item.icon}
              </div>
              <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-[#947228] font-bold block">
                {item.subtitle}
              </span>
              <h4 className="text-2xl font-serif text-spiritual-earth font-normal">
                {item.title}
              </h4>
              <p className="text-xs sm:text-sm text-spiritual-earth/75 font-light leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
