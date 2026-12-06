import React from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { meditationPractices, beginnerTips } from "@/data/meditation";
import { Wind, Moon, Users, CheckCircle, Sparkles } from "lucide-react";

export const metadata = {
  title: "Meditation Practices | Gurusthan Arunachalam",
  description: "Learn Anapanasati breath awareness, Mouna Dhyanam (noble silence), and group pyramid meditation at Gurusthan Arunachalam, Tiruvannamalai.",
};

export default function MeditationPage() {
  return (
    <>
      <PageHero
        badge="Timeless Sadhana"
        title="Meditation Practices at Gurusthan"
        subtitle="Return to Your Original Stillness"
        description="Simple, scientific, and direct spiritual practices centred on awareness of the natural breath and the healing power of noble silence."
        image="https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=2000&q=85"
      />

      {/* DETAILED PRACTICES SECTIONS */}
      {meditationPractices.map((practice, index) => {
        const isEven = index % 2 === 0;
        return (
          <section
            key={practice.id}
            id={practice.id}
            className={`py-24 px-4 sm:px-6 lg:px-8 ${
              isEven ? "bg-spiritual-ivory" : "bg-spiritual-mist border-y border-spiritual-sand/40"
            }`}
          >
            <div className="max-w-7xl mx-auto">
              <div
                className={`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center ${
                  isEven ? "" : "lg:flex-row-reverse"
                }`}
              >
                {/* Visual Column */}
                <div className={`lg:col-span-5 ${isEven ? "" : "lg:order-2"} relative`}>
                  <div className="relative h-[380px] sm:h-[460px] w-full rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                    <Image
                      src={practice.image}
                      alt={practice.title}
                      fill
                      className="object-cover img-zoom"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/70 via-transparent to-transparent opacity-80" />
                  </div>

                  {/* Sacred Quote Card */}
                  <div className="absolute -bottom-6 left-6 right-6 p-4 bg-spiritual-charcoal/90 backdrop-blur-md rounded-sm border border-spiritual-gold/30 text-spiritual-ivory">
                    <p className="text-xs font-serif italic text-spiritual-goldLight leading-relaxed">
                      "{practice.quote}"
                    </p>
                    <p className="text-[10px] uppercase tracking-widest text-spiritual-sand/80 mt-1">
                      — {practice.quoteAuthor}
                    </p>
                  </div>
                </div>

                {/* Text Content Column */}
                <div className={`lg:col-span-7 ${isEven ? "" : "lg:order-1"} space-y-6 pt-4`}>
                  <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                    {practice.subtitle}
                  </span>

                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-spiritual-earth leading-tight">
                    {practice.title}
                  </h2>

                  <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
                    {practice.fullDesc}
                  </p>

                  {/* Steps */}
                  <div className="pt-2">
                    <h3 className="text-xs uppercase tracking-widest text-spiritual-goldDark font-semibold mb-3">
                      How to Practise
                    </h3>
                    <ul className="space-y-2.5">
                      {practice.steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-spiritual-earth/80 font-light">
                          <CheckCircle className="w-4 h-4 text-spiritual-gold flex-shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Benefits */}
                  <div className="pt-2">
                    <h3 className="text-xs uppercase tracking-widest text-spiritual-goldDark font-semibold mb-3">
                      Spiritual Benefits
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-spiritual-earth/80 font-light">
                      {practice.benefits.map((b, idx) => (
                        <div key={idx} className="flex items-center gap-2 p-2 rounded bg-spiritual-earth/5">
                          <span className="w-1.5 h-1.5 rounded-full bg-spiritual-gold flex-shrink-0" />
                          <span>{b}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      })}

      {/* SECTION: MEDITATION FOR BEGINNERS */}
      <section className="py-24 bg-spiritual-charcoal text-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Guidance for New Seekers"
            title="Meditation for Beginners"
            subtitle="Starting Your Inner Journey"
            description="Meditation is not about controlling your thoughts or mastering difficult postures. It is simply allowing the mind to rest in its natural, untroubled state."
            theme="dark"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {beginnerTips.map((tip, idx) => (
              <div
                key={idx}
                className="bg-spiritual-earth/40 border border-spiritual-gold/25 p-6 rounded-sm"
              >
                <span className="text-2xl font-serif text-spiritual-gold block mb-2">
                  0{idx + 1}
                </span>
                <h4 className="text-lg font-serif text-spiritual-ivory mb-2 font-normal">
                  {tip.title}
                </h4>
                <p className="text-xs text-spiritual-sand font-light leading-relaxed">
                  {tip.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="text-center">
            <Button href="/visit" variant="gold" size="lg">
              Join a Meditation Sitting at Gurusthan
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
