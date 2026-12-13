"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HeartHandshake, Check, Sparkles, RefreshCw, AlertCircle, ShieldCheck, MapPin, Globe, BookOpen } from "lucide-react";

interface InterestCategory {
  id: string;
  displayName: string;
  description: string | null;
}

export default function SupporterRegisterPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [categories, setCategories] = useState<InterestCategory[]>([]);

  // Form Fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("India");
  const [postalCode, setPostalCode] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");

  // Interests & Consents
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [consentTerms, setConsentTerms] = useState(true);
  const [consentSevaUpdates, setConsentSevaUpdates] = useState(true);
  const [referralCode, setReferralCode] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRef = params.get("ref")?.trim().toUpperCase();
    const storedRef = sessionStorage.getItem("gurusthan_leader_ref")?.trim().toUpperCase();
    const resolvedRef = urlRef || storedRef || "";
    if (resolvedRef) {
      setReferralCode(resolvedRef);
      sessionStorage.setItem("gurusthan_leader_ref", resolvedRef);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        // 1. Check Session
        const sessionRes = await fetch("/api/auth/session?scope=user", { cache: "no-store" });
        const sessionData = await sessionRes.json();

        if (!sessionData.authenticated) {
          router.push("/connect");
          return;
        }

        if (sessionData.hasProfile || sessionData.hasSupporterProfile || sessionData.user?.hasProfile) {
          // Already registered
          router.push("/connect/profile");
          return;
        }

        const phone = sessionData.user?.phoneE164 || sessionData.session?.phoneE164 || "";
        setVerifiedPhone(phone);

        // 2. Fetch Interests
        const intRes = await fetch("/api/interests");
        const intData = await intRes.json();
        if (intData.success) {
          setCategories(intData.categories);
        }
      } catch {
        setError("Failed to initialize registration form.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  const toggleInterest = (id: string) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!verifiedPhone) {
      setError("Please verify a mobile number via OTP before registering.");
      return;
    }

    if (!firstName.trim()) {
      setError("Please provide your first name.");
      return;
    }

    if (!consentTerms) {
      setError("Please accept the community guidelines to proceed.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/supporter/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim() || undefined,
          displayName: displayName.trim() || undefined,
          contactEmail: contactEmail.trim() || undefined,
          city: city.trim() || undefined,
          stateProvince: stateProvince.trim() || undefined,
          country: country.trim() || "India",
          postalCode: postalCode.trim() || undefined,
          preferredLanguage,
          interests: selectedInterests,
          referralCode: referralCode || undefined,
          consents: [
            { purpose: "COMMUNITY_GUIDELINES", isGranted: consentTerms },
            { purpose: "SEVA_COMMUNICATIONS", isGranted: consentSevaUpdates },
          ],
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to register profile.");
        setSubmitting(false);
        return;
      }

      sessionStorage.removeItem("gurusthan_leader_ref");
      router.push("/connect/profile");
    } catch {
      setError("Submission failed. Please check connection.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-spiritual-ivory flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 text-spiritual-gold animate-spin mx-auto mb-3" />
          <p className="text-xs uppercase tracking-widest font-sans text-spiritual-stone">
            Preparing Registration...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-spiritual-ivory text-spiritual-earth pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-spiritual-mist border border-spiritual-gold/40 text-spiritual-gold mb-3 shadow-sacred">
            <HeartHandshake className="w-7 h-7 text-spiritual-gold" />
          </div>
          <span className="text-[10px] uppercase font-sans tracking-widest-xl text-spiritual-goldDark block mb-1 font-semibold">
            Gurusthan Connect
          </span>
          <h1 className="text-3xl font-serif text-spiritual-earth">
            Devotee & Supporter Registration
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-spiritual-stone/80 font-sans max-w-lg mx-auto">
            Join the sacred fellowship of ARC Gurusthan Arunachalam. Share your seva interests to receive guided opportunities.
          </p>
        </div>

        {referralCode && (
          <div className="mb-6 p-3.5 bg-amber-50/90 border border-spiritual-gold/40 rounded text-spiritual-earth text-xs flex items-center justify-between gap-2">
            <span>
              Invited via Leader Referral Code:{" "}
              <strong className="font-mono text-spiritual-goldDark">{referralCode}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setReferralCode("");
                sessionStorage.removeItem("gurusthan_leader_ref");
              }}
              className="text-[11px] underline text-spiritual-stone hover:text-spiritual-earth"
            >
              Clear
            </button>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded text-red-800 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8 bg-white border border-spiritual-gold/25 rounded-md p-6 sm:p-10 shadow-sacred">
          {/* Section 1: Identity */}
          <div>
            <h2 className="text-sm font-sans uppercase tracking-[0.18em] font-semibold text-spiritual-earth mb-4 flex items-center gap-2 border-b border-spiritual-sand/40 pb-2">
              <ShieldCheck className="w-4 h-4 text-spiritual-gold" />
              1. Devotee Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Anand"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Last Name / Surname
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Sharma"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Verified Mobile Number
                </label>
                {verifiedPhone ? (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded border border-spiritual-sand/60 bg-spiritual-mist/70 text-sm font-mono text-spiritual-stone">
                    <span className="truncate">{verifiedPhone}</span>
                    <span className="ml-auto inline-flex items-center text-[10px] font-sans uppercase tracking-wider text-green-700 bg-green-100/80 px-2 py-0.5 rounded font-medium shrink-0">
                      <Check className="w-3 h-3 mr-1" /> Verified
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/auth/logout", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ scope: "user" }),
                        });
                        router.push("/connect");
                      }}
                      className="text-[10px] font-sans uppercase tracking-wider text-spiritual-goldDark hover:underline font-semibold shrink-0 ml-1"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded border border-amber-300 bg-amber-50 text-xs text-amber-900">
                    <span>No mobile number verified in this session.</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/auth/logout", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ scope: "user" }),
                        });
                        router.push("/connect");
                      }}
                      className="px-2.5 py-1 rounded bg-[#231812] text-[#FBF8F3] text-[10px] uppercase tracking-wider font-semibold shrink-0"
                    >
                      Verify Mobile
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="devotee@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Location & Language */}
          <div>
            <h2 className="text-sm font-sans uppercase tracking-[0.18em] font-semibold text-spiritual-earth mb-4 flex items-center gap-2 border-b border-spiritual-sand/40 pb-2">
              <MapPin className="w-4 h-4 text-spiritual-gold" />
              2. Location & Language
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  City / Town
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Tiruvannamalai"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  State / Province
                </label>
                <input
                  type="text"
                  value={stateProvince}
                  onChange={(e) => setStateProvince(e.target.value)}
                  placeholder="e.g. Tamil Nadu"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Postal Code
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 606603"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Country
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="India"
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Preferred Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                >
                  <option value="en">English</option>
                  <option value="te">Telugu (తెలుగు)</option>
                  <option value="ta">Tamil (தமிழ்)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                  <option value="kn">Kannada (ಕನ್ನಡ)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Seva Interests */}
          <div>
            <h2 className="text-sm font-sans uppercase tracking-[0.18em] font-semibold text-spiritual-earth mb-2 flex items-center gap-2 border-b border-spiritual-sand/40 pb-2">
              <Sparkles className="w-4 h-4 text-spiritual-gold" />
              3. Seva & Spiritual Disciplines
            </h2>
            <p className="text-xs text-spiritual-stone/75 font-sans mb-4">
              Select any seva offerings you feel drawn to support or participate in.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {categories.map((cat) => {
                const isSelected = selectedInterests.includes(cat.id);
                return (
                  <div
                    key={cat.id}
                    onClick={() => toggleInterest(cat.id)}
                    className={`cursor-pointer p-4 rounded border transition-all duration-200 select-none ${
                      isSelected
                        ? "border-spiritual-gold bg-spiritual-mist/90 shadow-sm"
                        : "border-spiritual-sand/60 hover:border-spiritual-gold/50 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-5 h-5 mt-0.5 rounded flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? "bg-spiritual-gold text-white"
                            : "border border-spiritual-sand bg-spiritual-ivory"
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-spiritual-earth block">
                          {cat.displayName}
                        </span>
                        {cat.description && (
                          <span className="text-[11px] text-spiritual-stone/75 leading-relaxed block mt-1">
                            {cat.description}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Consent & Terms */}
          <div className="pt-2 border-t border-spiritual-sand/40 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentTerms}
                onChange={(e) => setConsentTerms(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-spiritual-sand text-spiritual-gold focus:ring-spiritual-gold"
              />
              <span className="text-xs text-spiritual-stone font-sans leading-relaxed">
                I agree to the community guidelines and privacy policy of ARC Gurusthan Arunachalam.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentSevaUpdates}
                onChange={(e) => setConsentSevaUpdates(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-spiritual-sand text-spiritual-gold focus:ring-spiritual-gold"
              />
              <span className="text-xs text-spiritual-stone font-sans leading-relaxed">
                I consent to receive occasional seva announcements, satsang schedules, and sanctuary updates via WhatsApp or SMS.
              </span>
            </label>
          </div>

          {/* Submit Action */}
          <div className="pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center px-6 py-3.5 text-xs uppercase tracking-[0.2em] font-sans font-semibold rounded bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-charcoal border border-spiritual-gold/50 hover:border-spiritual-gold transition-all duration-300 disabled:opacity-50 shadow-sacred"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin text-spiritual-gold" />
                  Recording Sacred Dedication...
                </>
              ) : (
                <span>Complete Registration</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
