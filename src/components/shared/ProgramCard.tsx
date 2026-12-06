import React from "react";
import Image from "next/image";
import { Button } from "./Button";
import { ProgramItem } from "@/data/programs";

interface ProgramCardProps {
  program: ProgramItem;
  onOpenDetails?: (program: ProgramItem) => void;
}

export function ProgramCard({ program, onOpenDetails }: ProgramCardProps) {
  return (
    <div className="group bg-spiritual-ivory border border-spiritual-gold/25 rounded-sm overflow-hidden shadow-sm hover:shadow-sacred-lg transition-all duration-500 flex flex-col justify-between">
      <div>
        {/* Card Image */}
        <div className="relative h-60 w-full overflow-hidden bg-spiritual-earth/20">
          <Image
            src={program.image}
            alt={program.title}
            fill
            className="object-cover img-zoom transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/80 via-transparent to-transparent opacity-80" />
          <div className="absolute top-4 left-4">
            <span className="text-[11px] font-semibold tracking-wider uppercase px-3 py-1 rounded-full bg-spiritual-charcoal/80 backdrop-blur-md text-spiritual-goldLight border border-spiritual-gold/40">
              {program.scheduleBadge}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 md:p-8">
          <p className="text-xs uppercase tracking-widest text-spiritual-goldDark font-medium mb-1">
            {program.subtitle}
          </p>
          <h3 className="text-2xl font-serif text-spiritual-earth mb-3 group-hover:text-spiritual-forest transition-colors">
            {program.title}
          </h3>
          <p className="text-spiritual-earth/80 text-sm leading-relaxed mb-6 font-light">
            {program.description}
          </p>

          {/* Highlights */}
          <ul className="space-y-2 mb-6">
            {program.highlights.slice(0, 3).map((item, idx) => (
              <li key={idx} className="flex items-start text-xs text-spiritual-earth/75 font-light">
                <span className="w-1.5 h-1.5 rounded-full bg-spiritual-gold mt-1.5 mr-2.5 flex-shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-6 md:p-8 pt-0 border-t border-spiritual-sand/30 flex items-center justify-between mt-auto">
        <button
          onClick={() => onOpenDetails && onOpenDetails(program)}
          className="text-xs font-semibold tracking-widest uppercase text-spiritual-earth hover:text-spiritual-saffron transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Learn More</span>
          <span className="transition-transform group-hover:translate-x-1">→</span>
        </button>

        <span className="text-[10px] uppercase tracking-wider text-spiritual-earth/50">
          Demo Info
        </span>
      </div>
    </div>
  );
}
