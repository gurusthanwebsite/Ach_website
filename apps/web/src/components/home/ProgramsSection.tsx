"use client";

import React, { useState } from "react";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { ProgramCard } from "@/components/shared/ProgramCard";
import { Button } from "@/components/shared/Button";
import { DemoModal } from "@/components/shared/DemoModal";
import { programsData, ProgramItem } from "@/data/programs";

export function ProgramsSection() {
  const [selectedProgram, setSelectedProgram] = useState<ProgramItem | null>(null);

  return (
    <section className="py-24 md:py-32 bg-spiritual-mist border-y border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <SectionHeading
          badge="Sadhana & Retreats"
          title="Time for Silence. Space for Transformation."
          subtitle="Spiritual Gatherings at Gurusthan"
          description="Immerse yourself in structured periods of noble silence, full moon sittings, and daily pyramid meditation sittings at the foot of Arunachala."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-14">
          {programsData.slice(0, 3).map((program) => (
            <ProgramCard
              key={program.id}
              program={program}
              onOpenDetails={(p) => setSelectedProgram(p)}
            />
          ))}
        </div>

        <div className="text-center">
          <Button href="/programs" variant="outline" size="lg">
            View All Programs & Retreats
          </Button>
        </div>
      </div>

      {/* Interactive Detail Modal for Reference */}
      <DemoModal
        isOpen={!!selectedProgram}
        onClose={() => setSelectedProgram(null)}
        title={selectedProgram?.title || "Program Details"}
        subtitle={selectedProgram?.subtitle}
      >
        {selectedProgram && (
          <div className="space-y-4">
            <p className="text-sm font-light text-spiritual-earth/80">
              {selectedProgram.description}
            </p>

            <div className="p-3 bg-spiritual-sand/30 rounded border border-spiritual-gold/25">
              <span className="text-xs font-semibold uppercase tracking-wider text-spiritual-goldDark block mb-1">
                Schedule Status
              </span>
              <p className="text-xs text-spiritual-earth">
                {selectedProgram.scheduleBadge}
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-spiritual-goldDark block mb-2">
                Program Highlights
              </span>
              <ul className="space-y-1.5 text-xs text-spiritual-earth/80">
                {selectedProgram.highlights.map((h, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-spiritual-gold flex-shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </DemoModal>
    </section>
  );
}
