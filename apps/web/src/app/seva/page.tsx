"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { DemoModal } from "@/components/shared/DemoModal";
import { sevaContent } from "@/data/seva";
import { UtensilsCrossed, HeartHandshake, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";

export default function SevaPage() {
  const [isVolunteerModalOpen, setIsVolunteerModalOpen] = useState(false);
  const [volunteerSuccess, setVolunteerSuccess] = useState(false);

  const handleVolunteerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVolunteerSuccess(true);
    setTimeout(() => {
      setVolunteerSuccess(false);
      setIsVolunteerModalOpen(false);
    }, 2500);
  };

  return (
    <>
      <PageHero
        badge="Selfless Service"
        title="Guruprasadam & Volunteer Seva"
        subtitle="Food Served with Love • Hands in Service"
        description="At Gurusthan, vegetarian food service is an expression of care, compassion and selfless service. Wholesome vegetarian annaprasadam is served daily to all seekers."
        image="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=2000&q=85"
      />

      {/* SECTION: GURUPRASADAM PHILOSOPHY */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                Sacred Vegetarian Annadanam
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-spiritual-earth leading-tight">
                Guruprasadam: <br />
                <span className="text-spiritual-saffron italic">Food as an Act of Love</span>
              </h2>
              <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
                In Indian spiritual traditions, annadanam—the offering of pure vegetarian food—is celebrated as the highest seva. At Gurusthan, this loving service is referred to as <strong>Guruprasadam</strong>: wholesome, freshly cooked vegetarian meals shared without discrimination.
              </p>
              <p className="text-sm text-spiritual-earth/75 font-light leading-relaxed">
                Guruprasadam is not a symbolic ritual or ritualistic puja offering; it is real, nourishing satvik food prepared by devoted volunteers to feed hungry bodies and bring peace to meditating minds.
              </p>
              <div className="p-4 bg-spiritual-mist border-l-2 border-spiritual-gold rounded-r text-xs text-spiritual-earth font-light">
                <strong>Universal Principle:</strong> Guruprasadam is completely free of charge for all seekers, visitors, and pilgrims visiting Tiruvannamalai.
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <div className="relative h-[420px] sm:h-[480px] w-full rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                <Image
                  src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1200&q=80"
                  alt="Volunteers Serving Food at Gurusthan"
                  fill
                  className="object-cover img-zoom"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: WAYS TO PARTICIPATE IN SEVA */}
      <section className="py-24 bg-spiritual-mist border-y border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Opportunities to Serve"
            title="Ways to Participate in Seva"
            subtitle="Engaging Heart and Hands"
            description="Seva is meditation in action. By contributing your time and energy with humility, spiritual understanding deepens into everyday kindness."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {sevaContent.waysToServe.map((item, idx) => (
              <div
                key={idx}
                className="bg-spiritual-ivory p-6 rounded-sm border border-spiritual-gold/25 shadow-sm hover:shadow-sacred transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-spiritual-goldDark font-semibold block mb-1">
                    {item.role}
                  </span>
                  <h3 className="text-xl font-serif text-spiritual-earth mb-2 font-normal">
                    {item.title}
                  </h3>
                  <p className="text-xs text-spiritual-earth/75 font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              variant="primary"
              size="lg"
              onClick={() => setIsVolunteerModalOpen(true)}
            >
              Sign Up to Volunteer (Demo)
            </Button>
            <Link
              href="/donate"
              className="inline-flex items-center justify-center px-6 py-3 rounded-sm text-xs font-sans tracking-widest uppercase bg-spiritual-gold text-spiritual-charcoal hover:bg-spiritual-goldLight font-semibold transition shadow-sm"
            >
              Offer Seva Samarpanam (Donate)
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION: FREQUENTLY ASKED QUESTIONS */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <SectionHeading
            badge="Common Questions"
            title="Questions About Seva & Guruprasadam"
            subtitle="Clarity for Seekers"
          />

          <div className="space-y-6">
            {sevaContent.volunteerFaq.map((faq, idx) => (
              <div
                key={idx}
                className="p-6 bg-spiritual-mist border border-spiritual-gold/25 rounded-sm"
              >
                <h4 className="text-base font-serif text-spiritual-earth font-medium mb-2">
                  {faq.q}
                </h4>
                <p className="text-xs sm:text-sm text-spiritual-earth/80 font-light leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* VOLUNTEER SIGNUP MODAL */}
      <DemoModal
        isOpen={isVolunteerModalOpen}
        onClose={() => setIsVolunteerModalOpen(false)}
        title="Volunteer with Gurusthan Seva"
        subtitle="Frontend Reference Demo"
      >
        {volunteerSuccess ? (
          <div className="p-6 bg-spiritual-forest/10 border border-spiritual-forest/30 rounded text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-spiritual-forest text-spiritual-ivory flex items-center justify-center mx-auto mb-2">
              ✓
            </div>
            <h4 className="text-lg font-serif text-spiritual-forest">Namaste!</h4>
            <p className="text-xs text-spiritual-earth/80">
              Your volunteer interest has been received in demo mode. On the production site, our seva coordinator will get in touch.
            </p>
          </div>
        ) : (
          <form onSubmit={handleVolunteerSubmit} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Ananya Rao"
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
                  placeholder="+91 XXXXX XXXXX"
                  className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                  Availability
                </label>
                <select className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold">
                  <option>Weekends Only</option>
                  <option>Full-Time (1–2 Weeks)</option>
                  <option>Pournami Days Only</option>
                  <option>Flexible / As Needed</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                Preferred Area of Seva
              </label>
              <select className="w-full px-3 py-2 text-sm bg-white border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold">
                <option>Guruprasadam Annadanam (Kitchen & Service)</option>
                <option>Pyramid Hall Silence Care</option>
                <option>Girivalam Pilgrim Assistance</option>
                <option>Gardening & Eco-Upkeep</option>
              </select>
            </div>
            <div className="pt-2">
              <Button type="submit" variant="primary" size="md" className="w-full">
                Submit Volunteer Interest (Demo)
              </Button>
            </div>
          </form>
        )}
      </DemoModal>
    </>
  );
}
