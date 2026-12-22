import React from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { Sparkles, Heart, Compass, Shield, Sun, CheckCircle } from "lucide-react";
import { siteConfig } from "@/data/site";

export const metadata = {
  title: "About Us | Gurusthan Arunachalam",
  description: "Learn about Gurusthan Arunachalam, opened in January 2025 by Vasudhaika Foundation as a sanctuary for silence, meditation, and selfless service in Tiruvannamalai.",
};

export default function AboutPage() {
  const pillars = [
    {
      title: "Meditation (Dhyanam)",
      desc: "Dedicated to the natural breath awareness of Anapanasati, empowering seekers to quieten restless thoughts without rituals or dogmas.",
      icon: Sun,
    },
    {
      title: "Silence (Mounam)",
      desc: "Preserving sacred stillness at the foothills of Arunachala so visitors can listen to their inner wisdom.",
      icon: Sparkles,
    },
    {
      title: "Nourishment (Guruprasadam)",
      desc: "Providing pure, loving vegetarian annadanam daily to pilgrims and seekers as an expression of universal care.",
      icon: Heart,
    },
    {
      title: "Selfless Service (Seva)",
      desc: "Grounding spiritual insights into humble, practical action through community volunteering.",
      icon: Compass,
    },
  ];

  const inspirations = [
    {
      name: "Holy Mount Arunachala",
      role: "The Eternal Hill of Wisdom",
      desc: "Considered since ancient times as the embodiment of Lord Shiva as fire and silence. Arunachala stands as the silent Guru, radiating transformative peace.",
      image: "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80",
    },
    {
      name: "Bhagavan Sri Ramana Maharshi",
      role: "The Sage of Arunachala",
      desc: "Who demonstrated that the highest spiritual guidance is conveyed in silence (Mouna Diksha) and pointed seekers to the self-inquiry of 'Who am I?'.",
      image: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80",
    },
    {
      name: "Brahmarshi Pitamaha Patriji",
      role: "Founder of the Pyramid Spiritual Societies Movement",
      desc: "Champion of Anapanasati meditation, pyramid spiritual science, and universal plant-based living across the world.",
      image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=800&q=80",
    },
  ];

  return (
    <>
      <PageHero
        badge="Our Sacred Roots"
        title="A Sanctuary for the Seeking Soul"
        subtitle="The Story of Gurusthan – Arunachalam"
        description="Established in January 2025 by Vasudhaika Foundation as an oasis of meditation, silence, and selfless service in Tiruvannamalai, Tamil Nadu."
        image="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=85"
      />

      {/* SECTION: OUR STORY */}
      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                Our Genesis
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-spiritual-earth leading-tight">
                Born at the Feet of the <span className="text-spiritual-saffron italic">Sacred Hill</span>
              </h2>
              <p className="text-base text-spiritual-earth/85 font-light leading-relaxed">
                Tiruvannamalai has long been recognized as one of the world's most potent spiritual epicenters. For millennia, saints, yogis, and sincere seekers from across the globe have gravitated to the timeless presence of holy Mount Arunachala.
              </p>
              <p className="text-sm text-spiritual-earth/75 font-light leading-relaxed">
                In January 2025, Vasudhaika Foundation opened Gurusthan Arunachalam on Girivalam Road, directly opposite Sri Ramana Maharshi Ashram, to provide seekers with a dedicated sanctuary for quiet meditation, pyramid sadhana, and pure vegetarian food service.
              </p>
              <div className="p-4 bg-spiritual-mist border-l-2 border-spiritual-gold rounded-r text-xs text-spiritual-earth font-light italic">
                "Gurusthan exists not to promote dogmas or sects, but to offer a clear, calm space where any individual can return to the silence within."
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <div className="relative h-[420px] sm:h-[480px] w-full rounded-sm overflow-hidden border border-spiritual-gold/30 shadow-sacred">
                <Image
                  src="https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80"
                  alt="Holy Mount Arunachala Horizon"
                  fill
                  className="object-cover img-zoom"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: SPIRITUAL INSPIRATIONS */}
      <section className="py-24 bg-spiritual-mist border-y border-spiritual-sand/40 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="Guiding Presence"
            title="Our Spiritual Inspirations"
            subtitle="Anchored in Grace & Timeless Wisdom"
            description="Gurusthan draws its living inspiration from the silent power of Arunachala, the teachings of Bhagavan Ramana Maharshi, and the universal breath meditation of Brahmarshi Patriji."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {inspirations.map((item, idx) => (
              <div
                key={idx}
                className="bg-spiritual-ivory border border-spiritual-gold/25 rounded-sm overflow-hidden shadow-sm hover:shadow-sacred transition-all duration-300"
              >
                <div className="relative h-56 w-full">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    className="object-cover img-zoom"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/80 via-transparent to-transparent" />
                </div>
                <div className="p-6 md:p-8">
                  <span className="text-[11px] uppercase tracking-widest text-spiritual-goldDark font-semibold block mb-1">
                    {item.role}
                  </span>
                  <h3 className="text-xl font-serif text-spiritual-earth mb-3 font-normal">
                    {item.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-spiritual-earth/75 font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: VASUDHAIKA FOUNDATION VISION & MISSION */}
      <section className="py-24 bg-spiritual-charcoal text-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            badge="The Organization"
            title="Vasudhaika Foundation"
            subtitle="Universal Brotherhood Through Stillness"
            description="Established with the vision of 'Vasudhaiva Kutumbakam' — the whole world is one family — united in meditation, compassion, and selfless service."
            theme="dark"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16">
            <div className="bg-spiritual-earth/40 border border-spiritual-gold/25 p-8 rounded-sm">
              <span className="text-xs uppercase tracking-widest text-spiritual-gold font-semibold block mb-2">
                Our Vision
              </span>
              <h3 className="text-2xl font-serif text-spiritual-ivory mb-4">
                A World of Peaceful Aware Minds
              </h3>
              <p className="text-sm text-spiritual-sand font-light leading-relaxed">
                To create sanctuaries across the sacred geography of India where seekers of all backgrounds can experience the profound transformative power of natural breath meditation, silence, and vegetarian living.
              </p>
            </div>

            <div className="bg-spiritual-earth/40 border border-spiritual-gold/25 p-8 rounded-sm">
              <span className="text-xs uppercase tracking-widest text-spiritual-gold font-semibold block mb-2">
                Our Mission
              </span>
              <h3 className="text-2xl font-serif text-spiritual-ivory mb-4">
                Practical Selfless Service (Seva)
              </h3>
              <p className="text-sm text-spiritual-sand font-light leading-relaxed">
                To serve pilgrims with pure vegetarian Guruprasadam food, provide free access to pyramid meditation spaces, and support individual inner awakening without sectarian divides or financial barriers.
              </p>
            </div>
          </div>

          <div className="max-w-4xl mx-auto mb-12 bg-spiritual-earth/40 border border-spiritual-gold/25 p-8 rounded-sm">
            <span className="text-xs uppercase tracking-widest text-spiritual-gold font-semibold block mb-2">
              Statutory & Registration Details
            </span>
            <h3 className="text-xl font-serif text-spiritual-ivory mb-4">
              Trust & Compliance Disclosure
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-spiritual-sand font-light">
              <div>
                <span className="text-spiritual-gold/80 block uppercase tracking-wider text-[10px]">Registered Legal Name</span>
                <span className="text-spiritual-ivory font-medium">{siteConfig.legal.legalName}</span>
              </div>
              <div>
                <span className="text-spiritual-gold/80 block uppercase tracking-wider text-[10px]">Registration Number</span>
                <span className="text-spiritual-ivory font-mono">{siteConfig.legal.registrationNumber}</span>
              </div>
              <div>
                <span className="text-spiritual-gold/80 block uppercase tracking-wider text-[10px]">Organization PAN</span>
                <span className="text-spiritual-ivory font-mono">{siteConfig.legal.pan}</span>
              </div>
              <div>
                <span className="text-spiritual-gold/80 block uppercase tracking-wider text-[10px]">80G Status</span>
                <span className="text-spiritual-ivory">{siteConfig.legal.eightyGStatus}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-spiritual-gold/80 block uppercase tracking-wider text-[10px]">Official Address</span>
                <span className="text-spiritual-ivory">{siteConfig.legal.officialAddress}</span>
              </div>
            </div>
          </div>

          <div className="text-center">
            <Button href="/visit" variant="gold" size="lg">
              Plan Your Visit to Gurusthan
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
