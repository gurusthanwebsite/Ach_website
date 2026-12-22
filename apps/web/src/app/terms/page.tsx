import React from "react";
import { PageHero } from "@/components/shared/PageHero";
import { siteConfig } from "@/data/site";

export const metadata = {
  title: "Terms & Conditions | Gurusthan Arunachalam",
  description:
    "Terms and Conditions governing website usage, event registrations, and voluntary charitable/spiritual contributions to Gurusthan Arunachalam.",
};

export default function TermsPage() {
  return (
    <>
      <PageHero
        badge="Statutory Policy"
        title="Terms & Conditions"
        subtitle="Website Usage & Voluntary Contributions"
        description="Terms governing the use of the Gurusthan Arunachalam digital platform, event participation, and voluntary seva offerings."
        image="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=85"
      />

      <section className="py-20 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto bg-white border border-spiritual-gold/30 rounded-sm p-8 sm:p-12 shadow-sacred space-y-8 text-sm text-spiritual-earth/85 font-light leading-relaxed">
          <div className="border-b border-spiritual-sand/50 pb-4">
            <p className="text-xs font-mono uppercase tracking-wider text-spiritual-goldDark">
              Entity: {siteConfig.legal.legalName} • Registration: {siteConfig.legal.registrationNumber}
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">1. Nature of Contributions</h2>
            <p>
              All payments made on the Gurusthan Arunachalam website are <strong>voluntary spiritual and charitable contributions (Seva Offerings)</strong> supporting {siteConfig.legal.legalName}. Contributions are not a commercial purchase of goods or services.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">2. Utilization of Funds by Cause</h2>
            <p>
              Donors may select a specific seva cause (such as Annadanam / Guruprasadam, Girivalam Seva, Meditation Sanctuary, Temple Construction, or General Ashram Seva) prior to payment. Contributions are allocated to the selected cause; where an earmarked activity is fully funded or completed, funds may be applied toward aligned sanctuary seva activities in accordance with trust objectives.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">3. Receipts & Tax Exemption Disclosure</h2>
            <p>
              Official serial receipts are issued only after payment verification from Razorpay. Tax exemption status under Section 80G of the Income Tax Act, 1961 is: <strong>{siteConfig.legal.eightyGStatus}</strong>. Donors should rely solely on the statutory disclosures printed on their issued receipt.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">4. Event Registrations & Sanctuary Conduct</h2>
            <p>
              Participation in daily meditation sittings, retreats, and Guruprasadam is open to sincere seekers subject to capacity and sanctuary guidelines. Gurusthan reserves the right to reschedule or modify event timings when required.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-serif text-spiritual-earth">5. Governing Law & Jurisdiction</h2>
            <p>
              These Terms & Conditions are governed by the laws of <strong>India</strong>. Any disputes arising in connection with the use of this website or contributions shall be subject to the jurisdiction of the competent courts in Tamil Nadu, India.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
