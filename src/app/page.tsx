"use client";

import React, { useState } from "react";
import { Hero } from "@/components/home/Hero";
import { QuickInfo } from "@/components/home/QuickInfo";
import { Introduction } from "@/components/home/Introduction";
import { AboutSection } from "@/components/home/AboutSection";
import { GirivalamMap } from "@/components/home/GirivalamMap";
import { PyramidSection } from "@/components/home/PyramidSection";
import { DailySadhanaTimeline } from "@/components/home/DailySadhanaTimeline";
import { MeditationSection } from "@/components/home/MeditationSection";
import { ProgramsSection } from "@/components/home/ProgramsSection";
import { AnnadanamSection } from "@/components/home/AnnadanamSection";
import { VisitSection } from "@/components/home/VisitSection";
import { GalleryPreview } from "@/components/home/GalleryPreview";
import { FinalCTA } from "@/components/home/FinalCTA";
import { WelcomeExperience } from "@/components/home/WelcomeExperience";

export default function HomePage() {
  const [showWelcome, setShowWelcome] = useState(false);

  return (
    <>
      {/* 01. LUXURY CINEMATIC HERO */}
      <Hero onOpenWelcome={() => setShowWelcome(true)} />

      {/* 02. ARCHITECTURAL SANCTUARY OVERVIEW STRIP */}
      <QuickInfo />

      {/* 03. EDITORIAL INTRODUCTION */}
      <Introduction />

      {/* 04. SACRED 14 KM GIRIVALAM INTERACTIVE ROUTE MAP */}
      <GirivalamMap />

      {/* 05. HERITAGE & VASUDHAIKA FOUNDATION */}
      <AboutSection />

      {/* 06. THE MEDITATION PYRAMID (OBSIDIAN SANCTUARY) */}
      <PyramidSection />

      {/* 07. DAILY SANCTUARY SADHANA TIMELINE */}
      <DailySadhanaTimeline />

      {/* 08. MEDITATION PRACTICES (ANAPANASATI & MOUNAM) */}
      <MeditationSection />

      {/* 09. RETREATS & INTENSIVES */}
      <ProgramsSection />

      {/* 10. GURUPRASADAM & LIVING HEARTH OF SEVA */}
      <AnnadanamSection />

      {/* 11. VISITING & DIRECTIONS */}
      <VisitSection />

      {/* 12. GALLERY PREVIEW */}
      <GalleryPreview />

      {/* 13. FINAL SUNSET CALL TO ACTION */}
      <FinalCTA />

      {/* OPTIONAL 4-PILLAR WELCOME JOURNEY MODAL */}
      <WelcomeExperience
        isOpen={showWelcome}
        onClose={() => setShowWelcome(false)}
      />
    </>
  );
}
