export interface PossessionCertificatePdfInput {
  certificateNumber: string;
  possessionCode: string;
  possessionDate: string;
  status: string;
  authority: string;
  projectName: string;
  projectCode: string;
  state: string;
  district: string;
  parcelCode: string;
  surveyNumber: string;
  locality: string;
  areaAcres: number;
  ownerName: string;
  recordedByName: string;
}

function pdfTextEscape(raw: string): string {
  const asciiSafe = raw
    .replace(/₹/g, 'INR ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  return `(${asciiSafe})`;
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an authoritative PDF 1.4 Certificate of Possession binary buffer
 * with exact xref byte offsets and built-in Helvetica / Courier fonts.
 */
export function generatePossessionCertificatePdf(data: PossessionCertificatePdfInput): Buffer {
  const formattedDate = new Date(data.possessionDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const ops: string[] = [];

  // Outer official double border (A4 595 x 842 pt)
  ops.push('0.05 0.18 0.18 RG');
  ops.push('2 w 28 28 539 786 re S');
  ops.push('0.4 w 36 36 523 770 re S');

  // Header banner
  ops.push('0.02 0.14 0.14 rg 36 720 523 86 re f');
  ops.push('0.67 1.00 0.01 rg 36 717 523 3 re f');

  ops.push('BT /F2 11 Tf 1 1 1 rg 54 782 Td ' + pdfTextEscape('GOVERNMENT OF INDIA - NATIONAL LAND ACQUISITION MANAGEMENT SYSTEM') + ' Tj ET');
  ops.push('BT /F2 18 Tf 0.67 1.00 0.01 rg 54 756 Td ' + pdfTextEscape('CERTIFICATE OF LAND POSSESSION') + ' Tj ET');
  ops.push('BT /F1 9.5 Tf 0.85 0.90 0.90 rg 54 736 Td ' + pdfTextEscape(`Statutory Handover Record under RFCTLARR Act, 2013  |  Cert No: ${data.certificateNumber}`) + ' Tj ET');

  // Record metadata table
  const rows: Array<[string, string]> = [
    ['Possession ID', `${data.possessionCode} (${data.status.toUpperCase()})`],
    ['Certificate No.', data.certificateNumber],
    ['Date of Possession', formattedDate],
    ['Project Name', `${data.projectName} (${data.projectCode})`],
    ['Location', `${data.locality}, Dist. ${data.district}, ${data.state}`],
    ['Parcel & Survey No.', `${data.parcelCode}  |  Survey ${data.surveyNumber}`],
    ['Acquired Area', `${data.areaAcres.toFixed(4)} Acres`],
    ['Original Landowner', data.ownerName],
    ['Receiving Authority', data.authority],
    ['Recorded By', data.recordedByName],
  ];

  let y = 682;
  for (let i = 0; i < rows.length; i++) {
    const [label, value] = rows[i];
    if (i % 2 === 0) {
      ops.push(`0.96 0.97 0.97 rg 52 ${y - 8} 491 26 re f`);
    }
    ops.push(`0.85 0.88 0.88 RG 0.4 w 52 ${y - 8} m 543 ${y - 8} l S`);
    ops.push(`BT /F3 9.5 Tf 0.35 0.40 0.42 rg 62 ${y} Td ${pdfTextEscape(label.toUpperCase())} Tj ET`);
    ops.push(`BT /F2 10.5 Tf 0.05 0.14 0.14 rg 215 ${y} Td ${pdfTextEscape(value.slice(0, 56))} Tj ET`);
    y -= 28;
  }

  // Statutory declaration box
  const boxTop = y - 16;
  const declaration =
    'This certifies that lawful physical and title possession of the land parcel described above has been formally handed over to the designated acquiring authority free from encumbrances pursuant to the Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and Resettlement Act, 2013.';
  const wrapped = wrapLines(declaration, 78);
  const boxHeight = 36 + wrapped.length * 15;
  const boxBottom = boxTop - boxHeight;

  ops.push(`0.94 0.99 0.96 rg 52 ${boxBottom} 491 ${boxHeight} re f`);
  ops.push(`0.10 0.55 0.40 RG 0.8 w 52 ${boxBottom} 491 ${boxHeight} re S`);
  ops.push(`BT /F2 10 Tf 0.04 0.25 0.20 rg 66 ${boxTop - 20} Td ${pdfTextEscape('STATUTORY CERTIFICATION')} Tj ET`);

  let ty = boxTop - 38;
  for (const line of wrapped) {
    ops.push(`BT /F1 9.5 Tf 0.10 0.18 0.18 rg 66 ${ty} Td ${pdfTextEscape(line)} Tj ET`);
    ty -= 15;
  }

  // Seal & signatures
  const sigY = 128;
  ops.push('0.78 0.28 0.15 RG 1.2 w 255 125 m 340 125 l 340 165 l 255 165 l 255 125 l S');
  ops.push('BT /F3 9 Tf 0.78 0.28 0.15 rg 269 148 Td ' + pdfTextEscape('VERIFIED') + ' Tj ET');
  ops.push('BT /F3 7.5 Tf 0.78 0.28 0.15 rg 263 134 Td ' + pdfTextEscape('NLAMS REGISTRY') + ' Tj ET');

  ops.push(`0.20 0.25 0.25 RG 0.8 w 58 ${sigY} m 218 ${sigY} l S`);
  ops.push(`0.20 0.25 0.25 RG 0.8 w 377 ${sigY} m 537 ${sigY} l S`);
  ops.push(`BT /F2 9.5 Tf 0.10 0.15 0.15 rg 58 ${sigY - 16} Td ${pdfTextEscape('Land Acquisition Officer')} Tj ET`);
  ops.push(`BT /F1 8.5 Tf 0.40 0.45 0.45 rg 58 ${sigY - 29} Td ${pdfTextEscape(`District Collectorate (${data.district})`)} Tj ET`);
  ops.push(`BT /F2 9.5 Tf 0.10 0.15 0.15 rg 377 ${sigY - 16} Td ${pdfTextEscape('Receiving Authority Signatory')} Tj ET`);
  ops.push(`BT /F1 8.5 Tf 0.40 0.45 0.45 rg 377 ${sigY - 29} Td ${pdfTextEscape(data.authority.slice(0, 34))} Tj ET`);

  ops.push(`BT /F3 8 Tf 0.45 0.50 0.50 rg 52 54 Td ${pdfTextEscape(`Generated by NLAMS Digital Ledger  |  Issued ${new Date().toISOString()}`)} Tj ET`);

  const contentStream = ops.join('\n') + '\n';
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
    `7 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'latin1')} >>\nstream\n${contentStream}endstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, 'latin1');
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, 'latin1');
}
