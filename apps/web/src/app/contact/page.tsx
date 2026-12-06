"use client";

import React, { useState } from "react";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { siteConfig } from "@/data/site";
import { MapPin, Phone, Mail, Compass, Clock, Send, AlertCircle, CheckCircle } from "lucide-react";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "Visiting Enquiry",
    message: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setFormData({
        name: "",
        email: "",
        phone: "",
        subject: "Visiting Enquiry",
        message: "",
      });
    }, 4000);
  };

  return (
    <>
      <PageHero
        badge="Connect in Peace"
        title="Contact Gurusthan Arunachalam"
        subtitle="Reach Our Seva Coordinators"
        description="Whether you have enquiries regarding daily pyramid sittings, upcoming silence retreats, or volunteer opportunities, our seva team is here to assist you."
        image="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=85"
      />

      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Column: Contact Details & Info (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <span className="text-xs uppercase tracking-[0.25em] text-spiritual-goldDark font-semibold">
                Direct Contact Information
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif text-spiritual-earth leading-tight">
                We Are Here to Welcome You
              </h2>
              <p className="text-sm text-spiritual-earth/80 font-light leading-relaxed">
                Gurusthan is open daily for meditation, Guruprasadam, and silent contemplation. Feel free to call or email our volunteers directly.
              </p>

              <div className="space-y-4 p-6 bg-spiritual-mist border border-spiritual-gold/25 rounded-sm text-sm text-spiritual-earth/85 font-light">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-spiritual-earth font-medium">Sanctuary Address:</strong>
                    <p className="leading-relaxed mt-0.5">{siteConfig.contact.address.full}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-spiritual-earth font-medium">Phone Numbers:</strong>
                    <div className="flex flex-wrap gap-x-4 mt-0.5">
                      {siteConfig.contact.phones.map((p) => (
                        <a
                          key={p.value}
                          href={`tel:${p.value}`}
                          className="hover:text-spiritual-goldDark font-mono transition-colors"
                        >
                          {p.display}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-spiritual-gold flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-spiritual-earth font-medium">Email Address:</strong>
                    <a
                      href={`mailto:${siteConfig.contact.email}`}
                      className="hover:text-spiritual-goldDark transition-colors block mt-0.5"
                    >
                      {siteConfig.contact.email}
                    </a>
                  </div>
                </div>
              </div>

              {/* Landmark Guidance */}
              <div className="p-6 bg-spiritual-charcoal text-spiritual-ivory rounded-sm border border-spiritual-gold/30">
                <h4 className="text-xs uppercase tracking-widest text-spiritual-gold font-semibold mb-2 flex items-center gap-2">
                  <Compass className="w-4 h-4" />
                  <span>Landmark Directions</span>
                </h4>
                <p className="text-xs text-spiritual-sand font-light leading-relaxed">
                  Located directly opposite Bhagavan Sri Ramana Maharshi Ashram on Girivalam Road, near Swarnabhoomi and Vanadurga Temple. Auto-rickshaws from Tiruvannamalai central bus station reach here in approx. 10 minutes.
                </p>
              </div>
            </div>

            {/* Right Column: Contact Form (7 cols) */}
            <div className="lg:col-span-7">
              <div className="bg-white p-8 sm:p-10 rounded-sm border border-spiritual-gold/35 shadow-sacred relative">
                {/* Demo Notice Banner */}
                <div className="flex items-start gap-2.5 p-3.5 bg-spiritual-sand/30 border border-spiritual-gold/30 rounded text-xs text-spiritual-earth mb-8">
                  <AlertCircle className="w-4 h-4 text-spiritual-saffron flex-shrink-0 mt-0.5" />
                  <p>
                    <strong>Reference Demo Form:</strong> Submissions in this preview mode do not transmit data to an external server. Please use our direct phone numbers for immediate inquiries.
                  </p>
                </div>

                <h3 className="text-2xl font-serif text-spiritual-earth mb-2">
                  Send a Message to Gurusthan
                </h3>
                <p className="text-xs text-spiritual-earth/70 font-light mb-6">
                  Fill in your details below and our volunteers will review your message.
                </p>

                {submitted ? (
                  <div className="p-8 bg-spiritual-forest/10 border border-spiritual-forest/30 rounded text-center space-y-3 animate-fade-in">
                    <div className="w-12 h-12 rounded-full bg-spiritual-forest text-spiritual-ivory flex items-center justify-center mx-auto">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <h4 className="text-xl font-serif text-spiritual-forest">Message Received</h4>
                    <p className="text-xs text-spiritual-earth/80 max-w-md mx-auto leading-relaxed">
                      Thank you for contacting Gurusthan Arunachalam. In the live website deployment, this enquiry will be delivered directly to our seva inbox.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Anand Kumar"
                        className="w-full px-4 py-2.5 text-sm bg-spiritual-ivory/60 border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full px-4 py-2.5 text-sm bg-spiritual-ivory/60 border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder="+91 98765 43210"
                          className="w-full px-4 py-2.5 text-sm bg-spiritual-ivory/60 border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                        Nature of Enquiry
                      </label>
                      <select
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="w-full px-4 py-2.5 text-sm bg-spiritual-ivory/60 border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold"
                      >
                        <option>General Visiting Enquiry</option>
                        <option>Pyramid Meditation Sittings</option>
                        <option>Upcoming Mouna Deeksha Retreat</option>
                        <option>Guruprasadam Annadanam Seva</option>
                        <option>Volunteer Opportunities</option>
                        <option>Other Enquiry</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-spiritual-goldDark font-semibold mb-1">
                        Your Message *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        placeholder="Please share your questions or visiting dates..."
                        className="w-full px-4 py-2.5 text-sm bg-spiritual-ivory/60 border border-spiritual-sand rounded-sm focus:outline-none focus:border-spiritual-gold resize-none"
                      />
                    </div>

                    <div className="pt-2">
                      <Button type="submit" variant="primary" size="md" className="w-full">
                        <Send className="w-4 h-4 mr-2" />
                        Send Demo Message
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
