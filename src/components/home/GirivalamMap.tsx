"use client";

import React, { useState } from "react";
import { MapPin, Compass, Info, Sparkles } from "lucide-react";

export function GirivalamMap() {
  const [selectedPoint, setSelectedPoint] = useState<string>("gurusthan");

  const landmarks = [
    {
      id: "gurusthan",
      name: "Gurusthan – Arunachalam",
      subtitle: "Sanctuary of Silence & Seva",
      desc: "Opposite Sri Ramana Maharshi Ashram, on Girivalam Road near Vanadurga Temple. Featuring the Meditation Pyramid and free Guruprasadam annadanam.",
      x: 320,
      y: 425,
      labelYOffset: -16,
      highlight: true,
    },
    {
      id: "ramanasramam",
      name: "Sri Ramanasramam",
      subtitle: "Abode of Bhagavan Ramana",
      desc: "World-renowned ashram where Bhagavan Sri Ramana Maharshi lived, taught in silence, and attained Mahasamadhi.",
      x: 245,
      y: 460,
      labelYOffset: 20,
      highlight: false,
    },
    {
      id: "peak",
      name: "Holy Mount Arunachala Peak",
      subtitle: "The Fire Lingam of Lord Shiva",
      desc: "The sacred hill worshipped as Lord Shiva Himself. The eternal source of silent spiritual transformation.",
      x: 400,
      y: 275,
      labelYOffset: -14,
      highlight: false,
      isPeak: true,
    },
    {
      id: "annamalaiyar",
      name: "Annamalaiyar Temple",
      subtitle: "Ancient 1000-Year Temple Gopurams",
      desc: "One of the Pancha Bhoota Sthalams representing Fire (Agni), situated on the eastern base of Arunachala.",
      x: 560,
      y: 350,
      labelYOffset: 20,
      highlight: false,
    },
    {
      id: "vanadurga",
      name: "Vanadurga Temple",
      subtitle: "Sacred Forest Guardian",
      desc: "Ancient temple dedicated to Vanadurga, adjacent to Swarnabhoomi and footsteps from Gurusthan.",
      x: 380,
      y: 465,
      labelYOffset: 20,
      highlight: false,
    },
  ];

  const current = landmarks.find((l) => l.id === selectedPoint) || landmarks[0];

  return (
    <section className="py-28 md:py-40 bg-[#0C0806] text-spiritual-ivory px-6 sm:px-12 lg:px-16 border-t border-[#C5A15A]/25 relative overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <span className="text-xs font-sans tracking-[0.35em] uppercase text-[#C5A15A] font-bold block mb-4">
            Sacred Geography & Pilgrimage
          </span>
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-light text-spiritual-ivory leading-[1.12] mb-6">
            The Sacred 14 KM <br />
            <span className="italic font-normal text-[#E5CCA0]">Girivalam Path</span>
          </h2>
          <p className="text-sm sm:text-base text-spiritual-sand/80 font-light leading-relaxed">
            Gurusthan is consecrated directly upon the sacred path of circumambulation, directly opposite Sri Ramanasramam, offering every walking pilgrim a peaceful haven for silent meditation and food.
          </p>
          <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-[#C5A15A] to-transparent mx-auto mt-8" />
        </div>

        {/* Map & Landmark Explorer Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Interactive SVG Sacred Map (7 cols) */}
          <div className="lg:col-span-7 bg-[#140E0A] rounded-sm border border-[#C5A15A]/30 p-6 sm:p-10 shadow-sacred-lg relative">
            <div className="flex items-center justify-between text-xs font-sans tracking-[0.2em] uppercase text-[#C5A15A] mb-4">
              <span className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#C5A15A]" />
                Interactive Route Blueprint
              </span>
              <span className="text-spiritual-sand/60">Click points to inspect</span>
            </div>

            {/* Custom SVG Map of Holy Arunachala and the 14km loop */}
            <div className="relative w-full aspect-[4/3] rounded overflow-hidden bg-[#0A0705] border border-[#C5A15A]/15">
              <svg
                viewBox="0 0 800 600"
                className="w-full h-full select-none"
                style={{ filter: "drop-shadow(0 0 20px rgba(197, 161, 90, 0.15))" }}
              >
                {/* Background Grid Lines */}
                <defs>
                  <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#C5A15A" strokeWidth="0.5" opacity="0.12" />
                  </pattern>
                  <radialGradient id="peak-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#C5A15A" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#C5A15A" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="800" height="600" fill="url(#map-grid)" />

                {/* Holy Mount Arunachala Central Sacred Elevation Contour */}
                <circle cx="400" cy="280" r="180" fill="url(#peak-glow)" />
                <path
                  d="M 280,340 C 320,200 480,180 520,320 C 540,400 380,440 280,340 Z"
                  fill="#1C140E"
                  stroke="#C5A15A"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                  opacity="0.8"
                />
                <path
                  d="M 330,310 C 360,220 440,210 470,300 C 480,350 380,370 330,310 Z"
                  fill="#261A12"
                  stroke="#C5A15A"
                  strokeWidth="1.5"
                  opacity="0.9"
                />
                {/* Sacred Peak Summit */}
                <polygon points="400,240 420,275 380,275" fill="#C5A15A" opacity="0.9" />
                <text x="400" y="230" fill="#E5CCA0" fontSize="11" fontFamily="Georgia" textAnchor="middle" letterSpacing="2">
                  ARUNACHALA PEAK (863M)
                </text>

                {/* The 14 KM Girivalam Road Circumambulation Path (Outer Loop) */}
                <path
                  d="M 220,440 C 140,320 220,130 400,100 C 580,100 680,260 620,440 C 540,540 280,540 220,440 Z"
                  fill="none"
                  stroke="#C5A15A"
                  strokeWidth="3"
                  opacity="0.75"
                />

                {/* Road Direction Arrows / Dash */}
                <path
                  d="M 220,440 C 140,320 220,130 400,100 C 580,100 680,260 620,440 C 540,540 280,540 220,440 Z"
                  fill="none"
                  stroke="#E5CCA0"
                  strokeWidth="1"
                  strokeDasharray="12 12"
                  opacity="0.5"
                />

                <text x="400" y="80" fill="#C5A15A" fontSize="10" fontFamily="sans-serif" textAnchor="middle" letterSpacing="3">
                  SACRED 14 KM CIRCUMAMBULATION ROUTE
                </text>

                {/* Interactive Landmark Pins */}
                {landmarks.map((l) => {
                  const isSelected = l.id === selectedPoint;
                  return (
                    <g
                      key={l.id}
                      onClick={() => setSelectedPoint(l.id)}
                      className="cursor-pointer transition-all duration-300"
                    >
                      {/* Pulse circle for Gurusthan */}
                      {l.highlight && (
                        <circle
                          cx={l.x}
                          cy={l.y}
                          r="18"
                          fill="none"
                          stroke="#C5A15A"
                          strokeWidth="2"
                          opacity="0.7"
                          className="animate-ping"
                        />
                      )}

                      {/* Pin Circle */}
                      <circle
                        cx={l.x}
                        cy={l.y}
                        r={l.highlight ? "9" : isSelected ? "7" : "5"}
                        fill={l.highlight ? "#C5A15A" : isSelected ? "#E5CCA0" : "#8A6930"}
                        stroke="#FFF"
                        strokeWidth="1.5"
                      />

                      {/* Pin Label */}
                      <text
                        x={l.x}
                        y={l.y + (l.labelYOffset || 18)}
                        fill={l.highlight ? "#E5CCA0" : isSelected ? "#FFF" : "#C5A15A"}
                        fontSize={l.highlight ? "11" : "9"}
                        fontWeight={l.highlight ? "bold" : "normal"}
                        fontFamily="Georgia"
                        textAnchor="middle"
                        letterSpacing="1"
                      >
                        {l.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right Selected Landmark Card (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#140E0A] border border-[#C5A15A]/35 p-8 sm:p-10 rounded-sm shadow-sacred-lg space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#C5A15A]/20">
                <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-[#C5A15A] font-bold">
                  Selected Pilgrimage Landmark
                </span>
                {current.highlight && (
                  <span className="px-3 py-1 rounded-full text-[9px] uppercase tracking-widest bg-[#C5A15A] text-[#120E0B] font-bold">
                    Primary Sanctuary
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-3xl font-serif text-spiritual-ivory mb-2 font-normal">
                  {current.name}
                </h3>
                <p className="text-xs uppercase tracking-widest text-[#E5CCA0] font-sans">
                  {current.subtitle}
                </p>
              </div>

              <p className="text-sm text-spiritual-sand/85 font-light leading-relaxed">
                {current.desc}
              </p>

              <div className="p-4 bg-[#0A0705] border border-[#C5A15A]/20 rounded-sm space-y-2 text-xs text-spiritual-sand font-light">
                <div className="flex items-center gap-2 text-[#C5A15A] font-medium">
                  <MapPin className="w-4 h-4 flex-shrink-0" />
                  <span>Girivalam Road • Opp. Ramana Maharshi Ashram</span>
                </div>
                <p className="text-[11px] text-spiritual-sand/70 pl-6">
                  Within walking distance of Swarnabhoomi and Vanadurga Temple. Open freely for all circumambulating seekers.
                </p>
              </div>

              <div className="pt-2">
                <a
                  href="/visit"
                  className="inline-flex items-center justify-center w-full py-3.5 text-xs font-sans tracking-[0.24em] uppercase bg-[#C5A15A] text-[#120E0B] font-bold rounded-sm hover:bg-[#E5CCA0] transition-colors"
                >
                  View Full Travel & Direction Guide
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
