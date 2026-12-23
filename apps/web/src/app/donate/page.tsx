"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Heart,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Printer,
  ArrowRight,
  Sparkles,
  Phone,
  Mail,
  User,
  CreditCard,
  Building,
  Lock,
  Share2,
  HelpCircle,
  AlertCircle,
  Copy,
  Check
} from "lucide-react";
import { formatINR } from "@gurusthan/shared";

const SEVA_PURPOSES = [
  {
    id: "ANNADANAM",
    title: "Guruprasadam & Annadanam",
    desc: "Sacred noon and evening satvik meals served daily to sadhus, girivalam pilgrims, and devotees at Arunachala.",
    recommendedAmounts: [501, 1001, 2501, 5001, 11001],
    tag: "Most Sacred Daily Seva"
  },
  {
    id: "GIRIVALAM_SEVA",
    title: "Girivalam & Pilgrim Seva",
    desc: "Buttermilk, warm drinking water, first-aid, and resting shade support along the 14km sacred holy path.",
    recommendedAmounts: [500, 1000, 2500, 5000, 10000],
    tag: "Pournami & Pradosham Support"
  },
  {
    id: "MEDITATION_SANCTUARY",
    title: "Meditation Sanctuary & Pyramid",
    desc: "Upkeep of consecrated silent dhyana spaces, meditation mats, oil lamps, and anapanasati facilities.",
    recommendedAmounts: [1000, 2500, 5000, 10000, 25000],
    tag: "Spiritual Preservation"
  },
  {
    id: "TEMPLE_CONSTRUCTION",
    title: "Sacred Infrastructure & Sanctuaries",
    desc: "Construction and preservation of sanctums, water harvesting kunds, and permanent devotee shelters.",
    recommendedAmounts: [2500, 5000, 10000, 25000, 50000],
    tag: "Enduring Heritage"
  },
  {
    id: "GENERAL_DONATION",
    title: "General Ashram Seva (Sankalpa)",
    desc: "Unrestricted support utilized where the immediate spiritual or community need is greatest.",
    recommendedAmounts: [500, 1000, 2500, 5000, 10000],
    tag: "General Seva"
  }
];

