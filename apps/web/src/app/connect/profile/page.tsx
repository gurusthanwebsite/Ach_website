"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HeartHandshake, ShieldCheck, Check, Sparkles, RefreshCw, AlertCircle, MapPin, LogOut, Edit3, UserCheck, Settings, Users } from "lucide-react";

interface SupporterInterest {
  id: string;
  interestId: string;
  category: {
    id: string;
    displayName: string;
    description: string | null;
  };
}

interface SupporterData {
  id: string;
  firstName: string;
  lastName: string | null;
  displayName: string;
  contactPhoneE164: string;
  contactEmail: string | null;
  city: string | null;
  stateProvince: string | null;
  country: string;
  postalCode: string | null;
  preferredLanguage: string;
  profileStatus: string;
  createdAt: string;
  interests: SupporterInterest[];
}

export default function SupporterProfilePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [supporter, setSupporter] = useState<SupporterData | null>(null);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [isEditing, setIsEditing] = useState(false);

  // Editable fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");

  // All interest categories for editing
  const [allCategories, setAllCategories] = useState<{ id: string; displayName: string; description: string | null }[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        // 1. Session check
        const sessionRes = await fetch("/api/auth/session");
        const sessionData = await sessionRes.json();

        if (!sessionData.authenticated) {
          router.push("/connect");
          return;
        }

        setUserRoles(sessionData.user?.roles || sessionData.session?.roles || []);

        // 2. Profile fetch
        const profRes = await fetch("/api/supporter/profile");
        const profData = await profRes.json();

        if (!profData.hasProfile) {
          router.push("/connect/register");
          return;
        }

        const s: SupporterData = profData.supporter;
        setSupporter(s);
        setFirstName(s.firstName);
        setLastName(s.lastName || "");
        setContactEmail(s.contactEmail || "");
        setCity(s.city || "");
        setStateProvince(s.stateProvince || "");
        setPostalCode(s.postalCode || "");
        setPreferredLanguage(s.preferredLanguage || "en");
        setSelectedInterests(s.interests.map((i) => i.interestId));

        // 3. Categories fetch
        const catRes = await fetch("/api/interests");
        const catData = await catRes.json();
        if (catData.success) {
          setAllCategories(catData.categories);
        }
      } catch {
        setError("Failed to load profile data.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [router]);

  const handleToggleInterest = (id: string) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supporter) return;

    setError(null);
    setSuccessMsg(null);
    setUpdating(true);

    try {
      const res = await fetch("/api/supporter/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supporterId: supporter.id,
          firstName: firstName.trim(),
          lastName: lastName.trim() || undefined,
          contactEmail: contactEmail.trim() || undefined,
          city: city.trim() || undefined,
          stateProvince: stateProvince.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          preferredLanguage,
          interests: selectedInterests,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to update profile.");
        setUpdating(false);
        return;
      }

      setSupporter(data.supporter);
      setSuccessMsg("Profile details and seva interests updated successfully.");
      setIsEditing(false);
    } catch {
      setError("Failed to save changes. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/connect");
    } catch {
      router.push("/connect");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-spiritual-ivory pt-28 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6 animate-sanctuary-in">
          <div className="flex items-center justify-between border-b border-spiritual-sand/60 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full sanctuary-skeleton" />
              <div className="space-y-2">
                <div className="h-3 w-24 rounded sanctuary-skeleton" />
                <div className="h-6 w-48 rounded sanctuary-skeleton" />
              </div>
            </div>
            <div className="h-9 w-28 rounded sanctuary-skeleton" />
          </div>
          <div className="h-64 rounded-lg sanctuary-skeleton" />
          <div className="h-44 rounded-lg sanctuary-skeleton" />
        </div>
      </div>
    );
  }

  if (!supporter) return null;

  const isAdmin = userRoles.includes("ADMIN");
  const isLeader = userRoles.includes("LEAD");

  return (
    <div className="min-h-screen bg-spiritual-ivory text-spiritual-earth pt-28 pb-20 px-4 sm:px-6 lg:px-8 animate-sanctuary-in">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Top Bar with Logout & Role Portals */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-spiritual-sand/60 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-spiritual-mist border border-spiritual-gold/40 flex items-center justify-center text-spiritual-gold">
              <UserCheck className="w-6 h-6 text-spiritual-gold" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-sans tracking-widest-xl text-spiritual-goldDark block font-semibold">
                Devotee Profile
              </span>
              <h1 className="text-2xl font-serif text-spiritual-earth">
                {supporter.displayName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isLeader && (
              <Link
                href="/connect/leader"
                className="inline-flex items-center px-4 py-2 text-xs uppercase tracking-wider font-sans font-medium rounded bg-spiritual-mist text-spiritual-goldDark hover:bg-spiritual-gold hover:text-spiritual-charcoal border border-spiritual-gold/50 transition-all shadow-sm"
              >
                <Users className="w-3.5 h-3.5 mr-1.5" />
                Leader Panel
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/connect/admin"
                className="inline-flex items-center px-4 py-2 text-xs uppercase tracking-wider font-sans font-medium rounded bg-spiritual-mist text-spiritual-goldDark hover:bg-spiritual-gold hover:text-spiritual-charcoal border border-spiritual-gold/50 transition-all shadow-sm"
              >
                <Settings className="w-3.5 h-3.5 mr-1.5" />
                Admin Portal
              </Link>
            )}

            <button
              onClick={handleLogout}
              className="inline-flex items-center px-3.5 py-2 text-xs uppercase tracking-wider font-sans font-medium rounded border border-spiritual-sand hover:border-red-300 hover:text-red-700 hover:bg-red-50 text-spiritual-stone transition-all"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded text-red-800 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-4 bg-green-50 border border-green-200 rounded text-green-800 text-xs flex items-center gap-2.5">
            <Check className="w-4 h-4 text-green-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Role Quick Banner */}
        {(isAdmin || isLeader) && (
          <div className="p-5 rounded-md bg-spiritual-earth text-spiritual-ivory border border-spiritual-gold/40 shadow-sacred flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-widest text-spiritual-gold font-sans block mb-1">
                Authorized Role: {userRoles.join(", ")}
              </span>
              <h3 className="text-lg font-serif">
                {isAdmin ? "Sanctuary Administration & Directory" : "Leadership Network & Seva Coordination"}
              </h3>
              <p className="text-xs text-spiritual-sand/80 font-sans mt-0.5">
                {isAdmin
                  ? "Review sanctuary registrations, donations, leaders, and audit records."
                  : "Manage your assigned supporters, sub-leaders, volunteers, and seva tasks."}
              </p>
            </div>
            <Link
              href={isAdmin ? "/connect/admin" : "/connect/leader"}
              className="inline-flex items-center px-4 py-2 text-xs uppercase tracking-widest font-sans font-semibold rounded bg-spiritual-gold text-spiritual-charcoal hover:bg-spiritual-goldLight transition shadow-sm shrink-0"
            >
              {isAdmin ? "Open Admin Dashboard →" : "Open Leader Panel →"}
            </Link>
          </div>
        )}

        {/* Profile Card */}
        <div className="bg-white border border-spiritual-gold/25 rounded-md p-6 sm:p-8 shadow-sacred">
          <div className="flex items-center justify-between border-b border-spiritual-sand/40 pb-4 mb-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-spiritual-gold" />
              <h2 className="text-sm font-sans uppercase tracking-[0.16em] font-semibold text-spiritual-earth">
                Personal & Contact Information
              </h2>
            </div>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="inline-flex items-center text-xs font-sans font-medium text-spiritual-goldDark hover:text-spiritual-earth transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1" />
              {isEditing ? "Cancel Editing" : "Edit Profile"}
            </button>
          </div>

          {!isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Full Name
                </span>
                <span className="text-sm font-medium text-spiritual-earth mt-0.5 block">
                  {supporter.displayName}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Mobile Number
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm font-mono text-spiritual-earth">{supporter.contactPhoneE164}</span>
                  <span className="text-[10px] uppercase font-sans tracking-wider text-green-700 bg-green-100 px-1.5 py-0.5 rounded font-medium">
                    Verified
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Email Address
                </span>
                <span className="text-sm text-spiritual-earth mt-0.5 block">
                  {supporter.contactEmail || "Not specified"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Location
                </span>
                <span className="text-sm text-spiritual-earth mt-0.5 block">
                  {[supporter.city, supporter.stateProvince, supporter.country].filter(Boolean).join(", ") || "India"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Postal Code
                </span>
                <span className="text-sm text-spiritual-earth mt-0.5 block font-mono">
                  {supporter.postalCode || "—"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-wider font-sans text-spiritual-stone/70 block">
                  Preferred Language
                </span>
                <span className="text-sm text-spiritual-earth mt-0.5 block uppercase">
                  {supporter.preferredLanguage}
                </span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    State / Province
                  </label>
                  <input
                    type="text"
                    value={stateProvince}
                    onChange={(e) => setStateProvince(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none"
                  />
                </div>
              </div>

              {/* Seva Interests Editing */}
              <div className="pt-4 border-t border-spiritual-sand/40">
                <span className="block text-xs uppercase tracking-wider font-sans font-semibold text-spiritual-earth mb-3">
                  Seva & Spiritual Disciplines
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {allCategories.map((cat) => {
                    const isSelected = selectedInterests.includes(cat.id);
                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleToggleInterest(cat.id)}
                        className={`cursor-pointer p-3 rounded border text-xs flex items-center justify-between transition ${
                          isSelected
                            ? "border-spiritual-gold bg-spiritual-mist font-medium"
                            : "border-spiritual-sand/50 bg-white"
                        }`}
                      >
                        <span>{cat.displayName}</span>
                        {isSelected && <Check className="w-4 h-4 text-spiritual-gold" />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-xs font-sans uppercase tracking-wider text-spiritual-stone hover:text-spiritual-earth"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center px-5 py-2.5 text-xs font-sans uppercase tracking-wider font-semibold rounded bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-charcoal transition"
                >
                  {updating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin text-spiritual-gold" />
                      Saving...
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Active Seva Offerings Section */}
        {!isEditing && (
          <div className="bg-white border border-spiritual-gold/25 rounded-md p-6 sm:p-8 shadow-sacred">
            <div className="flex items-center gap-2 border-b border-spiritual-sand/40 pb-4 mb-6">
              <Sparkles className="w-5 h-5 text-spiritual-gold" />
              <h2 className="text-sm font-sans uppercase tracking-[0.16em] font-semibold text-spiritual-earth">
                Active Seva & Fellowship Commitments
              </h2>
            </div>

            {supporter.interests.length === 0 ? (
              <div className="text-center py-6 text-spiritual-stone/70 text-xs">
                No active seva interests selected yet. Click "Edit Profile" above to choose your seva pathways.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {supporter.interests.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded border border-spiritual-gold/30 bg-spiritual-mist/50"
                  >
                    <span className="text-xs font-semibold text-spiritual-earth block mb-1">
                      {item.category.displayName}
                    </span>
                    <span className="text-[11px] text-spiritual-stone/80 block leading-relaxed">
                      {item.category.description || "Active community seva offering."}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
