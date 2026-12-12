"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Calendar, MapPin, Download, Printer, XCircle, CheckCircle2 } from "lucide-react";

export interface EventIdCardRegistration {
  id: string;
  registrationNumber: string;
  participantName: string;
  contactPhone: string;
  city: string | null;
  attendeeCount: number;
  status: string;
  checkedInAt: string | null;
  event: {
    id: string;
    slug: string;
    title: string;
    category: string;
    venue: string;
    startDate: string;
    endDate: string;
  };
  supporter?: {
    displayName: string;
    city: string | null;
    contactPhoneE164: string | null;
  } | null;
}

export function EventIdCard({
  reg,
  onCancel,
  cancellingId,
}: {
  reg: EventIdCardRegistration;
  onCancel?: (regNumber: string) => void;
  cancellingId?: string | null;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(reg.registrationNumber, {
      width: 220,
      margin: 1,
      color: { dark: "#231812", light: "#FAF7F2" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reg.registrationNumber]);

  const handleDownloadCard = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#FAF7F2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header band
    ctx.fillStyle = "#231812";
    ctx.fillRect(0, 0, canvas.width, 86);
    ctx.fillStyle = "#C5A15A";
    ctx.fillRect(0, 86, canvas.width, 4);

    ctx.fillStyle = "#FAF7F2";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText("GURUSTHAN ARUNACHALAM", 28, 40);
    ctx.fillStyle = "#DFD3C3";
    ctx.font = "13px sans-serif";
    ctx.fillText("DEVOTEE EVENT PASS • VASUDHAIKA FOUNDATION", 28, 64);

    // Details
    ctx.fillStyle = "#8B263E";
    ctx.font = "bold 14px monospace";
    ctx.fillText(reg.registrationNumber, 28, 128);

    ctx.fillStyle = "#231812";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText(reg.event.title.slice(0, 38), 28, 165);

    ctx.fillStyle = "#5A453A";
    ctx.font = "15px sans-serif";
    const dateStr = new Date(reg.event.startDate).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    ctx.fillText(`Date: ${dateStr}`, 28, 200);
    ctx.fillText(`Venue: ${reg.event.venue}`, 28, 226);

    ctx.fillStyle = "#231812";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(reg.participantName, 28, 280);
    ctx.fillStyle = "#5A453A";
    ctx.font = "15px sans-serif";
    ctx.fillText(`Phone: ${reg.contactPhone}`, 28, 308);
    ctx.fillText(
      `City: ${reg.city || reg.supporter?.city || "—"}   •   Attendees: ${reg.attendeeCount}`,
      28,
      334
    );

    ctx.fillStyle = reg.status === "ATTENDED" ? "#047857" : "#92400E";
    ctx.font = "bold 13px monospace";
    ctx.fillText(`STATUS: ${reg.status}`, 28, 376);

    if (qrDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(500, 125, 190, 190);
        ctx.strokeStyle = "#DFD3C3";
        ctx.strokeRect(500, 125, 190, 190);
        ctx.drawImage(img, 510, 135, 170, 170);
        ctx.fillStyle = "#6B5A4E";
        ctx.font = "11px monospace";
        ctx.fillText("SCAN AT CHECK-IN", 535, 336);

        const link = document.createElement("a");
        link.download = `${reg.registrationNumber}-event-pass.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      };
      img.src = qrDataUrl;
    }
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=760,height=520");
    if (!win) return;
    const dateStr = new Date(reg.event.startDate).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    win.document.write(`
      <html>
        <head><title>Event Pass - ${reg.registrationNumber}</title></head>
        <body style="font-family: Georgia, serif; padding: 24px; background: #FAF7F2; color: #231812;">
          <div style="border: 2px solid #C5A15A; border-radius: 14px; overflow: hidden; max-width: 640px; margin: auto; background: #fff;">
            <div style="background: #231812; color: #FAF7F2; padding: 16px 24px; border-bottom: 3px solid #C5A15A;">
              <div style="font-size: 18px; font-weight: bold;">GURUSTHAN ARUNACHALAM</div>
              <div style="font-size: 11px; color: #DFD3C3; letter-spacing: 1px;">DEVOTEE EVENT ID PASS</div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 24px; gap: 20px;">
              <div>
                <div style="font-family: monospace; color: #8B263E; font-weight: bold; font-size: 13px;">${reg.registrationNumber}</div>
                <h2 style="margin: 6px 0 10px; font-size: 20px;">${reg.event.title}</h2>
                <p style="font-size: 13px; margin: 4px 0; font-family: sans-serif;"><strong>Date:</strong> ${dateStr}</p>
                <p style="font-size: 13px; margin: 4px 0; font-family: sans-serif;"><strong>Venue:</strong> ${reg.event.venue}</p>
                <hr style="border: none; border-top: 1px solid #E5DFD3; margin: 12px 0;" />
                <p style="font-size: 15px; margin: 4px 0; font-family: sans-serif;"><strong>${reg.participantName}</strong></p>
                <p style="font-size: 13px; margin: 4px 0; font-family: sans-serif;">Phone: ${reg.contactPhone}</p>
                <p style="font-size: 13px; margin: 4px 0; font-family: sans-serif;">City: ${reg.city || reg.supporter?.city || "—"} • Attendees: ${reg.attendeeCount}</p>
              </div>
              <div style="text-align: center;">
                ${qrDataUrl ? `<img src="${qrDataUrl}" style="width: 150px; height: 150px; border: 1px solid #DFD3C3; border-radius: 8px;" />` : ""}
                <div style="font-family: monospace; font-size: 10px; color: #6B5A4E; margin-top: 4px;">SCAN AT CHECK-IN</div>
              </div>
            </div>
          </div>
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="bg-white border border-[#DFD3C3] rounded-xl overflow-hidden shadow-xs">
      <div className="bg-[#231812] px-4 py-2.5 border-b-2 border-[#C5A15A] flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C5A15A] block">
            Gurusthan Event ID Pass
          </span>
          <span className="font-mono text-xs text-white font-semibold">{reg.registrationNumber}</span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
            reg.status === "ATTENDED"
              ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
              : reg.status === "CANCELLED"
              ? "bg-rose-500/20 text-rose-200 border border-rose-400/40"
              : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
          }`}
        >
          {reg.status === "ATTENDED" ? "CHECKED IN" : reg.status}
        </span>
      </div>

      <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1">
          <h4 className="font-serif text-base font-bold text-[#231812]">{reg.event.title}</h4>
          <div className="text-xs text-[#6B5A4E] flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#C5A15A]" />
              {new Date(reg.event.startDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#C5A15A]" />
              {reg.event.venue}
            </span>
          </div>
          <div className="pt-2 border-t border-[#F0EAE1] text-xs text-[#231812] space-y-0.5">
            <div>
              <strong>{reg.participantName}</strong>{" "}
              {reg.attendeeCount > 1 && <span className="text-[#6B5A4E]">({reg.attendeeCount} attendees)</span>}
            </div>
            <div className="text-[#6B5A4E]">
              {reg.contactPhone} • {reg.city || reg.supporter?.city || "—"}
            </div>
            {reg.checkedInAt && (
              <div className="text-emerald-700 inline-flex items-center gap-1 text-[11px] font-medium pt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Checked in at {new Date(reg.checkedInAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 self-center sm:self-auto">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Pass ${reg.registrationNumber}`}
              className="w-28 h-28 rounded-lg border border-[#DFD3C3] bg-[#FAF7F2] p-1"
            />
          ) : (
            <div className="w-28 h-28 rounded-lg border border-[#DFD3C3] bg-[#FAF7F2] flex items-center justify-center text-[10px] text-[#806859]">
              QR...
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadCard}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#DFD3C3] rounded text-[11px] text-[#231812] hover:bg-[#F0EAE1]"
              title="Download Event Pass PNG"
            >
              <Download className="w-3 h-3" /> Download
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#DFD3C3] rounded text-[11px] text-[#231812] hover:bg-[#F0EAE1]"
              title="Print Event Pass"
            >
              <Printer className="w-3 h-3" /> Print
            </button>
          </div>
          {onCancel && reg.status === "CONFIRMED" && (
            <button
              type="button"
              disabled={cancellingId === reg.registrationNumber}
              onClick={() => onCancel(reg.registrationNumber)}
              className="inline-flex items-center gap-1 text-[11px] text-rose-700 hover:underline disabled:opacity-50"
            >
              <XCircle className="w-3 h-3" />
              {cancellingId === reg.registrationNumber ? "Cancelling..." : "Cancel Registration"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