function DonateContent() {
  const searchParams = useSearchParams();
  const urlRef = searchParams.get("ref") || "";

  const [selectedPurpose, setSelectedPurpose] = useState("ANNADANAM");
  const [amount, setAmount] = useState<number>(1001);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [donorType, setDonorType] = useState<"INDIVIDUAL" | "ORGANISATION" | "TRUST">("INDIVIDUAL");
  
  // Donor details
  const [legalName, setLegalName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pan, setPan] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");
  const [referralCode, setReferralCode] = useState(urlRef);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "NET_BANKING" | "DEBIT_CARD" | "CREDIT_CARD">("UPI");
  
  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [completedDonation, setCompletedDonation] = useState<{
    id: string;
    receiptNumber: string;
    paymentId: string;
    amountRupees: number;
    purpose: string;
    donorName: string;
    date: string;
    paymentMethod: string;
    status: string;
    is80gCompliant: boolean;
  } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (urlRef) {
      setReferralCode(urlRef);
    }
  }, [urlRef]);

  const activePurposeObj = SEVA_PURPOSES.find(p => p.id === selectedPurpose) || SEVA_PURPOSES[0];

  const handleSelectAmount = (val: number) => {
    setAmount(val);
    setCustomAmount("");
  };

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, "");
    setCustomAmount(raw);
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setAmount(parsed);
    }
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (!amount || amount < 10) {
      setError("Please specify a valid contribution amount of at least ₹10.");
      return;
    }
    if (!legalName.trim()) {
      setError("Please provide your legal full name for official receipt generation.");
      return;
    }
    if (!phone.trim() || phone.trim().length < 10) {
      setError("Please enter a valid contact mobile number.");
      return;
    }

    try {
      setSubmitting(true);
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Unable to load Razorpay Checkout. Please check your internet connection and try again.");
        setSubmitting(false);
        return;
      }

      const orderRes = await fetch("/api/donations/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          amountRupees: amount,
          purpose: selectedPurpose,
          donorType,
          legalName: legalName.trim(),
          contactPhone: phone.trim(),
          phone: phone.trim(),
          contactEmail: email.trim() || undefined,
          email: email.trim() || undefined,
          pan: pan.trim().toUpperCase() || undefined,
          addressStreet: address.trim() || undefined,
          addressLine1: address.trim() || undefined,
          city: city.trim() || undefined,
          stateCode: state.trim() || undefined,
          stateProvince: state.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          referralCode: referralCode.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        setError(orderData.error || "Unable to initiate contribution order. Please try again.");
        setSubmitting(false);
        return;
      }

      const RazorpayCtor = (window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => {
          open: () => void;
          on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
        };
      }).Razorpay;

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amountPaisa,
        currency: orderData.currency || "INR",
        name: "Gurusthan Arunachalam",
        description: `Voluntary Contribution: ${activePurposeObj.title}`,
        order_id: orderData.orderId,
        prefill: {
          name: legalName.trim(),
          contact: phone.trim(),
          email: email.trim() || undefined,
        },
        notes: {
          cause: selectedPurpose,
          donationId: orderData.donationId,
        },
        theme: {
          color: "#231812",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setInfoNotice("Checkout window was closed before completing payment. You can review your details and retry anytime.");
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/donations/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                donationId: orderData.donationId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              setError(verifyData.error || "Payment verification failed. Please contact support with your Payment ID.");
              setSubmitting(false);
              return;
            }

            setCompletedDonation({
              id: orderData.donationId,
              receiptNumber: verifyData.receiptNumber,
              paymentId: verifyData.paymentId,
              amountRupees: verifyData.amountRupees || amount,
              purpose: verifyData.purpose || selectedPurpose,
              donorName: legalName.trim(),
              date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
              paymentMethod: "RAZORPAY",
              status: "PAID",
              is80gCompliant: false,
            });
            setSubmitting(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          } catch {
            setError("Unable to verify payment signature. Please contact support.");
            setSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", async (resp) => {
        const desc = resp?.error?.description || "Payment was declined or failed.";
        await fetch(`/api/donations/${orderData.donationId}/failed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: desc }),
        }).catch(() => {});
        setError(`${desc} You may retry your contribution below.`);
        setSubmitting(false);
      });

      rzp.open();
    } catch {
      setError("A network error occurred while connecting to the payment gateway.");
      setSubmitting(false);
    }
  };

  const copyReferralShare = () => {
    if (typeof window !== "undefined") {
      const shareUrl = `${window.location.origin}/donate${referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ""}`;
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  if (completedDonation) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] text-[#231812] py-16 px-4 sm:px-6 lg:px-8 font-sans">
        <div className="max-w-2xl mx-auto bg-white border border-[#E5DECF] rounded-xl shadow-lg p-8 sm:p-10 relative overflow-hidden">
          {/* Spiritual watermark background accent */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#C5A15A]/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
          
          <div className="text-center pb-8 border-b border-[#EAE4D9]">
            <div className="w-16 h-16 bg-[#F3EDE2] text-[#947228] border border-[#C5A15A]/40 rounded-full flex items-center justify-center mx-auto mb-4 shadow-xs">
              <CheckCircle2 className="w-9 h-9 text-[#947228]" />
            </div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#947228] font-bold">
              Offerings Received with Reverence
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif text-[#231812] mt-1 font-normal">
              Namaste, {completedDonation.donorName}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5D4F] mt-2 max-w-md mx-auto leading-relaxed">
              Your sacred seva contribution of <span className="font-semibold text-[#231812]">{formatINR(completedDonation.amountRupees)}</span> has been recorded in the holy sanctuary ledger.
            </p>
          </div>

          {/* Receipt Summary Card */}
          <div className="my-8 bg-[#FAF7F2] border border-[#EAE2D5] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5DECF]">
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#8A7969] block">
                  Official Receipt Number
                </span>
                <span className="text-base font-mono font-bold text-[#231812]">
                  {completedDonation.receiptNumber}
                </span>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-medium border border-emerald-300">
                Settled / Verified
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[#8A7969] block">Seva Purpose:</span>
                <span className="font-medium text-[#231812]">{completedDonation.purpose.replace(/_/g, " ")}</span>
              </div>
              <div>
                <span className="text-[#8A7969] block">Date of Offering:</span>
                <span className="font-medium text-[#231812]">{completedDonation.date}</span>
              </div>
              <div>
                <span className="text-[#8A7969] block">Payment Channel:</span>
                <span className="font-medium text-[#231812]">Razorpay ({completedDonation.paymentId})</span>
              </div>
              <div>
                <span className="text-[#8A7969] block">Contribution Nature:</span>
                <span className="font-medium text-[#231812]">Voluntary Seva Contribution</span>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DECF] flex items-center justify-between">
              <span className="text-xs font-serif uppercase tracking-wider text-[#5A4B41]">Total Contribution</span>
              <span className="text-xl font-serif font-bold text-[#947228]">
                {formatINR(completedDonation.amountRupees)}
              </span>
            </div>
          </div>

          {/* Important Information Notice */}
          <div className="bg-[#FFFDF9] border border-[#C5A15A]/30 rounded-lg p-4 text-xs text-[#5A4B41] space-y-2 mb-8">
            <div className="flex items-center gap-2 font-semibold text-[#947228]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Immutable Ledger & Devotee Linking</span>
            </div>
            <p className="leading-relaxed">
              If you have registered for Gurusthan Connect with your mobile number, this offering will automatically reflect in your devotee dashboard under verified contributions.
            </p>
            <p className="text-[11px] text-[#8A7969] italic">
              Statutory Notice: This is a voluntary spiritual and charitable contribution, not a commercial product purchase. Section 80G Reg. No.: AADTV9497P25HY02 (Active till AY 2028-29).
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => window.print()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded text-xs font-sans tracking-wider uppercase bg-[#F3EDE2] text-[#231812] hover:bg-[#EADDC7] border border-[#C5A15A]/40 transition-colors"
            >
              <Printer className="w-4 h-4 text-[#947228]" />
              <span>Print Receipt</span>
            </button>
            <a
              href={`/api/donations/${completedDonation.id}/receipt/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded text-xs font-sans tracking-wider uppercase bg-[#231812] text-[#FAF7F2] hover:bg-[#3A281E] transition-colors"
            >
              <FileText className="w-4 h-4 text-[#C5A15A]" />
              <span>Download PDF (Signed-In)</span>
            </a>
            <button
              onClick={() => {
                setCompletedDonation(null);
                setAmount(1001);
                setLegalName("");
                setPhone("");
                setEmail("");
                setPan("");
                setNotes("");
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded text-xs font-sans tracking-wider uppercase bg-[#231812] text-[#FAF7F2] hover:bg-[#3D2C22] transition-colors"
            >
              <span>Make Another Offering</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/"
              className="text-xs font-sans text-[#947228] hover:text-[#5C4518] underline underline-offset-4"
            >
              Return to Gurusthan Arunachalam Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#231812] pt-28 pb-16 sm:pt-32 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto">
        {/* Header Hero Section */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3EDE2] border border-[#C5A15A]/40 text-[#947228] text-xs font-serif tracking-widest uppercase mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Arunachala Seva Samarpanam</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif text-[#231812] font-normal tracking-wide">
            Support the Sacred Sanctuary
          </h1>
          <p className="text-sm sm:text-base text-[#6E5D4F] mt-3 leading-relaxed">
            Your generous offerings sustain daily Annadanam for sadhus, nourish holy Girivalam pilgrims, and maintain consecrated silent meditation sanctuaries at the foot of Arunachala.
          </p>
        </div>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Details (8 cols) */}
          <div className="lg:col-span-8 bg-white border border-[#E5DECF] rounded-xl shadow-xs p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* 1. Purpose Selection */}
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-[#5A4B41] font-semibold mb-3">
                  1. Select Seva Cause
                </label>
                <div className="grid grid-cols-1 gap-2.5">
                  {SEVA_PURPOSES.map((p) => {
                    const isSelected = selectedPurpose === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPurpose(p.id)}
                        className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                          isSelected
                            ? "bg-[#FAF7F2] border-[#C5A15A] shadow-xs"
                            : "border-[#EAE4D9] hover:border-[#D6CAB7] hover:bg-[#FCFAF7]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected ? "border-[#947228] bg-[#947228]" : "border-[#C5A15A]"
                            }`}>
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                            <span className="text-sm font-serif font-medium text-[#231812]">
                              {p.title}
                            </span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#F3EDE2] text-[#947228] font-mono">
                            {p.tag}
                          </span>
                        </div>
                        <p className="text-xs text-[#7A695B] mt-1.5 ml-6.5 leading-relaxed">
                          {p.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Amount Selection */}
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-[#5A4B41] font-semibold mb-3">
                  2. Offering Amount (INR)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-3">
                  {activePurposeObj.recommendedAmounts.map((val) => {
                    const isSelected = amount === val && !customAmount;
                    return (
                      <button
                        type="button"
                        key={val}
                        onClick={() => handleSelectAmount(val)}
                        className={`py-2.5 px-3 rounded text-xs font-serif tracking-wider font-semibold border transition-all ${
                          isSelected
                            ? "bg-[#231812] text-[#FAF7F2] border-[#231812] shadow-xs"
                            : "bg-[#FAF7F2] text-[#5A4B41] border-[#E5DECF] hover:border-[#C5A15A]"
                        }`}
                      >
                        ₹{val.toLocaleString("en-IN")}
                      </button>
                    );
                  })}
                </div>

                <div className="relative mt-2">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-serif text-[#7A695B]">
                    ₹
                  </span>
                  <input
                    type="text"
                    value={customAmount}
                    onChange={handleCustomAmountChange}
                    placeholder="Enter custom offering amount"
                    className="w-full pl-8 pr-4 py-2.5 rounded border border-[#E5DECF] bg-white text-sm text-[#231812] placeholder-[#A89887] focus:outline-none focus:border-[#C5A15A] focus:ring-1 focus:ring-[#C5A15A]"
                  />
                </div>
              </div>

              {/* 3. Donor Identity */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-xs font-serif uppercase tracking-wider text-[#5A4B41] font-semibold">
                    3. Devotee / Donor Information
                  </label>
                  <div className="flex gap-2 text-xs">
                    {(["INDIVIDUAL", "ORGANISATION", "TRUST"] as const).map((type) => (
                      <button
                        type="button"
                        key={type}
                        onClick={() => setDonorType(type)}
                        className={`px-2.5 py-1 rounded text-[10px] uppercase font-mono tracking-wider transition-all ${
                          donorType === type
                            ? "bg-[#947228] text-white"
                            : "bg-[#F3EDE2] text-[#5A4B41] hover:bg-[#EAE2D5]"
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                      Full Legal Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#A89887]" />
                      <input
                        type="text"
                        required
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        placeholder="Name as registered on PAN / ID"
                        className="w-full pl-9 pr-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] focus:outline-none focus:border-[#C5A15A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                        Mobile Phone <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#A89887]" />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 XXXXX XXXXX"
                          className="w-full pl-9 pr-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] focus:outline-none focus:border-[#C5A15A]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                        Email Address (For receipt)
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#A89887]" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="devotee@example.com"
                          className="w-full pl-9 pr-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] focus:outline-none focus:border-[#C5A15A]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                        PAN Card Number (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={pan}
                        onChange={(e) => setPan(e.target.value.toUpperCase())}
                        placeholder="ABCDE1234F"
                        className="w-full px-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] uppercase font-mono focus:outline-none focus:border-[#C5A15A]"
                      />
                      <span className="text-[10px] text-[#8A7969] block mt-0.5">
                        Encrypted securely with AES-256 for statutory records.
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                        Leader Referral Code (Optional)
                      </label>
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="e.g. REF-LOHITH"
                        className="w-full px-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] uppercase font-mono focus:outline-none focus:border-[#C5A15A]"
                      />
                      <span className="text-[10px] text-[#8A7969] block mt-0.5">
                        Attributed to guide devotional outreach.
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#7A695B] mb-1">
                      Sankalpa / Seva Dedication Notes (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Special prayers, birth anniversary sankalpa, or remembrance of loved ones..."
                      className="w-full px-3 py-2 rounded border border-[#E5DECF] bg-white text-xs text-[#231812] focus:outline-none focus:border-[#C5A15A]"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Payment Gateway */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#EAE2D5] space-y-2">
                <div className="flex items-center gap-2 text-xs font-serif uppercase tracking-wider text-[#5A4B41] font-semibold">
                  <CreditCard className="w-4 h-4 text-[#947228]" />
                  <span>4. Secure Payment via Razorpay</span>
                </div>
                <p className="text-[11px] text-[#6E5D4F] leading-relaxed">
                  You will be redirected to Razorpay Checkout supporting UPI, Debit/Credit Cards, and Net Banking. Total payable: <strong className="text-[#231812]">₹{amount.toLocaleString("en-IN")}</strong> with zero hidden charges.
                </p>
                <p className="text-[11px] text-[#7A695B]">
                  All contributions are voluntary charitable seva offerings and not a commercial purchase of goods or services.
                </p>
              </div>

              {infoNotice && (
                <div className="p-3.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{infoNotice}</span>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 rounded-lg bg-[#231812] hover:bg-[#3A281E] text-[#FAF7F2] font-serif uppercase tracking-widest text-xs font-semibold shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <span>Opening Razorpay Checkout...</span>
                ) : (
                  <>
                    <Heart className="w-4 h-4 text-[#C5A15A]" />
                    <span>Proceed to Pay ₹{amount.toLocaleString("en-IN")}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Column: Seva Summary & Guidance (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Seva Offering Summary Card */}
            <div className="bg-[#FAF7F2] border border-[#E5DECF] rounded-xl p-5 shadow-xs">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#947228] font-bold block mb-1">
                Offering Summary
              </span>
              <div className="text-2xl font-serif font-bold text-[#231812] mb-3">
                ₹{amount.toLocaleString("en-IN")}
              </div>

              <div className="space-y-2.5 text-xs text-[#5A4B41] pt-3 border-t border-[#EAE4D9]">
                <div className="flex justify-between gap-4">
                  <span className="text-[#8A7969] shrink-0">Seva Purpose:</span>
                  <span className="font-medium text-[#231812] text-right">{activePurposeObj.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8A7969]">Donor Type:</span>
                  <span className="font-medium text-[#231812]">{donorType}</span>
                </div>
                {referralCode && (
                  <div className="flex justify-between">
                    <span className="text-[#8A7969]">Referral Code:</span>
                    <span className="font-mono font-medium text-[#947228]">{referralCode}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#EAE4D9]">
                <div className="flex items-center gap-2 text-[11px] text-[#6E5D4F]">
                  <Lock className="w-3.5 h-3.5 text-[#947228] shrink-0" />
                  <span>Processed securely via Razorpay • Zero hidden charges</span>
                </div>
              </div>
            </div>

            {/* Tax Exemption & Regulatory Notice */}
            <div className="bg-white border border-[#E5DECF] rounded-xl p-5 shadow-xs text-xs text-[#5A4B41] space-y-3">
              <div className="flex items-center gap-2 font-serif font-semibold text-[#231812]">
                <FileText className="w-4 h-4 text-[#947228]" />
                <span>Statutory & Receipt Policy</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#6E5D4F]">
                An official FY-wise serial receipt (<code className="font-mono text-[#947228]">GST/YYYY-YY/XXXX</code>) is issued only after Razorpay payment verification.
              </p>
              <div className="p-2.5 rounded bg-[#FAF7F2] border border-[#EAE2D5] text-[10.5px] text-[#7A695B] leading-normal">
                <strong>Contribution Notice:</strong> This is a voluntary charitable contribution, not a commercial purchase. 80G Reg. No.: AADTV9497P25HY02 (Active till AY 2028-29).
              </div>
            </div>

            {/* Share & Invite Devotees */}
            <div className="bg-white border border-[#E5DECF] rounded-xl p-5 shadow-xs text-xs text-[#5A4B41] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-serif font-semibold text-[#231812]">Share Seva Link</span>
                <Share2 className="w-4 h-4 text-[#947228]" />
              </div>
              <p className="text-[11px] text-[#6E5D4F]">
                Invite family and fellow sadhakas to participate in Arunachala Annadanam and temple seva.
              </p>
              <button
                type="button"
                onClick={copyReferralShare}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#F3EDE2] text-[#231812] hover:bg-[#EADDC7] border border-[#C5A15A]/40 text-xs transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#947228]" />
                    <span>Copy Page Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DonatePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center p-8">
        <div className="text-center font-serif text-[#947228] text-sm tracking-widest uppercase animate-pulse">
          Loading Sacred Seva Portal...
        </div>
      </div>
    }>
      <DonateContent />
    </Suspense>
  );
}
