"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HeartHandshake, Check, RefreshCw, AlertCircle, ShieldCheck, MapPin, Camera, Upload, Mic, Square, Trash2 } from "lucide-react";
import { uploadDevoteePhoto, uploadDevoteeAudio } from "@/lib/cloudinary";

const INTERESTED_IN_OPTIONS = [
  "Lead",
  "Support",
  "Volunteer",
  "Guruprasadham",
  "Mouna Dhyana Organizer",
  "Updates on Gurusthan",
] as const;

export default function SupporterRegisterPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifiedPhone, setVerifiedPhone] = useState("");

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("India");
  const [postalCode, setPostalCode] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [localAudioPreviewUrl, setLocalAudioPreviewUrl] = useState("");
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [interestedIn, setInterestedIn] = useState<string[]>(["Support"]);
  const [hasReferral, setHasReferral] = useState<"NO" | "YES">("NO");
  const [referralByName, setReferralByName] = useState("");
  const [referralByPhone, setReferralByPhone] = useState("");

  // Consents
  const [willingAnnaprasadam1L, setWillingAnnaprasadam1L] = useState(false);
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
      } catch {
        setError("Failed to initialize registration form.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const stopAudioRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecordingAudio(false);
  };

  const startAudioRecording = async () => {
    setAudioError(null);
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setAudioError("Microphone recording is not supported on this browser. You can upload an audio file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size === 0) return;

        const previewUrl = URL.createObjectURL(blob);
        setLocalAudioPreviewUrl(previewUrl);
        setUploadingAudio(true);
        try {
          const uploadedUrl = await uploadDevoteeAudio(blob, "voice-intro.webm");
          setAudioUrl(uploadedUrl);
        } catch (err) {
          setAudioError(err instanceof Error ? err.message : "Failed to upload audio.");
        } finally {
          setUploadingAudio(false);
        }
      };

      recorder.start();
      setRecordingAudio(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 59) {
            stopAudioRecording();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setAudioError("Microphone permission was denied. Please allow mic access or upload an audio file.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!verifiedPhone) {
      setError("Please verify a mobile number via OTP before registering.");
      return;
    }

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("Please provide your name.");
      return;
    }

    if (!sameWhatsapp && !whatsappPhone.trim()) {
      setError("Please enter your WhatsApp number or select 'Same as mobile number'.");
      return;
    }

    if (!consentTerms) {
      setError("Please accept the community guidelines to proceed.");
      return;
    }

    if (hasReferral === "YES" && (!referralByName.trim() || !referralByPhone.trim())) {
      setError("Please provide both the referral name and phone number.");
      return;
    }

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0];
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

    setSubmitting(true);

    try {
      const res = await fetch("/api/supporter/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          displayName: trimmedName,
          contactEmail: contactEmail.trim() || undefined,
          city: city.trim() || undefined,
          stateProvince: stateProvince.trim() || undefined,
          country: country.trim() || "India",
          postalCode: postalCode.trim() || undefined,
          preferredLanguage,
          photoUrl: photoUrl || undefined,
          audioUrl: audioUrl || undefined,
          whatsappPhoneE164: sameWhatsapp ? verifiedPhone : whatsappPhone.trim(),
          interestedIn,
          willingAnnaprasadam1L,
          referralByName: hasReferral === "YES" ? referralByName.trim() : undefined,
          referralByPhone: hasReferral === "YES" ? referralByPhone.trim() : undefined,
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
              {/* Required Devotee Photo Upload */}
              <div className="sm:col-span-2 p-4 rounded-md border border-spiritual-sand/70 bg-spiritual-ivory/40">
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-2">
                  Devotee Photo (Optional)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-20 h-20 rounded-full border-2 border-spiritual-gold/50 bg-spiritual-mist flex items-center justify-center overflow-hidden shrink-0">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Devotee preview" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-7 h-7 text-spiritual-goldDark/70" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded border border-spiritual-gold/60 bg-white hover:bg-spiritual-mist text-xs font-sans font-semibold uppercase tracking-wider text-spiritual-earth cursor-pointer transition-colors">
                        {uploadingPhoto ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-spiritual-goldDark" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-spiritual-goldDark" />
                        )}
                        <span>{uploadingPhoto ? "Uploading..." : photoUrl ? "Change Photo" : "Upload Photo"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingPhoto || submitting}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setPhotoError(null);
                            setError(null);
                            setUploadingPhoto(true);
                            try {
                              const uploadedUrl = await uploadDevoteePhoto(file);
                              setPhotoUrl(uploadedUrl);
                            } catch (err) {
                              setPhotoError(err instanceof Error ? err.message : "Failed to upload photo.");
                            } finally {
                              setUploadingPhoto(false);
                              e.target.value = "";
                            }
                          }}
                        />
                      </label>
                      {photoUrl && (
                        <span className="inline-flex items-center text-[11px] font-sans text-green-700 bg-green-100/80 px-2.5 py-1 rounded font-medium">
                          <Check className="w-3 h-3 mr-1" /> Uploaded
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-spiritual-stone/75">
                      Optional clear face photo (JPG, PNG, or WebP, max 2 MB). Used for your devotee profile and Event ID Card.
                    </p>
                    {photoError && (
                      <p className="text-xs text-red-700 font-medium">{photoError}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Optional Devotee Audio Introduction */}
              <div className="sm:col-span-2 p-4 rounded-md border border-spiritual-sand/70 bg-spiritual-ivory/40">
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-2">
                  Voice Introduction (Optional)
                </label>
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {!recordingAudio ? (
                      <button
                        type="button"
                        disabled={uploadingAudio || submitting}
                        onClick={startAudioRecording}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded border border-spiritual-gold/60 bg-white hover:bg-spiritual-mist text-xs font-sans font-semibold uppercase tracking-wider text-spiritual-earth transition-colors disabled:opacity-50"
                      >
                        <Mic className="w-3.5 h-3.5 text-spiritual-goldDark" />
                        <span>Record Voice</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopAudioRecording}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded border border-red-400 bg-red-50 hover:bg-red-100 text-xs font-sans font-semibold uppercase tracking-wider text-red-800 transition-colors"
                      >
                        <Square className="w-3.5 h-3.5 fill-red-600 text-red-600" />
                        <span>Stop Recording ({recordingSeconds}s / 60s)</span>
                      </button>
                    )}

                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded border border-spiritual-sand bg-white hover:bg-spiritual-mist text-xs font-sans font-semibold uppercase tracking-wider text-spiritual-stone cursor-pointer transition-colors">
                      {uploadingAudio ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-spiritual-goldDark" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-spiritual-goldDark" />
                      )}
                      <span>{uploadingAudio ? "Uploading..." : "Upload Audio File"}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        disabled={uploadingAudio || recordingAudio || submitting}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setAudioError(null);
                          setError(null);
                          setLocalAudioPreviewUrl(URL.createObjectURL(file));
                          setUploadingAudio(true);
                          try {
                            const uploadedUrl = await uploadDevoteeAudio(file, file.name);
                            setAudioUrl(uploadedUrl);
                          } catch (err) {
                            setAudioError(err instanceof Error ? err.message : "Failed to upload audio.");
                          } finally {
                            setUploadingAudio(false);
                            e.target.value = "";
                          }
                        }}
                      />
                    </label>

                    {audioUrl && (
                      <span className="inline-flex items-center text-[11px] font-sans text-green-700 bg-green-100/80 px-2.5 py-1 rounded font-medium">
                        <Check className="w-3 h-3 mr-1" /> Uploaded
                      </span>
                    )}

                    {(audioUrl || localAudioPreviewUrl) && !recordingAudio && (
                      <button
                        type="button"
                        onClick={() => {
                          setAudioUrl("");
                          setLocalAudioPreviewUrl("");
                          setAudioError(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clear
                      </button>
                    )}
                  </div>

                  {(audioUrl || localAudioPreviewUrl) && (
                    <audio controls src={audioUrl || localAudioPreviewUrl} className="w-full h-9 mt-1" />
                  )}

                  <p className="text-[11px] text-spiritual-stone/75">
                    Share a short voice note (up to 60 seconds / 5 MB) introducing yourself and how you wish to connect or serve.
                  </p>
                  {audioError && <p className="text-xs text-red-700 font-medium">{audioError}</p>}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Anand Sharma"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                  Phone Number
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

              <div className="sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-spiritual-earth">
                  <input
                    type="checkbox"
                    checked={sameWhatsapp}
                    onChange={(e) => setSameWhatsapp(e.target.checked)}
                    className="accent-spiritual-gold w-4 h-4 rounded"
                  />
                  <span>WhatsApp number is same as mobile number</span>
                </label>

                {!sameWhatsapp && (
                  <div className="mt-3 max-w-sm">
                    <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                      WhatsApp Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      required={!sameWhatsapp}
                      className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                    />
                  </div>
                )}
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
                  City / Town / Village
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
                  Postal Code (Optional)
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

              <div>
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

              <div className="sm:col-span-3">
                <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-2">
                  Interested In (Select one or more)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {INTERESTED_IN_OPTIONS.map((opt) => {
                    const checked = interestedIn.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded border text-sm cursor-pointer transition-colors ${
                          checked
                            ? "border-spiritual-gold bg-spiritual-mist/80 text-spiritual-earth font-medium"
                            : "border-spiritual-sand bg-spiritual-ivory/30 text-spiritual-stone hover:border-spiritual-gold/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setInterestedIn((prev) =>
                              prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
                            );
                          }}
                          className="accent-spiritual-gold w-4 h-4 rounded shrink-0"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Referral By Radio */}
            <div className="mt-5 pt-4 border-t border-spiritual-sand/40 space-y-3">
              <div className="flex items-center gap-4 text-sm text-spiritual-earth">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="referralBy"
                    value="YES"
                    checked={hasReferral === "YES"}
                    onClick={() => setHasReferral((prev) => (prev === "YES" ? "NO" : "YES"))}
                    onChange={() => {}}
                    className="h-4 w-4 text-spiritual-gold focus:ring-spiritual-gold"
                  />
                  <span className="text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90">
                    Referral By
                  </span>
                </label>
              </div>

              {hasReferral === "YES" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                      Referral Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={referralByName}
                      onChange={(e) => setReferralByName(e.target.value)}
                      placeholder="e.g. Sundara Raman"
                      required
                      className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-1.5">
                      Referral Phone Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={referralByPhone}
                      onChange={(e) => setReferralByPhone(e.target.value)}
                      placeholder="e.g. +91 XXXXX XXXXX"
                      required
                      className="w-full px-3.5 py-2.5 text-sm rounded border border-spiritual-sand focus:border-spiritual-gold focus:outline-none bg-spiritual-ivory/30"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: 1L Annaprasadam & Consent */}
          <div className="pt-2 border-t border-spiritual-sand/40 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded border border-spiritual-gold/40 bg-amber-50/60 hover:bg-amber-50 transition">
              <input
                type="checkbox"
                checked={willingAnnaprasadam1L}
                onChange={(e) => setWillingAnnaprasadam1L(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-spiritual-sand text-spiritual-gold focus:ring-spiritual-gold"
              />
              <span className="text-xs font-medium text-spiritual-earth font-sans leading-relaxed">
                I am willing to be a part of the mission to serve 1 Lakh Annaprasadam meals every month.
              </span>
            </label>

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
