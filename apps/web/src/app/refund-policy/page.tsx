import React from "react";
import { PageHero } from "@/components/shared/PageHero";
import { siteConfig } from "@/data/site";

export const metadata = {
  title: "Refund & Cancellation Policy | Gurusthan Arunachalam",
  description:
    "Refund and Cancellation Policy for voluntary seva contributions made to Gurusthan Arunachalam and Vasudhaika Foundation.",
};

export default function RefundPolicyPage() {
  return (
    <>
      <PageHero
        badge="Statutory Policy"
        title="Refund & Cancellation Policy"
        subtitle="Voluntary Contributions & Erroneous Payments"
        description="Guidelines for handling duplicate, erroneous, or unauthorized contribution transactions."
        image="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=85"
      />

      <section className="py-20 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto bg-white border border-spiritual-gold/30 rounded-sm p-8 sm:p-12 shadow-sacred space-y-8 text-sm text-spiritual-earth/85 font-light leading-relaxed">
          <div className="border-b border-spiritual-sand/50 pb-4">
            <p className="text-xs font-mono uppercase tracking-wider text-spiritual-goldDark">
              Entity: {siteConfig.legal.legalName} • Effective Date: January 2025
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">1. General Non-Refundable Policy</h2>
            <p>
              Because contributions made through this website are voluntary charitable and spiritual seva offerings utilized for ongoing Annadanam, meditation sanctuary upkeep, and community service, <strong>donations are generally non-refundable</strong> once processed and receipted.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">2. Erroneous, Duplicate, or Technical Failure Payments</h2>
            <p>
              If a contribution was debited due to a technical error, duplicate transaction, or unintended amount, you may request a refund within <strong>7 days</strong> of the transaction date by emailing{" "}
              <a href={`mailto:${siteConfig.legal.officialEmail}`} className="text-spiritual-goldDark underline font-medium">
                {siteConfig.legal.officialEmail}
              </a>{" "}
              with the following details:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Donor full name and registered mobile number</li>
              <li>Date and exact amount of transaction (in INR)</li>
              <li>Razorpay Payment ID / Order ID or receipt number</li>
              <li>Brief reason for the refund request</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">3. Refund Processing Timeline</h2>
            <p>
              Upon verification by our finance team, approved refunds are initiated through Razorpay strictly back to the <strong>original source payment method</strong> (UPI, bank account, or card). Refunds typically reflect in your account within <strong>5–7 working days</strong>, depending on your bank or card issuer.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">4. Contact for Refund Support</h2>
            <div className="p-4 bg-spiritual-mist border border-spiritual-gold/25 rounded text-xs space-y-1">
              <p><strong>Email:</strong> {siteConfig.legal.officialEmail}</p>
              <p><strong>Phone:</strong> {siteConfig.legal.officialPhone}</p>
              <p><strong>Address:</strong> {siteConfig.legal.officialAddress}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
