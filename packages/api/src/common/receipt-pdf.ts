export interface BookingReceiptPdfData {
  bookingId: string;
  customerName: string;
  customerEmail: string;
  tourTitle: string;
  city: string;
  startDate: string;
  endDate: string;
  partySize: number;
  guideName: string;
  pickupLocation?: string | null;
  totalAmountFormatted: string;
  gateway: string;
  status: string;
  issuedAt?: string;
}

function escapePdfText(value: string): string {
  return String(value || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a valid, standards-compliant PDF 1.4 booking receipt/voucher
 * without external native/font dependencies.
 */
export function generateReceiptPdfBuffer(data: BookingReceiptPdfData): Buffer {
  const issued = data.issuedAt || new Date().toISOString().split('T')[0];
  const lines = [
    'DAASTAAN-E-PAKISTAN - OFFICIAL BOOKING VOUCHER & RECEIPT',
    '====================================================================',
    `Booking Reference : ${data.bookingId}`,
    `Issued Date       : ${issued}`,
    `Booking Status    : ${data.status}`,
    '',
    `Traveller         : ${data.customerName} (${data.customerEmail})`,
    `Experience        : ${data.tourTitle}`,
    `Destination       : ${data.city}, Pakistan`,
    `Schedule          : ${data.startDate}${data.endDate && data.endDate !== data.startDate ? ` to ${data.endDate}` : ''}`,
    `Party Size        : ${data.partySize} Guest(s)`,
    `Assigned Guide    : ${data.guideName}`,
    `Pickup Point      : ${data.pickupLocation || 'Designated City Rendezvous'}`,
    '',
    `Payment Method    : ${data.gateway}`,
    `Total Paid        : ${data.totalAmountFormatted}`,
    '',
    'UNIVERSAL SAFETY PROTOCOL',
    '3-Step Guide Check-In Active (Trip Start / Pickup Done / Trip Complete)',
    '24/7 Operations Hub: info@daastaanpakistan.com',
    'Department of Tourist Services License #DTS-PAK-2026',
  ];

  const streamOps: string[] = [
    'BT',
    '/F1 11 Tf',
    '50 750 Td',
    '16 TL',
  ];
  for (const line of lines) {
    streamOps.push(`(${escapePdfText(line)}) Tj T*`);
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
