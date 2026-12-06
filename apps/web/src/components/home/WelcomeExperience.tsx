"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { X, ChevronRight, Sparkles, Check } from "lucide-react";
import { Button } from "@/components/shared/Button";

interface WelcomeExperienceProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WelcomeExperience({ isOpen, onClose }: WelcomeExperienceProps) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: "Meditation",
      subtitle: "The Return to Breath",
      desc: "Awareness of the natural breath. Awakening inner stillness through effortless presence.",
      image: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1600&q=80",
    },
    {
      title: "Mounam",
      subtitle: "The Sacred Power of Silence",
      desc: "Dissolving outer noise. Entering deep sacred contemplation in the presence of Arunachala.",
      image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=1600&q=80",
    },
    {
      title: "Guruprasadam",
      subtitle: "Food Served with Love",
      desc: "Universal vegetarian nourishment shared freely with every pilgrim, meditator, and seeker.",
      image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1600&q=80",
    },
    {
      title: "Gurusthan Arunachalam",
      subtitle: "Welcome to the Sanctuary",
      desc: "A sacred space for meditation, silence, wisdom and selfless service at Tiruvannamalai.",
      image: "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1600&q=85",
      isFinal: true,
    },
  ];

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const current = steps[step];

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-spiritual-charcoal/95 backdrop-blur-md">
      {/* Top Header Actions */}
      <div className="absolute top-6 left-6 right-6 flex items-center justify-between z-20">
        <div className="flex items-center gap-2 text-spiritual-goldLight text-xs tracking-widest uppercase font-serif">
          <Sparkles className="w-4 h-4 text-spiritual-gold" />
          <span>The Four Pillars of Stillness</span>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-1.5 rounded-sm bg-white/10 hover:bg-white/20 text-spiritual-ivory text-xs tracking-widest uppercase transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Skip to Website</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Slideshow Frame */}
      <div className="relative w-full h-full flex flex-col justify-end p-6 sm:p-12 md:p-16">
        {/* Background Photo */}
        <div className="absolute inset-0 z-0">
          <Image
            src={current.image}
            alt={current.title}
            fill
            className="object-cover object-center transition-all duration-1000"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal via-spiritual-charcoal/60 to-spiritual-charcoal/30" />
        </div>

        {/* Content Card */}
        <div className="relative z-10 max-w-2xl bg-spiritual-charcoal/85 backdrop-blur-md p-8 md:p-10 rounded-sm border border-spiritual-gold/40 shadow-sacred-lg">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-xs uppercase tracking-[0.25em] text-spiritual-gold font-semibold">
              Step {step + 1} of {steps.length} • {current.subtitle}
            </span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-serif text-spiritual-ivory mb-4 font-normal">
            {current.title}
          </h2>

          <p className="text-sm sm:text-base text-spiritual-sand font-light leading-relaxed mb-8">
            {current.desc}
          </p>

          <div className="flex items-center justify-between pt-4 border-t border-spiritual-sand/20">
            {/* Step Indicators */}
            <div className="flex items-center gap-2">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === step
                      ? "w-8 bg-spiritual-gold"
                      : i < step
                      ? "w-3 bg-spiritual-gold/60"
                      : "w-3 bg-white/20"
                  }`}
                />
              ))}
            </div>

            <Button
              onClick={handleNext}
              variant="gold"
              size="md"
              className="inline-flex items-center gap-2"
            >
              <span>{current.isFinal ? "Enter Gurusthan" : "Next Pillar"}</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
