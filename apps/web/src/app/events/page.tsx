"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  Search,
  Filter,
  Sparkles,
  ChevronRight,
  Flame,
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
  Compass,
} from "lucide-react";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";

interface EventItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string | null;
  venue: string;
  address: string | null;
  startDate: string;
  endDate: string;
  capacity: number;
  registrationDeadline: string | null;
  status: string;
  featuredImage: string | null;
  confirmedAttendees: number;
  spotsRemaining: number | null;
  isFull: boolean;
}

const CATEGORIES = [
  { id: "ALL", label: "All Gatherings" },
  { id: "MEDITATION", label: "Meditation & Dhyana" },
  { id: "RETREAT", label: "Retreats & Deekshas" },
  { id: "ANNADANAM", label: "Annadanam Seva" },
  { id: "GIRIVALAM", label: "Girivalam Sadhana" },
  { id: "DISCOURSE", label: "Spiritual Discourses" },
  { id: "SEVA", label: "Voluntary Seva" },
];

export default function PublicEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchEvents();
  }, [selectedCategory, searchQuery]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedCategory !== "ALL") params.set("category", selectedCategory);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/events?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setEvents(data.events || []);
      }
    } catch (err) {
      console.error("Failed to load events:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatEventDate = (startIso: string, endIso: string) => {
    const s = new Date(startIso);
    const e = new Date(endIso);
    const options: Intl.DateTimeFormatOptions = {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    };
    const sStr = s.toLocaleDateString("en-IN", options);
    const timeStr = s.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

    if (s.toDateString() === e.toDateString()) {
      return `${sStr} • ${timeStr}`;
    }
    const eStr = e.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
    return `${sStr} to ${eStr}`;
  };

  return (
    <div className="min-h-screen bg-[#FCFBF7] text-[#2C221E]">
      <PageHero
        badge="Sacred Gatherings & Sadhana"
        title="Spiritual Programmes & Events"
        subtitle="Awakening in Silence • Service in Action"
        description="Join communal meditation immersions, full-moon Girivalam gatherings, sacred Annadanam seva, and silence retreats at Gurusthan Arunachalam."
        image="https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=2000&q=85"
      />

      {/* FILTER & SEARCH BAR */}
      <section className="py-8 bg-[#F6F3EC] border-b border-[#E8DFD1] px-4 sm:px-6 lg:px-8 sticky top-16 z-20 backdrop-blur-md bg-opacity-95">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-serif tracking-wide transition-all duration-200 whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? "bg-[#C5A059] text-white shadow-sm font-semibold"
                    : "bg-[#EDE6D9] text-[#5A453A] hover:bg-[#E2D8C6]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" />
            <input
              type="text"
              placeholder="Search events, venues..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#D9CEBD] rounded-full text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059] focus:border-transparent"
            />
          </div>
        </div>
      </section>

      {/* EVENTS LISTING GRID */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <SectionHeading
            badge="Upcoming Opportunities"
            title="Scheduled Programmes & Gatherings"
            subtitle="Pre-register to assist the ashram in seva arrangements, seating, and sacred Mahaprasadam preparation."
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse bg-[#F3EDE2] rounded-2xl h-80 border border-[#E8DFD1]" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-[#E8DFD1] p-8 max-w-xl mx-auto shadow-sm">
            <Compass className="w-12 h-12 text-[#C5A059] mx-auto mb-4 opacity-75" />
            <h3 className="font-serif text-xl font-bold text-[#2C221E] mb-2">No Upcoming Events Found</h3>
            <p className="text-xs text-[#705E51] mb-6">
              There are currently no events matching your criteria. Check back soon for new Sadhana retreats or explore regular daily pyramid sittings.
            </p>
            <Link
              href="/meditation"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C5A059] text-white rounded-full text-xs font-serif hover:bg-[#B38E46] transition-colors"
            >
              Explore Daily Pyramid Meditation <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="group flex flex-col justify-between bg-white rounded-2xl border border-[#E5DAC8] overflow-hidden hover:shadow-xl transition-all duration-300 hover:border-[#C5A059]"
              >
                <div>
                  {/* Card Image Banner */}
                  <div className="relative h-48 w-full bg-[#EFE8DC] overflow-hidden">
                    <img
                      src={
                        evt.featuredImage ||
                        "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80"
                      }
                      alt={evt.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

                    {/* Category Badge */}
                    <span className="absolute top-3 left-3 bg-[#FCFBF7]/90 text-[#2C221E] px-2.5 py-1 rounded-full text-[10px] font-serif font-bold uppercase tracking-wider backdrop-blur-sm border border-[#C5A059]/40">
                      {evt.category}
                    </span>

                    {/* Capacity Indicator */}
                    {evt.isFull ? (
                      <span className="absolute top-3 right-3 bg-amber-600/90 text-white px-2.5 py-1 rounded-full text-[10px] font-sans font-medium backdrop-blur-sm">
                        Waitlist Active
                      </span>
                    ) : evt.spotsRemaining !== null && evt.spotsRemaining <= 10 ? (
                      <span className="absolute top-3 right-3 bg-rose-600/90 text-white px-2.5 py-1 rounded-full text-[10px] font-sans font-medium backdrop-blur-sm">
                        Only {evt.spotsRemaining} spots left
                      </span>
                    ) : null}
                  </div>

                  {/* Card Content */}
                  <div className="p-6">
                    <div className="flex items-center gap-2 text-xs text-[#8C7A6B] font-sans mb-2">
                      <Calendar className="w-3.5 h-3.5 text-[#C5A059]" />
                      <span>{formatEventDate(evt.startDate, evt.endDate)}</span>
                    </div>

                    <h3 className="font-serif text-lg font-bold text-[#2C221E] mb-2 group-hover:text-[#8B263E] transition-colors line-clamp-2">
                      {evt.title}
                    </h3>

                    <p className="text-xs text-[#6B5A4E] leading-relaxed line-clamp-3 mb-4">
                      {evt.description || "Spiritual gathering dedicated to inner silence, community meditation, and selfless seva."}
                    </p>

                    <div className="space-y-1.5 pt-3 border-t border-[#F2ECE1] text-[11px] text-[#7A695C]">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#C5A059] flex-shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-[#C5A059] flex-shrink-0" />
                        <span>
                          {evt.confirmedAttendees} confirmed
                          {evt.capacity > 0 ? ` • Capacity: ${evt.capacity}` : " • Open Seating"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card CTA Footer */}
                <div className="p-6 pt-0 bg-white">
                  <Link
                    href={`/events/${evt.slug}`}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F6F2EA] text-[#2C221E] font-serif text-xs font-semibold rounded-xl border border-[#D9CEBD] hover:bg-[#C5A059] hover:text-white hover:border-[#C5A059] transition-all duration-200"
                  >
                    <span>{evt.isFull ? "Join Waitlist / Details" : "Register & Details"}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ASHRAM VISITOR ASSURANCE BANNER */}
        <div className="mt-16 bg-[#F8F5EE] border border-[#E2D8C6] rounded-3xl p-8 text-center max-w-4xl mx-auto shadow-sm">
          <HeartHandshake className="w-10 h-10 text-[#C5A059] mx-auto mb-3" />
          <h4 className="font-serif text-lg font-bold text-[#2C221E] mb-2">Sacred Seva & Open Participation</h4>
          <p className="text-xs text-[#6B5A4E] max-w-2xl mx-auto leading-relaxed mb-4">
            All spiritual discourses, communal meditation sittings, and Annadanam Guruprasadam at Gurusthan Arunachalam are offered freely to sincere seekers. Prior registration enables the ashram trust to arrange seating, dining, and volunteer support.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-serif">
            <Link href="/seva" className="text-[#8B263E] hover:underline flex items-center gap-1 font-semibold">
              Learn about Annadanam Seva <ChevronRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-[#C5A059]">•</span>
            <Link href="/donate" className="text-[#8B263E] hover:underline flex items-center gap-1 font-semibold">
              Support with Seva Offering <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
