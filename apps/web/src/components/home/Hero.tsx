"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Volume2, VolumeX, Sparkles, Compass, ArrowRight } from "lucide-react";

interface HeroProps {
  onOpenWelcome?: () => void;
}

export function Hero({ onOpenWelcome }: HeroProps = {}) {
  // 3 Relevant, Handpicked Visual Perspectives
  const heroSlides = [
    {
      id: "divine-step",
      name: "The Divine Step",
      sub: "Sacred Footprint at Arunachala",
      image: "/images/hero/divine-shiva-foot.jpg",
      tagline: "The Divine Presence on Holy Granite Ground",
    },
    {
      id: "temple-dawn",
      name: "Sacred Temple Dawn",
      sub: "Tiruvannamalai Gopuram at Sunrise",
      image: "/images/arunachala/sacred-temple-dawn.jpg",
      tagline: "Timeless Architecture of Arunachala Shiva",
    },
    {
      id: "pyramid-sanctuary",
      name: "The Pyramid Chamber",
      sub: "Consecrated Meditation Hall",
      image: "/images/arunachala/pyramid-sacred-hall.jpg",
      tagline: "Sacred Geometry Dedicated to Deep Silence",
    },
  ];

  const [activeSlide, setActiveSlide] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCtx, setAudioCtx] = useState<AudioContext | null>(null);

  // Web Audio Synthesizer for 432 Hz Sacred Om/Bell Drone
  const toggleSound = () => {
    if (!audioCtx) {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      setAudioCtx(ctx);
      playAmbientDrone(ctx);
      setIsAudioPlaying(true);
    } else {
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
        setIsAudioPlaying(true);
      } else if (audioCtx.state === "running") {
        audioCtx.suspend();
        setIsAudioPlaying(false);
      }
    }
  };

  const playAmbientDrone = (ctx: AudioContext) => {
    // 432 Hz Sacred Bell Harmonic Drone
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(432, ctx.currentTime);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(108, ctx.currentTime); // Deep octave

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 3);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
  };

  const current = heroSlides[activeSlide];

  return (
    <section className="relative h-screen min-h-[760px] flex flex-col justify-between overflow-hidden bg-[#0A0705] text-spiritual-ivory px-6 sm:px-12 pt-32 pb-10">
      {/* Background Slides with Dissolve & Cinematic Grading */}
      <div className="absolute inset-0 z-0">
        <Image
          key={current.image}
          src={current.image}
          alt={current.name}
          fill
          priority
          className="object-cover object-center scale-100 opacity-65 transition-all duration-1000 ease-out"
        />

        {/* Multi-layered Film Grain & Ambient Sunrise Vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0705] via-[#0A0705]/30 to-[#0A0705]/80" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0705]/80 via-transparent to-[#0A0705]/80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(10,7,5,0.7)_100%)]" />
      </div>

      {/* Top Editorial Kicker & Ambient Sound Bar */}
      <div className="relative z-10 max-w-7xl mx-auto w-full flex items-center justify-between text-xs font-sans tracking-[0.28em] uppercase text-spiritual-sand/80 pt-4 border-b border-[#C5A15A]/25 pb-4">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-[#C5A15A] shadow-gold-glow animate-pulse" />
          <span className="font-medium text-spiritual-ivory">GURUSTHAN • TIRUVANNAMALAI</span>
          <span className="hidden sm:inline text-spiritual-gold/60">• OPP. RAMANA MAHARSHI ASHRAM</span>
        </div>

        {/* Ambient Vedic Audio Trigger */}
        <button
          onClick={toggleSound}
          className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-spiritual-charcoal/80 border border-[#C5A15A]/40 text-spiritual-gold hover:text-spiritual-ivory hover:border-[#C5A15A] transition-all cursor-pointer backdrop-blur-md"
        >
          {isAudioPlaying ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#C5A15A] animate-pulse" />
              <span className="text-[10px] tracking-widest">432 Hz Drone: Active</span>
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 opacity-70" />
              <span className="text-[10px] tracking-widest text-spiritual-sand">Play Sacred Sound</span>
            </>
          )}
        </button>
      </div>

      {/* Hero Headline & Editorial Masterpiece */}
      <div className="relative z-10 max-w-5xl mx-auto text-center my-auto px-4 py-8">
        {/* Subtle Archival Watermark */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 text-center pointer-events-none select-none opacity-5 font-serif text-8xl sm:text-9xl tracking-[0.3em] uppercase text-spiritual-gold whitespace-nowrap">
          ARUNACHALA
        </div>

        <p className="text-xs sm:text-sm font-sans tracking-[0.35em] uppercase text-[#C5A15A] font-semibold mb-6">
          A Sacred Refuge Established by Vasudhaika Foundation • Jan 2025
        </p>

        <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-serif font-light tracking-tight leading-[1.08] mb-8 text-spiritual-ivory drop-shadow-md">
          Stillness at the Foot of <br />
          <span className="italic font-normal text-[#E5CCA0]">Arunachala</span>
        </h1>

        <p className="text-base sm:text-lg md:text-xl text-spiritual-sand font-light leading-relaxed max-w-2xl mx-auto mb-10 tracking-wide">
          An intentional sanctuary dedicated to Anapanasati breath meditation, noble Mounam, and loving Guruprasadam annadanam directly on the sacred Girivalam path.
        </p>

        {/* Luxury Brushed Gold & Glass Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-6">
          <Link
            href="/meditation"
            className="w-full sm:w-auto px-9 py-4 text-xs font-sans tracking-[0.24em] uppercase bg-[#C5A15A] text-[#120E0B] font-bold rounded-sm shadow-gold-glow hover:bg-[#E5CCA0] hover:scale-105 transition-all duration-300"
          >
            Explore Meditation
          </Link>
          <Link
            href="/visit"
            className="w-full sm:w-auto px-9 py-4 text-xs font-sans tracking-[0.24em] uppercase border border-spiritual-ivory/60 text-spiritual-ivory hover:bg-spiritual-ivory hover:text-[#120E0B] rounded-sm transition-all duration-300 inline-flex items-center justify-center gap-2 backdrop-blur-sm"
          >
            <MapPin className="w-4 h-4 text-[#C5A15A]" />
            Plan Your Visit
          </Link>
        </div>
      </div>

      {/* Interactive Visual Perspective Switcher (Bespoke Luxury Dock) */}
      <div className="relative z-10 max-w-7xl mx-auto w-full pt-6 border-t border-[#C5A15A]/25">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-spiritual-sand/60">
            Selected Sanctuary Perspective:
          </span>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {heroSlides.map((slide, idx) => {
              const isActive = activeSlide === idx;
              return (
                <button
                  key={slide.id}
                  onClick={() => setActiveSlide(idx)}
                  className={`px-4 py-2 rounded-sm text-xs font-sans tracking-[0.18em] uppercase transition-all duration-300 cursor-pointer flex items-center gap-2 border ${
                    isActive
                      ? "bg-[#C5A15A] text-[#120E0B] font-bold border-[#C5A15A] shadow-gold-glow scale-105"
                      : "bg-[#17120E]/80 text-spiritual-sand/80 border-[#C5A15A]/30 hover:border-[#C5A15A] hover:text-spiritual-ivory"
                  }`}
                >
                  <span className="text-[10px] opacity-70">0{idx + 1}</span>
                  <span>{slide.name}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/gallery"
            className="hidden lg:inline-flex items-center gap-2 text-xs font-sans tracking-[0.2em] uppercase text-spiritual-gold hover:text-spiritual-ivory transition-colors"
          >
            <span>Full Gallery</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
