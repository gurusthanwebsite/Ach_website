"use client";

import React, { useEffect } from "react";
import { X, AlertCircle } from "lucide-react";
import { Button } from "./Button";

interface DemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function DemoModal({ isOpen, onClose, title, subtitle, children }: DemoModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-spiritual-charcoal/80 backdrop-blur-sm animate-fade-in">
      <div
        className="relative w-full max-w-lg bg-spiritual-ivory border border-spiritual-gold/40 rounded-sm shadow-sacred-lg p-6 md:p-8 overflow-hidden max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-spiritual-earth/60 hover:text-spiritual-earth transition-colors p-1"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Demo Notice Banner */}
        <div className="flex items-start gap-3 p-3.5 bg-spiritual-sand/40 border border-spiritual-gold/30 rounded text-xs text-spiritual-earth mb-6">
          <AlertCircle className="w-4 h-4 text-spiritual-saffron flex-shrink-0 mt-0.5" />
          <p>
            <strong>Reference Demo Mode:</strong> This feature is for frontend evaluation. No official bookings or personal data are recorded on servers.
          </p>
        </div>

        {/* Header */}
        <div className="mb-6">
          {subtitle && (
            <p className="text-xs uppercase tracking-widest text-spiritual-goldDark font-medium mb-1">
              {subtitle}
            </p>
          )}
          <h3 className="text-2xl font-serif text-spiritual-earth">{title}</h3>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 text-sm text-spiritual-earth/80 font-light leading-relaxed">
          {children || (
            <>
              <p>
                Gurusthan Arunachalam invites seekers into an atmosphere of stillness, meditation, and pure vegetarian food service (Guruprasadam).
              </p>
              <p>
                To enquire about confirmed program schedules, volunteer opportunities, or visiting details, kindly contact our coordinators directly via phone or email:
              </p>
              <div className="p-4 bg-white/60 border border-spiritual-gold/20 rounded text-xs space-y-1.5 font-sans font-medium text-spiritual-earth">
                <div>Phone: +91 91330 14014 / +91 91330 15015</div>
                <div>Email: gurusthan.meditation@gmail.com</div>
                <div>Location: Girivalam Road, Opp. Ramana Ashram, Tiruvannamalai</div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-8 pt-4 border-t border-spiritual-sand/40 flex justify-end">
          <Button variant="primary" size="sm" onClick={onClose}>
            Close Window
          </Button>
        </div>
      </div>
    </div>
  );
}
