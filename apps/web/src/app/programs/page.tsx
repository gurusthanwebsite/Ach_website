"use client";

import React, { useState } from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { ProgramCard } from "@/components/shared/ProgramCard";
import { Button } from "@/components/shared/Button";
import { DemoModal } from "@/components/shared/DemoModal";
import { programsData, ProgramItem } from "@/data/programs";
import { Calendar, Users, Clock, AlertCircle } from "lucide-react";

export default function ProgramsPage() {
  const [selectedProgram, setSelectedProgram] = useState<ProgramItem | null>(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterSuccess(true);
    setTimeout(() => {
      setRegisterSuccess(false);
      setIsRegisterModalOpen(false);
    }, 2500);
  };

  return (
    <>
      <PageHero
        badge="Sadhana Intensives"
        title="Spiritual Programs & Retreats"
        subtitle="Time for Silence • Space for Transformation"
        description="Explore regular pyramid meditation sittings, intensive Mouna Dhyana Deekshas, and special full moon gatherings at Gurusthan Arunachalam."
        image="https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=2000&q=85"
      />

      {/* DEMO NOTICE BANNER */}
      <div className="bg-spiritual-sand/40 border-b border-spiritual-gold/30 py-3.5 px-4 text-center">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 text-xs text-spiritual-earth">
          <AlertCircle className="w-4 h-4 text-spiritual-saffron flex-shrink-0" />
          <span>
            <strong>Reference Prototype:</strong> All event dates, retreat schedules, and registrations shown below are realistic placeholders for design demonstration.
          </span>
        </div>
      </div>

      {/* SECTION: ALL PROGRAMS */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Offerings"
            title="Scheduled Retreats & Daily Gatherings"
            subtitle="Curated Spiritual Opportunities"
            description="Whether joining a 30-minute daily meditation in the pyramid or embarking on an intensive multi-day silence retreat, all seekers are warmly welcomed."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {programsData.map((program) => (
              <ProgramCard
                key={program.id}
                program={program}
                onOpenDetails={(p) => setSelectedProgram(p)}
              />
            ))}
          </div>

          {/* Registration Notice Box */}
          <div className="max-w-3xl mx-auto bg-spiritual-mist p-8 rounded-sm border border-spiritual-gold/35 text-center space-y-4">
            <h3 className="text-2xl font-serif text-spiritual-earth">
              Interested in an Upcoming Retreat?
            </h3>
            <p className="text-xs sm:text-sm text-spiritual-earth/80 font-light leading-relaxed">
              Prior registration is required for long-duration deekshas (such as the 11-Day Mouna Dhyana) to organize vegetarian Guruprasadam arrangements and seating accommodations.
            </p>
            <div className="pt-2">
              <Button
                variant="gold"
                size="md"
                onClick={() => setIsRegisterModalOpen(true)}
              >
                Register Interest for Upcoming Retreats (Demo)
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* PROGRAM DETAIL MODAL */}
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
                What to Expect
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

      {/* REGISTRATION DEMO MODAL */}
      <DemoModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        title="Retreat Interest Registration"
        subtitle="Frontend Reference Demo"
      >
        {registerSuccess ? (
          <div className="p-6 bg-spiritual-forest/10 border border-spiritual-forest/30 rounded text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-spiritual-forest text-spiritual-ivory flex items-center justify-center mx-auto mb-2">
              ✓
            </div>
            <h4 className="text-lg font-serif text-spiritual-forest">Thank You!</h4>
            <p className="text-xs text-spiritual-earth/80">
              This is a reference demo. In the live website, your enquiry will be sent directly to our retreat coordination desk.
            </p>
          </div>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Sharma"
                className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="seeker@gmail.com"
                  className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                Preferred Program
              </label>
              <select className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold">
                <option>11-Day Mouna Dhyana Deeksha</option>
                <option>Pournami (Full Moon) All-Night Meditation</option>
                <option>Maha Mouna Dhyana Kumbh</option>
                <option>General Weekend Retreat</option>
              </select>
            </div>
            <div className="pt-2">
              <Button type="submit" variant="primary" size="md" className="w-full">
                Submit Demo Enquiry
              </Button>
            </div>
          </form>
        )}
      </DemoModal>
    </>
  );
}
