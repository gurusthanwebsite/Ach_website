import React from "react";
import { PageHero } from "@/components/shared/PageHero";
import { siteConfig } from "@/data/site";

export const metadata = {
  title: "Privacy Policy | Gurusthan Arunachalam",
  description:
    "Privacy Policy for Gurusthan Arunachalam and Vasudhaika Foundation covering devotee information, donation records, Razorpay payment processing, and grievance contact.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero
        badge="Statutory Policy"
        title="Privacy Policy"
        subtitle="Data Protection & Donor Privacy"
        description="How Gurusthan Arunachalam and Vasudhaika Foundation collect, use, and safeguard your personal and contribution information."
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
            <h2 className="text-xl font-serif text-spiritual-earth">1. Information We Collect</h2>
            <p>
              When you register on Gurusthan Connect, register for an event, volunteer for seva, or make a voluntary contribution, we collect only the information necessary to administer your participation and issue official receipts:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Identity & Contact Details:</strong> Full name, mobile phone number, email address (optional), city/town, state, postal code, and country.</li>
              <li><strong>Contribution & Compliance Details:</strong> Donation amount, selected seva cause, transaction reference, and—where voluntarily provided—PAN details (encrypted at rest using AES-256-GCM and masked in administrative views).</li>
              <li><strong>Technical & Session Logs:</strong> Basic server request logs (IP address, user agent, timestamps) for fraud prevention, OTP security, and audit integrity.</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">2. Payment Processing (Razorpay)</h2>
            <p>
              All online contributions are processed securely through <strong>Razorpay Software Private Limited</strong> over HTTPS. We do <strong>not</strong> store your credit/debit card numbers, CVV, net-banking credentials, or UPI PINs on Gurusthan servers. Razorpay handles all payment instrument data in accordance with PCI-DSS standards and its own privacy policy.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">3. Cookies & Session Security</h2>
            <p>
              We use strictly necessary HTTP-only, SameSite cookies solely to maintain authenticated devotee, leader, and administrator sessions and protect against Cross-Site Request Forgery (CSRF). We do not sell, rent, or trade personal data or use third-party advertising trackers.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">4. Data Retention & Statutory Records</h2>
            <p>
              Financial contribution records, receipts, and audit logs are retained in accordance with applicable Indian accounting, trust, and statutory compliance laws. Devotee profile preferences may be updated through Gurusthan Connect or by contacting us.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">5. Grievance & Privacy Contact</h2>
            <p>
              For questions, corrections, or privacy grievances regarding your data, please contact:
            </p>
            <div className="p-4 bg-spiritual-mist border border-spiritual-gold/25 rounded text-xs space-y-1">
              <p><strong>Organization:</strong> {siteConfig.legal.legalName}</p>
              <p><strong>Address:</strong> {siteConfig.legal.officialAddress}</p>
              <p><strong>Email:</strong> {siteConfig.legal.grievanceEmail}</p>
              <p><strong>Phone:</strong> {siteConfig.legal.officialPhone}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
