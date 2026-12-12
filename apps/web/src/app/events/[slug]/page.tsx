"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  Sparkles,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Send,
  Loader2,
  XCircle,
  FileText,
  Heart,
  Share2,
  Copy,
  Check,
} from "lucide-react";
import { PageHero } from "@/components/shared/PageHero";

interface EventScheduleItem {
  time: string;
  activity?: string;
  title?: string;
  description?: string;
  location?: string;
}

interface EventData {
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
  schedule: EventScheduleItem[] | null;
  confirmedAttendees: number;
  waitlistedCount: number;
  spotsRemaining: number | null;
  isFull: boolean;
  totalDonationsPaisa?: string;
}

export default function EventDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();

  const [event, setEvent] = useState<EventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [attendeeCount, setAttendeeCount] = useState(1);
  const [specialNeeds, setSpecialNeeds] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Success State
  const [registeredItem, setRegisteredItem] = useState<{
    registrationNumber: string;
    status: string;
    participantName: string;
    attendeeCount: number;
  } | null>(null);

  // Cancellation Modal State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelPhone, setCancelPhone] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState(false);

  // Volunteer Signup State (for logged-in devotees)
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [volSevaArea, setVolSevaArea] = useState("Annadanam");
  const [volAvailability, setVolAvailability] = useState("Full Day");
  const [volNotes, setVolNotes] = useState("");
  const [volSubmitting, setVolSubmitting] = useState(false);
  const [volError, setVolError] = useState<string | null>(null);
  const [volExisting, setVolExisting] = useState<{ status: string; sevaArea: string } | null>(null);

  // Copied alert
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (slug) {
      fetchEventDetails();
    }
  }, [slug]);

  const fetchEventDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/events/${slug}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Event not found");
      }
      setEvent(data.event);

      // Prefill if devotee is logged in and check existing registration/volunteer
      try {
        const [profRes, myEvtRes] = await Promise.all([
          fetch("/api/supporter/profile"),
          fetch("/api/events/my"),
        ]);
        if (profRes.ok) {
          const profData = await profRes.json();
          if (profData.success && profData.supporter) {
            setIsLoggedIn(true);
            setName((prev) => prev || profData.supporter.displayName || "");
            setPhone((prev) => prev || profData.supporter.contactPhoneE164 || "");
            setEmail((prev) => prev || profData.supporter.email || "");
            setCity((prev) => prev || profData.supporter.city || "");
          }
        }
        if (myEvtRes.ok) {
          setIsLoggedIn(true);
          const myData = await myEvtRes.json();
          if (myData.success) {
            const matchReg = (myData.registrations || []).find(
              (r: { eventId: string; status: string }) =>
                r.eventId === data.event.id && (r.status === "CONFIRMED" || r.status === "ATTENDED")
            );
            if (matchReg) {
              setRegisteredItem({
                registrationNumber: matchReg.registrationNumber,
                status: matchReg.status,
                participantName: matchReg.participantName,
                attendeeCount: matchReg.attendeeCount,
              });
            }
            const matchVol = (myData.volunteers || []).find(
              (v: { eventId: string; status: string; sevaArea: string }) =>
                v.eventId === data.event.id && v.status !== "CANCELLED"
            );
            if (matchVol) {
              setVolExisting({ status: matchVol.status, sevaArea: matchVol.sevaArea });
            }
          }
        }
      } catch {
        // Ignore if unauthenticated
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load event details");
    } finally {
      setLoading(false);
    }
  };

  const handleVolunteerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setVolError(null);
    setVolSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.id}/volunteer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sevaArea: volSevaArea,
          availabilitySchedule: volAvailability,
          roleResponsibility: volNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to submit volunteer signup");
      setVolExisting({ status: data.volunteer.status, sevaArea: data.volunteer.sevaArea });
    } catch (err: unknown) {
      setVolError(err instanceof Error ? err.message : "Failed to submit volunteer signup");
    } finally {
      setVolSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;

    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/events/${event.id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: name,
          contactPhone: phone,
          contactEmail: email || null,
          city: city || null,
          attendeeCount: Number(attendeeCount),
          specialNeedsNotes: specialNeeds || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Registration failed");
      }

      setRegisteredItem({
        registrationNumber: data.registration.registrationNumber,
        status: data.registration.status,
        participantName: data.registration.participantName,
        attendeeCount: data.registration.attendeeCount,
      });

      // Refresh event capacity data in background
      fetchEventDetails();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Registration could not be completed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeredItem) return;

    setCancelError(null);
    setCancelling(true);

    try {
      const res = await fetch(`/api/events/registrations/${registeredItem.registrationNumber}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cancelPhone,
          reason: cancelReason,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel registration");
      }

      setCancelSuccess(true);
      setTimeout(() => {
        setIsCancelModalOpen(false);
        setRegisteredItem(null);
        setCancelSuccess(false);
        fetchEventDetails();
      }, 2000);
    } catch (err: unknown) {
      setCancelError(err instanceof Error ? err.message : "Cancellation failed.");
    } finally {
      setCancelling(false);
    }
  };

  const copyRegId = () => {
    if (!registeredItem) return;
    navigator.clipboard.writeText(registeredItem.registrationNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatEventDate = (startIso?: string, endIso?: string) => {
    if (!startIso || !endIso) return "";
    const s = new Date(startIso);
    const e = new Date(endIso);
    const options: Intl.DateTimeFormatOptions = {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    };
    const sStr = s.toLocaleDateString("en-IN", options);
    const timeStr = s.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

    if (s.toDateString() === e.toDateString()) {
      return `${sStr} • Starts at ${timeStr}`;
    }
    const eStr = e.toLocaleDateString("en-IN", { month: "long", day: "numeric", year: "numeric" });
    return `${sStr} to ${eStr}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCFBF7] flex items-center justify-center p-8">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 text-[#C5A059] animate-spin mx-auto" />
          <p className="font-serif text-sm text-[#7A695C]">Loading Sacred Gathering...</p>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-[#FCFBF7] py-24 px-4 text-center">
        <div className="max-w-md mx-auto bg-white rounded-3xl p-8 border border-[#E8DFD1] shadow-sm">
          <AlertCircle className="w-12 h-12 text-[#8B263E] mx-auto mb-4" />
          <h2 className="font-serif text-xl font-bold text-[#2C221E] mb-2">Event Unavailable</h2>
          <p className="text-xs text-[#705E51] mb-6">{error || "The event could not be found."}</p>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C5A059] text-white rounded-full text-xs font-serif hover:bg-[#B38E46] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Return to Events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFBF7] text-[#2C221E] pt-20">
      {/* TOP NAVIGATION BREADCRUMB */}
      <div className="bg-[#F6F3EC] border-b border-[#E8DFD1] py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-xs font-serif text-[#705E51] hover:text-[#C5A059] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Back to All Events
          </Link>
          <span className="text-[11px] font-mono text-[#8C7A6B] uppercase tracking-wider">
            {event.category}
          </span>
        </div>
      </div>

      {/* HERO SECTION */}
      <div className="relative bg-[#2C221E] text-white py-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <img
            src={
              event.featuredImage ||
              "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=2000&q=85"
            }
            alt={event.title}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#C5A059]/20 border border-[#C5A059]/40 rounded-full text-[11px] font-serif text-[#E8D4A9]">
              <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Sadhana Gathering • Gurusthan Arunachalam</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#FAF7F0] leading-tight">
              {event.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#D6CAB8] max-w-2xl leading-relaxed">
              {event.description ||
                "A dedicated spiritual intensive at the holy foothills of Arunachala. Experience collective stillness, pyramid energy, and sacred presence."}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#EAE2D5]">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#C5A059]" />
                <span>{formatEventDate(event.startDate, event.endDate)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#C5A059]" />
                <span>{event.venue}</span>
              </div>
            </div>
          </div>

          {/* Quick Status Pill */}
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15 text-center space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#C5A059]">Registration Status</div>
            <div className="text-2xl font-serif font-bold text-white">
              {event.isFull ? "Waitlist Open" : "Registrations Open"}
            </div>
            <p className="text-[11px] text-[#D8CEBF]">
              {event.confirmedAttendees} confirmed
              {event.capacity > 0 ? ` of ${event.capacity} seats` : " (Unlimited seating)"}
            </p>
            {event.spotsRemaining !== null && !event.isFull && (
              <div className="w-full bg-white/20 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#C5A059] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (event.confirmedAttendees / event.capacity) * 100)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MAIN TWO-COLUMN CONTENT */}
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* LEFT COLUMN: EVENT DETAILS & SCHEDULE */}
          <div className="lg:col-span-7 space-y-8">
            {/* Key Information Box */}
            <div className="bg-white rounded-2xl p-6 border border-[#E8DFD1] shadow-sm space-y-4">
              <h2 className="font-serif text-lg font-bold text-[#2C221E] flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#C5A059]" /> Gathering Overview
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#F0EAE1]">
                  <span className="block text-[#8C7A6B] text-[10px] uppercase font-mono mb-1">Location & Venue</span>
                  <strong className="text-[#2C221E]">{event.venue}</strong>
                  {event.address && <p className="text-[#6B5A4E] mt-0.5">{event.address}</p>}
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#F0EAE1]">
                  <span className="block text-[#8C7A6B] text-[10px] uppercase font-mono mb-1">Registration Deadline</span>
                  <strong className="text-[#2C221E]">
                    {event.registrationDeadline
                      ? new Date(event.registrationDeadline).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Open until event start"}
                  </strong>
                </div>
              </div>
            </div>

            {/* Daily Schedule (if available) */}
            {event.schedule && Array.isArray(event.schedule) && event.schedule.length > 0 && (
              <div className="bg-white rounded-2xl p-6 border border-[#E8DFD1] shadow-sm space-y-4">
                <h2 className="font-serif text-lg font-bold text-[#2C221E] flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#C5A059]" /> Sadhana Timeline & Schedule
                </h2>
                <div className="relative pl-6 border-l-2 border-[#EADFCF] space-y-6 pt-2">
                  {event.schedule.map((item, idx) => (
                    <div key={idx} className="relative">
                      <div className="absolute -left-[31px] top-0.5 w-3.5 h-3.5 rounded-full bg-[#C5A059] border-2 border-white shadow-sm" />
                      <div className="text-xs font-mono font-bold text-[#8B263E]">{item.time}</div>
                      <div className="font-serif text-sm font-bold text-[#2C221E] mt-0.5">{item.title || item.activity}</div>
                      {(item.description || item.location) && (
                        <p className="text-xs text-[#6B5A4E] mt-0.5">{item.description || item.location}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Ashram Seva Guidelines */}
            <div className="bg-[#F8F5EE] rounded-2xl p-6 border border-[#E2D8C6] space-y-3">
              <h3 className="font-serif text-sm font-bold text-[#2C221E] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C5A059]" /> Ashram Etiquette & Guidelines
              </h3>
              <ul className="text-xs text-[#6B5A4E] space-y-2 list-disc pl-4 leading-relaxed">
                <li>Please arrive at least 15 minutes before the scheduled commencement of meditation.</li>
                <li>Modest, comfortable white or light-coloured cotton attire is traditional and recommended.</li>
                <li>Mobile phones must be deposited or placed on complete silent mode inside the pyramid.</li>
                <li>Satvik Guruprasadam Annadanam will be served following the programme.</li>
              </ul>
            </div>
          </div>

          {/* RIGHT COLUMN: REGISTRATION FORM / CONFIRMATION */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DFD3C1] shadow-lg sticky top-24">
              {registeredItem ? (
                /* REGISTRATION CONFIRMATION CARD */
                <div className="space-y-6 text-center animate-fadeIn">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto shadow-sm">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>

                  <div>
                    <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider font-bold mb-2 bg-emerald-100 text-emerald-800">
                      {registeredItem.status}
                    </span>
                    <h3 className="font-serif text-2xl font-bold text-[#2C221E]">Registration Confirmed!</h3>
                    <p className="text-xs text-[#705E51] mt-1">
                      We look forward to welcoming you to {event.title}.
                    </p>
                  </div>

                  {/* Unique Registration Number Box */}
                  <div className="bg-[#F7F4EE] border border-[#E5DAC8] rounded-2xl p-4 text-center">
                    <span className="block text-[10px] font-mono text-[#8C7A6B] uppercase tracking-wider mb-1">
                      Unique Registration Number
                    </span>
                    <div className="flex items-center justify-center gap-2">
                      <span className="font-mono text-xl font-bold text-[#8B263E] tracking-wider">
                        {registeredItem.registrationNumber}
                      </span>
                      <button
                        onClick={copyRegId}
                        className="p-1.5 rounded-lg text-[#8C7A6B] hover:text-[#C5A059] hover:bg-white transition-colors"
                        title="Copy Registration Number"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="text-left text-xs text-[#6B5A4E] space-y-1.5 border-t border-[#F0EAE1] pt-4">
                    <div className="flex justify-between">
                      <span className="text-[#8C7A6B]">Primary Attendee:</span>
                      <strong className="text-[#2C221E]">{registeredItem.participantName}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8C7A6B]">Total Attendees:</span>
                      <strong className="text-[#2C221E]">{registeredItem.attendeeCount} Person(s)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8C7A6B]">Venue:</span>
                      <span className="text-[#2C221E] text-right truncate max-w-[180px]">{event.venue}</span>
                    </div>
                  </div>

                  {/* Notification Simulation Notice */}
                  <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-left">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        <strong>Simulated Dispatch:</strong> In development mode, confirmation SMS and email notifications were simulated and appended to the audit ledger.
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col gap-2.5">
                    <Link
                      href="/connect/profile"
                      className="w-full py-2.5 bg-[#2C221E] text-white rounded-xl text-xs font-serif font-semibold hover:bg-[#3D302B] transition-colors text-center"
                    >
                      View Event ID Card & QR Pass
                    </Link>

                    <button
                      onClick={() => {
                        setCancelPhone(phone || "");
                        setCancelReason("");
                        setCancelError(null);
                        setIsCancelModalOpen(true);
                      }}
                      className="text-xs text-[#8B263E] hover:underline font-serif py-1"
                    >
                      Need to cancel or release your reservation?
                    </button>

                    <button
                      onClick={() => {
                        setRegisteredItem(null);
                        setName("");
                        setPhone("");
                        setEmail("");
                        setCity("");
                        setAttendeeCount(1);
                        setSpecialNeeds("");
                      }}
                      className="w-full py-2 bg-[#F6F2EA] text-[#5A453A] rounded-xl text-xs font-serif hover:bg-[#EBE3D3] transition-colors"
                    >
                      Register Another Attendee / Family
                    </button>
                  </div>
                </div>
              ) : (
                /* REGISTRATION FORM */
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="text-center mb-6">
                    <h3 className="font-serif text-xl font-bold text-[#2C221E]">Devotee Pre-Registration</h3>
                    <p className="text-xs text-[#705E51] mt-1">
                      {event.isFull
                        ? "This event has reached full capacity. Registrations are closed."
                        : "Registration is open to all sincere seekers."}
                    </p>
                  </div>

                  {formError && (
                    <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Participant Name */}
                  <div>
                    <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sundara Raman"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                    />
                  </div>

                  {/* Contact Phone */}
                  <div>
                    <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                      Mobile Number (WhatsApp preferred) *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                    />
                  </div>

                  {/* Contact Email */}
                  <div>
                    <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                      Email Address (Optional)
                    </label>
                    <input
                      type="email"
                      placeholder="devotee@gurusthan.org"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                    />
                  </div>

                  {/* City & Attendee Count (2 columns) */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                        City / Town
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Tiruvannamalai"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                        Attendees *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        required
                        value={attendeeCount}
                        onChange={(e) => setAttendeeCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                      />
                    </div>
                  </div>

                  {/* Special Needs / Seva Notes */}
                  <div>
                    <label className="block text-[11px] font-mono text-[#5A453A] uppercase tracking-wider mb-1">
                      Special Needs or Seva Interest (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Wheelchair assistance, dietary preferences, or interest in assisting volunteers..."
                      value={specialNeeds}
                      onChange={(e) => setSpecialNeeds(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting || event.isFull}
                    className="w-full py-3 px-4 bg-[#C5A059] text-white font-serif text-xs font-semibold rounded-xl hover:bg-[#B38E46] transition-all duration-200 flex items-center justify-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Confirming Registration...</span>
                      </>
                    ) : event.isFull ? (
                      <>
                        <Users className="w-4 h-4" />
                        <span>Event Full — Registration Closed</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Submit Registration</span>
                      </>
                    )}
                  </button>

                  <p className="text-[10px] text-center text-[#8C7A6B] leading-relaxed pt-1">
                    Free participation. No payment required.
                  </p>
                </form>
              )}

              {/* VOLUNTEER SEVA SIGNUP CARD */}
              <div className="mt-6 pt-5 border-t border-[#E8DFD1]">
                <h4 className="font-serif text-sm font-bold text-[#2C221E] flex items-center gap-1.5 mb-1">
                  <Heart className="w-4 h-4 text-[#C5A059]" /> Offer Volunteer Seva
                </h4>
                {volExisting ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                    <strong>Volunteer Signup Submitted ({volExisting.sevaArea})</strong>
                    <div className="text-[11px] mt-0.5">
                      Status: <span className="font-mono font-semibold">{volExisting.status}</span>
                      {volExisting.status === "ENROLLED" && " — awaiting Admin approval"}
                    </div>
                  </div>
                ) : !isLoggedIn ? (
                  <div className="p-3 bg-[#FAF8F5] border border-[#E8DFD1] rounded-xl text-xs text-[#6B5A4E] flex items-center justify-between gap-2">
                    <span>Sign in to Gurusthan Connect to volunteer for Seva.</span>
                    <Link
                      href="/connect"
                      className="px-3 py-1.5 bg-[#2C221E] text-white rounded-lg text-[11px] font-serif whitespace-nowrap"
                    >
                      Sign In
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleVolunteerSubmit} className="space-y-2.5 mt-2">
                    {volError && (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800">
                        {volError}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-mono text-[#5A453A] uppercase mb-1">Seva Role *</label>
                        <select
                          value={volSevaArea}
                          onChange={(e) => setVolSevaArea(e.target.value)}
                          className="w-full px-2.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-lg text-xs"
                        >
                          <option value="Annadanam">Annadanam Seva</option>
                          <option value="Meditation Hall">Meditation Hall</option>
                          <option value="Registration Desk">Registration & Welcome</option>
                          <option value="Crowd Guidance">Crowd & Girivalam Guidance</option>
                          <option value="Cleanliness & Setup">Cleanliness & Setup</option>
                          <option value="Medical & First Aid">Medical & First Aid</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono text-[#5A453A] uppercase mb-1">Availability</label>
                        <select
                          value={volAvailability}
                          onChange={(e) => setVolAvailability(e.target.value)}
                          className="w-full px-2.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-lg text-xs"
                        >
                          <option value="Full Day">Full Day</option>
                          <option value="Morning Shift">Morning Shift</option>
                          <option value="Afternoon / Evening">Afternoon / Evening</option>
                        </select>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={volNotes}
                      onChange={(e) => setVolNotes(e.target.value)}
                      placeholder="Optional experience or notes..."
                      className="w-full px-3 py-1.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-lg text-xs"
                    />
                    <button
                      type="submit"
                      disabled={volSubmitting}
                      className="w-full py-2 bg-[#2C221E] text-white rounded-xl text-xs font-serif font-semibold hover:bg-[#3F312B] disabled:opacity-50"
                    >
                      {volSubmitting ? "Submitting..." : "Apply as Volunteer"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CANCELLATION MODAL */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-[#D9CEBD] shadow-2xl relative">
            <h3 className="font-serif text-lg font-bold text-[#2C221E] mb-2">Cancel Registration</h3>
            <p className="text-xs text-[#6B5A4E] mb-4">
              To release your reserved seat for other devotees, please confirm your registered mobile number.
            </p>

            {cancelError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                {cancelError}
              </div>
            )}

            {cancelSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs text-emerald-800 space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
                <strong>Registration Successfully Cancelled.</strong>
                <p>Thank you for letting us know in advance.</p>
              </div>
            ) : (
              <form onSubmit={handleCancelRegistration} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">
                    Confirm Registered Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={cancelPhone}
                    onChange={(e) => setCancelPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">
                    Reason for Cancellation (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Travel plan changed"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(false)}
                    className="flex-1 py-2.5 bg-[#F6F2EA] text-[#5A453A] rounded-xl text-xs font-serif hover:bg-[#EBE3D3] transition-colors"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="submit"
                    disabled={cancelling}
                    className="flex-1 py-2.5 bg-rose-700 text-white rounded-xl text-xs font-serif hover:bg-rose-800 transition-colors disabled:opacity-50"
                  >
                    {cancelling ? "Cancelling..." : "Confirm Cancel"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
