"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Phone, ShieldCheck, ArrowRight, Sparkles, CheckCircle2, AlertCircle, RefreshCw, HeartHandshake } from "lucide-react";

export default function ConnectLoginPage() {
  const router = useRouter();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sessionFlowId, setSessionFlowId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  // Check if session already exists and preserve ?ref= referral code
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get("ref")?.trim();
    if (refParam) {
      sessionStorage.setItem("gurusthan_leader_ref", refParam.toUpperCase());
    }
    async function checkExistingSession() {
      try {
        const res = await fetch("/api/auth/session?scope=user", { cache: "no-store" });
        const data = await res.json();
        if (data.authenticated) {
          if (data.hasSupporterProfile) {
            router.push("/connect/profile");
          } else {
            router.push("/connect/register");
          }
        }
      } catch {
        // Not authenticated
      }
    }
    checkExistingSession();
  }, [router]);

  // Cooldown countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setDevOtp(null);

    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    const phoneE164 = `+91${cleaned.slice(-10)}`;
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneE164 }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to request verification code.");
        setLoading(false);
        return;
      }

      setSessionFlowId(data.sessionFlowId);
      if (data.challengeId) setChallengeId(data.challengeId);
      setStep("otp");
      setCooldown(data.cooldownSeconds || 60);
      setSuccessMsg("Verification code sent to your mobile.");

      if (data.devOtp) {
        setDevOtp(data.devOtp);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (otp.trim().length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          sessionFlowId,
          otp: otp.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Invalid verification code.");
        setLoading(false);
        return;
      }

      // Check whether user already has an active profile
      const profRes = await fetch("/api/supporter/profile");
      const profData = await profRes.json();

      if (profData.hasProfile) {
        router.push("/connect/profile");
      } else {
        router.push("/connect/register");
      }
    } catch {
      setError("Verification failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-spiritual-ivory text-spiritual-earth flex flex-col justify-between pt-28 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto my-auto">
        {/* Sacred Header Card */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-spiritual-mist border border-spiritual-gold/40 text-spiritual-gold mb-4 shadow-sacred">
            <HeartHandshake className="w-8 h-8 text-spiritual-gold" />
          </div>
          <span className="text-[10px] uppercase font-sans tracking-widest-xl text-spiritual-goldDark block mb-2 font-medium">
            Vasudhaika Kutumbam
          </span>
          <h1 className="text-3xl font-serif tracking-wide text-spiritual-earth">
            Gurusthan <span className="text-spiritual-gold italic">Connect</span>
          </h1>
          <p className="mt-2 text-sm text-spiritual-stone/80 font-sans leading-relaxed">
            Welcome to the spiritual seva & devotee fellowship portal of ARC Gurusthan Arunachalam.
          </p>
        </div>

        {/* Auth Box */}
        <div className="bg-white/90 backdrop-blur-sm border border-spiritual-gold/25 rounded-md p-6 sm:p-8 shadow-sacred relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-spiritual-goldLight via-spiritual-gold to-spiritual-saffron" />

          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded text-red-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 bg-spiritual-mist border border-spiritual-gold/30 rounded text-spiritual-forest text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-spiritual-gold shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {devOtp && (
            <div className="mb-5 p-3 bg-amber-50 border border-amber-300 rounded text-amber-900 text-xs flex items-center justify-between">
              <div>
                <span className="font-semibold uppercase tracking-wider text-[10px] text-amber-800 block">Development Code:</span>
                <span className="font-mono text-base font-bold tracking-widest">{devOtp}</span>
              </div>
              <button
                type="button"
                onClick={() => setOtp(devOtp)}
                className="text-[11px] font-sans px-2.5 py-1 bg-amber-200 hover:bg-amber-300 rounded font-medium transition"
              >
                Auto-fill
              </button>
            </div>
          )}

          {step === "phone" ? (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <label className="block text-xs uppercase tracking-wider font-sans font-medium text-spiritual-stone/90 mb-2">
                  Mobile Number
                </label>
                <div className="flex rounded border border-spiritual-sand focus-within:border-spiritual-gold transition-colors overflow-hidden bg-spiritual-ivory/50">
                  <span className="inline-flex items-center px-3.5 bg-spiritual-mist border-r border-spiritual-sand text-xs font-mono text-spiritual-stone font-semibold">
                    +91
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98XXX XXXXX"
                    maxLength={14}
                    required
                    autoFocus
                    className="flex-1 px-3.5 py-3 text-sm font-sans bg-transparent focus:outline-none text-spiritual-earth placeholder:text-spiritual-stone/40"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-spiritual-stone/70 font-sans">
                  We will send a 6-digit sacred verification passcode via SMS.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center px-5 py-3 text-xs uppercase tracking-[0.2em] font-sans font-medium rounded bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-charcoal border border-spiritual-gold/40 hover:border-spiritual-gold transition-all duration-300 disabled:opacity-50 shadow-sm"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin text-spiritual-gold" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    <span>Continue with Mobile</span>
                    <ArrowRight className="w-4 h-4 ml-2 text-spiritual-goldLight" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs uppercase tracking-wider font-sans font-medium text-spiritual-stone/90">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("phone");
                      setOtp("");
                    }}
                    className="text-[11px] font-sans text-spiritual-goldDark hover:underline"
                  >
                    Change Number
                  </button>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="• • • • • •"
                    maxLength={6}
                    required
                    autoFocus
                    className="w-full px-4 py-3 text-center text-xl font-mono tracking-[0.5em] rounded border border-spiritual-sand focus:border-spiritual-gold bg-spiritual-ivory/50 focus:outline-none text-spiritual-earth"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full inline-flex items-center justify-center px-5 py-3 text-xs uppercase tracking-[0.2em] font-sans font-medium rounded bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-charcoal border border-spiritual-gold/40 hover:border-spiritual-gold transition-all duration-300 disabled:opacity-50 shadow-sm"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin text-spiritual-gold" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 mr-2 text-spiritual-goldLight" />
                    <span>Verify & Enter</span>
                  </>
                )}
              </button>

              <div className="text-center pt-2">
                {cooldown > 0 ? (
                  <span className="text-xs text-spiritual-stone/70 font-sans">
                    Resend code in <span className="font-mono font-medium text-spiritual-earth">{cooldown}s</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={loading}
                    className="text-xs text-spiritual-goldDark hover:text-spiritual-earth font-sans underline transition-colors"
                  >
                    Resend verification code
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="mt-8 pt-5 border-t border-spiritual-sand/40 text-center">
            <p className="text-[11px] text-spiritual-stone/70 font-sans leading-relaxed">
              By entering Gurusthan Connect, you align with the community guidelines and sacred seva initiatives of ARC Gurusthan.
            </p>
          </div>
        </div>

        {/* Back to Sanctuary */}
        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-xs font-sans text-spiritual-stone/80 hover:text-spiritual-goldDark transition-colors inline-flex items-center gap-1.5"
          >
            ← Return to Sanctuary Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
