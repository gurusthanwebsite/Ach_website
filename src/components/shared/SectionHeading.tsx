import React from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  badge?: string;
  title: string;
  subtitle?: string;
  description?: string;
  align?: "left" | "center" | "right";
  theme?: "light" | "dark";
  className?: string;
}

export function SectionHeading({
  badge,
  title,
  subtitle,
  description,
  align = "center",
  theme = "light",
  className,
}: SectionHeadingProps) {
  const isCenter = align === "center";
  const isDark = theme === "dark";

  return (
    <div
      className={cn(
        "mb-12 md:mb-16",
        isCenter ? "text-center mx-auto max-w-3xl" : "max-w-2xl",
        align === "right" && "text-right ml-auto",
        className
      )}
    >
      {badge && (
        <div
          className={cn(
            "inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-semibold tracking-widest uppercase mb-4",
            isDark
              ? "bg-spiritual-gold/15 text-spiritual-gold border border-spiritual-gold/30"
              : "bg-spiritual-gold/15 text-spiritual-goldDark border border-spiritual-gold/30"
          )}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-spiritual-gold animate-pulse" />
          {badge}
        </div>
      )}

      {subtitle && (
        <p
          className={cn(
            "text-xs md:text-sm tracking-[0.25em] uppercase font-medium mb-2",
            isDark ? "text-spiritual-goldLight" : "text-spiritual-goldDark"
          )}
        >
          {subtitle}
        </p>
      )}

      <h2
        className={cn(
          "text-3xl sm:text-4xl lg:text-5xl font-serif font-normal leading-tight tracking-tight mb-5",
          isDark ? "text-spiritual-ivory" : "text-spiritual-earth"
        )}
      >
        {title}
      </h2>

      {description && (
        <p
          className={cn(
            "text-base md:text-lg leading-relaxed font-light",
            isDark ? "text-spiritual-sand" : "text-spiritual-earth/80"
          )}
        >
          {description}
        </p>
      )}

      <div
        className={cn(
          "h-0.5 w-16 bg-spiritual-gold/60 mt-6",
          isCenter && "mx-auto",
          align === "right" && "ml-auto"
        )}
      />
    </div>
  );
}
