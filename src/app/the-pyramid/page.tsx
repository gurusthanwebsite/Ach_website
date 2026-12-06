import React from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { Pyramid, Compass, Wind, Shield, CheckCircle } from "lucide-react";

export const metadata = {
  title: "The Pyramid Meditation Sanctuary | Gurusthan Arunachalam",
  description: "Experience the profound stillness of pyramid meditation at Gurusthan Arunachalam. Dedicated sacred architecture designed for quiet breath awareness.",
};

export default function PyramidPage() {
  const architecturalFeatures = [
    {
      title: "Sacred Golden Ratio Proportions",
      desc: "Constructed adhering to classical 51° 51' slope geometry, mirroring the harmonious proportions of ancient pyramids.",
      icon: Compass,
    },
    {
      title: "Natural Light & Acoustic Stillness",
      desc: "Designed to minimize urban and external traffic vibrations while allowing gentle natural sunrise rays to filter into the meditation space.",
      icon: Wind,
    },
    {
      title: "Natural Stone & Wood Materials",
      desc: "Built using earthy granite, seasoned timber, and non-toxic materials that foster an uncluttered, serene meditative frequency.",
      icon: Shield,
    },
  ];

  return (
    <>
      <PageHero
        badge="Sacred Geometry"
        title="The Meditation Pyramid"
        subtitle="A Vessel of Deep Silence"
        description="Discover a dedicated architectural sanctuary designed specifically for deep breath awareness, noble mounam, and contemplative stillness at the foot of Arunachala."
        image="https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=2000&q=85"
      />

      {/* SECTION: INTRODUCTION TO THE PYRAMID */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                Harmonious Stillness
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-spiritual-earth leading-tight">
                Geometry in Service of <span className="text-spiritual-saffron italic">Inner Peace</span>
              </h2>
              <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
                Pyramid meditation has been practiced worldwide as a natural method to accelerate mental stillness. Inside the pyramid, external distractions fade away, allowing the senses to effortlessly turn inward.
              </p>
              <p className="text-sm text-spiritual-earth/75 font-light leading-relaxed">
                At Gurusthan, the meditation pyramid stands as a consecrated space where seekers of any background can sit for as long as they wish. There are no religious rituals conducted inside—the only practice is simple, quiet observation of the natural breath (Anapanasati).
              </p>
              <div className="p-4 bg-spiritual-mist border-l-2 border-spiritual-gold rounded-r text-xs text-spiritual-earth font-light">
                <strong>Spiritual Philosophy Note:</strong> We present pyramid meditation as part of our sanctuary's traditional meditative philosophy and spiritual atmosphere. We make no medical, scientific, or diagnostic claims.
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <div className="relative h-[420px] sm:h-[480px] w-full rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                <Image
                  src="https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80"
                  alt="Inside the Meditation Pyramid at Gurusthan"
                  fill
                  className="object-cover img-zoom"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: ARCHITECTURE & ENVIRONMENT */}
      <section className="py-24 bg-spiritual-mist border-y border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Design Philosophy"
            title="Pyramid Architecture & Sanctuary Environment"
            subtitle="Engineered for Silence"
            description="Every detail of the pyramid has been considered to support uninterrupted meditation, from acoustic damping to clean, natural ventilation."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
            {architecturalFeatures.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="bg-spiritual-ivory p-8 rounded-sm border border-spiritual-gold/25 shadow-sm"
                >
                  <div className="w-12 h-12 rounded-full bg-spiritual-gold/15 text-spiritual-goldDark flex items-center justify-center mb-6">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-serif text-spiritual-earth mb-3 font-normal">
                    {feat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-spiritual-earth/75 leading-relaxed font-light">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Environmental Guidelines Inside Pyramid */}
          <div className="max-w-3xl mx-auto bg-spiritual-charcoal text-spiritual-ivory p-8 rounded-sm border border-spiritual-gold/30 shadow-sacred">
            <h4 className="text-lg font-serif text-spiritual-goldLight mb-4 text-center">
              Pyramid Hall Etiquette
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-light text-spiritual-sand">
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <span>Strict Noble Silence (No speaking or whispering)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <span>Phones switched completely off or silent</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <span>Footwear removed at entrance threshold</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-spiritual-gold flex-shrink-0" />
                <span>Comfortable meditation cushions provided freely</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: CTA */}
      <section className="py-20 bg-spiritual-ivory text-center px-4">
        <div className="max-w-2xl mx-auto space-y-6">
          <h3 className="text-3xl font-serif text-spiritual-earth">
            Ready to Experience Pyramid Meditation?
          </h3>
          <p className="text-sm text-spiritual-earth/80 font-light leading-relaxed">
            The pyramid is open daily for individual sittings and guided sessions. No prior registration or fees required for daily sittings.
          </p>
          <div className="flex justify-center gap-4 pt-2">
            <Button href="/visit" variant="primary" size="lg">
              Plan Your Visit
            </Button>
            <Button href="/meditation" variant="outline" size="lg">
              Explore Anapanasati Practice
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
