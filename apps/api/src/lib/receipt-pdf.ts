export interface ReceiptPdfData {
  receiptNumber: string;
  issuedAt: string;
  donorName: string;
  donorPhone: string;
  donorEmail?: string | null;
  donorCityState?: string | null;
  maskedPan?: string | null;
  amountRupees: number;
  cause: string;
  paymentId?: string | null;
  orderId?: string | null;
  paymentMethod?: string | null;
  is80gCompliant: boolean;
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a clean, valid single-page PDF 1.4 receipt buffer with zero external dependencies.
 */
export function buildReceiptPdfBuffer(data: ReceiptPdfData): Buffer {
  const lines: Array<{ text: string; size: number; bold?: boolean; y: number }> = [
    { text: "GURUSTHAN ARUNACHALAM", size: 18, bold: true, y: 760 },
    { text: "A Vasudhaika Foundation Initiative (TODO-CONFIRM)", size: 10, y: 742 },
    { text: "Girivalam Road, Tiruvannamalai - 606601, Tamil Nadu, India", size: 9, y: 726 },
    { text: "Registration: TODO-CONFIRM  |  PAN: TODO-CONFIRM  |  Email: gurusthan.meditation@gmail.com", size: 8, y: 712 },
    { text: "--------------------------------------------------------------------------------", size: 10, y: 696 },
    { text: "OFFICIAL SEVA CONTRIBUTION RECEIPT", size: 14, bold: true, y: 672 },
    { text: `Receipt Number : ${data.receiptNumber}`, size: 10, bold: true, y: 644 },
    { text: `Issued Date    : ${data.issuedAt}`, size: 10, y: 626 },
    { text: "--------------------------------------------------------------------------------", size: 10, y: 608 },
    { text: "DONOR DETAILS", size: 11, bold: true, y: 586 },
    { text: `Donor Name     : ${data.donorName}`, size: 10, y: 566 },
    { text: `Mobile Number  : ${data.donorPhone}`, size: 10, y: 548 },
    { text: `Email Address  : ${data.donorEmail || "Not provided"}`, size: 10, y: 530 },
    { text: `Location       : ${data.donorCityState || "India"}`, size: 10, y: 512 },
    { text: `PAN (Masked)   : ${data.maskedPan || "Not provided"}`, size: 10, y: 494 },
    { text: "--------------------------------------------------------------------------------", size: 10, y: 474 },
    { text: "CONTRIBUTION DETAILS", size: 11, bold: true, y: 452 },
    { text: `Seva Cause     : ${data.cause}`, size: 10, y: 432 },
    { text: `Amount (INR)   : INR ${data.amountRupees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, size: 12, bold: true, y: 412 },
    { text: `Payment Mode   : ${data.paymentMethod || "Razorpay"}`, size: 10, y: 392 },
    { text: `Payment ID     : ${data.paymentId || "N/A"}`, size: 10, y: 374 },
    { text: `Order ID       : ${data.orderId || "N/A"}`, size: 10, y: 356 },
    { text: "--------------------------------------------------------------------------------", size: 10, y: 336 },
    { text: "STATUTORY DISCLOSURE", size: 10, bold: true, y: 316 },
    { text: "This receipt acknowledges a voluntary spiritual and charitable contribution.", size: 9, y: 298 },
    { text: "It is not a commercial purchase of goods or services.", size: 9, y: 284 },
    {
      text: data.is80gCompliant
        ? "Eligible for Section 80G deduction as per trust registration."
        : "80G Status: TODO-CONFIRM (Section 80G tax exemption is not claimed unless confirmed).",
      size: 9,
      y: 268,
    },
    { text: "This is a system-generated receipt and requires no physical signature.", size: 8, y: 120 },
  ];

  const streamOps = lines
    .map((l) => {
      const font = l.bold ? "/F2" : "/F1";
      return `BT ${font} ${l.size} Tf 50 ${l.y} Td (${escapePdfText(l.text)}) Tj ET`;
    })
    .join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamOps, "utf8")} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
