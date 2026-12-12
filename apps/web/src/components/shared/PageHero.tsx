import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  badge?: string;
  title: string;
  subtitle?: string;
  description?: string;
  image: string;
  imageAlt?: string;
  className?: string;
}

export function PageHero({
  badge,
  title,
  subtitle,
  description,
  image,
  imageAlt = "Gurusthan Arunachalam Sacred Atmosphere",
  className,
}: PageHeroProps) {
  return (
    <div
      className={cn(
        "relative min-h-[50vh] md:min-h-[60vh] flex items-center justify-center pt-32 pb-20 px-6 overflow-hidden bg-spiritual-charcoal",
        className
      )}
    >
      {/* Background Image with Cinematic Overlays */}
      <div className="absolute inset-0 z-0">
        <Image
          src={image}
          alt={imageAlt}
          fill
          priority
          className="object-cover object-center opacity-45 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal via-spiritual-charcoal/70 to-spiritual-charcoal/40" />
        <div className="absolute inset-0 bg-radial-gradient from-transparent via-spiritual-charcoal/50 to-spiritual-charcoal" />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-4xl mx-auto text-center animate-sanctuary-in">
        {badge && (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase mb-6 bg-spiritual-gold/20 text-spiritual-goldLight border border-spiritual-gold/30">
            <span className="w-1.5 h-1.5 rounded-full bg-spiritual-gold animate-pulse" />
            {badge}
          </div>
        )}

        {subtitle && (
          <p className="text-xs sm:text-sm tracking-[0.3em] uppercase text-spiritual-goldLight font-medium mb-4">
            {subtitle}
          </p>
        )}

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif text-spiritual-ivory font-normal tracking-tight leading-tight mb-6">
          {title}
        </h1>

        {description && (
          <p className="text-base sm:text-lg md:text-xl text-spiritual-sand max-w-2xl mx-auto font-light leading-relaxed">
            {description}
          </p>
        )}

        <div className="h-0.5 w-20 bg-spiritual-gold/60 mx-auto mt-8" />
      </div>
    </div>
  );
}
