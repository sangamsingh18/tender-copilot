import PDFDocument from 'pdfkit';
import { safeText } from './compliance-report.service.js';

const ACCENT = '#0f766e';
const NAVY = '#0f2744';
const SLATE = '#475569';
const MUTED = '#64748b';

const PAGE = {
  size: 'A4',
  margins: { top: 64, bottom: 64, left: 52, right: 52 },
};

const STATUS_LABELS = {
  verified: 'VERIFIED',
  partially_verified: 'PARTIAL',
  unverified: 'UNVERIFIED',
  missing_information: 'MISSING INFO',
};

function formatDate(value) {
  if (!value) return 'Not stated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function cleanInline(text) {
  return safeText(String(text || ''))
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`(.+?)`/g, '$1');
}

function money(value, currency) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return `${number.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency || ''}`.trim();
}

/** Minimal Markdown renderer for generated section text. */
function renderMarkdown(doc, markdown, { width, bottomLimit }) {
  const lines = String(markdown || '').split('\n');
  const ensure = (height) => {
    if (doc.y + height > bottomLimit) doc.addPage();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line) {
      doc.moveDown(0.3);
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        const cells = lines[index]
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cleanInline(cell));
        if (!cells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s/g, '')))) {
          rows.push(cells);
        }
        index += 1;
      }
      index -= 1;
      ensure(24);
      rows.slice(0, 40).forEach((cells, rowIndex) => {
        ensure(16);
        doc.font(rowIndex === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor(
          rowIndex === 0 ? NAVY : SLATE
        );
        const cellWidth = width / Math.max(1, cells.length);
        const y = doc.y;
        cells.forEach((cell, cellIndex) => {
          doc.text(cell.slice(0, 180), PAGE.margins.left + cellIndex * cellWidth, y, {
            width: cellWidth - 6,
            lineBreak: true,
          });
        });
        doc.moveDown(0.25);
      });
      doc.moveDown(0.3);
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      ensure(28);
      doc.moveDown(level === 1 ? 0.6 : 0.35);
      doc
        .fillColor(level <= 2 ? NAVY : ACCENT)
        .font('Helvetica-Bold')
        .fontSize(level === 1 ? 13 : level === 2 ? 11 : 10)
        .text(cleanInline(heading[2]), PAGE.margins.left, doc.y, { width });
      doc.moveDown(0.3);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      ensure(16);
      doc.fillColor(SLATE).font('Helvetica').fontSize(9);
      const y = doc.y;
      doc.text('-', PAGE.margins.left + 4, y, { width: 10 });
      doc.text(cleanInline(line.replace(/^[-*]\s+/, '')), PAGE.margins.left + 16, y, {
        width: width - 16,
      });
      doc.moveDown(0.25);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      ensure(16);
      doc.fillColor(SLATE).font('Helvetica').fontSize(9).text(cleanInline(line), PAGE.margins.left + 10, doc.y, {
        width: width - 10,
      });
      doc.moveDown(0.25);
      continue;
    }
    ensure(18);
    doc.fillColor(SLATE).font('Helvetica').fontSize(9.4).text(cleanInline(line), PAGE.margins.left, doc.y, {
      width,
      align: 'left',
    });
    doc.moveDown(0.3);
  }
}

export function buildBidPdf(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      ...PAGE,
      bufferPages: true,
      info: {
        Title: `Tender Response - ${data.tender?.title || 'Tender'}`,
        Author: data.company?.legalName || data.company?.name || 'Tender Copilot',
        Subject: 'AI-assisted bid draft (not a submitted bid)',
      },
    });
    const buffers = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const contentWidth = doc.page.width - PAGE.margins.left - PAGE.margins.right;
    const bottomLimit = doc.page.height - PAGE.margins.bottom - 10;
    const companyName = data.company?.legalName || data.company?.name || '[COMPANY INFORMATION REQUIRED]';

    // Cover page
    doc.rect(0, 0, doc.page.width, 12).fill(ACCENT);
    doc.moveDown(4);
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(26).text('TENDER RESPONSE', {
      width: contentWidth,
    });
    doc.moveDown(0.2);
    doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(15).text(safeText(data.tender?.title || 'Tender'));
    doc.moveDown(0.6);
    doc.fillColor(SLATE).font('Helvetica').fontSize(10).text(
      safeText(
        [
          data.tender?.referenceNumber ? `Reference: ${data.tender.referenceNumber}` : '',
          data.tender?.buyer ? `Buyer: ${data.tender.buyer}` : '',
          `Submission deadline: ${formatDate(data.tender?.submissionDeadline)}`,
        ]
          .filter(Boolean)
          .join('\n')
      )
    );
    doc.moveDown(2);
    doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8).text('SUBMITTED BY');
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(14).text(safeText(companyName));
    if (data.company?.address) {
      doc.fillColor(SLATE).font('Helvetica').fontSize(9).text(safeText(data.company.address));
    }
    if (data.company?.registrationNumber) {
      doc.fillColor(SLATE).font('Helvetica').fontSize(9).text(`Registration: ${safeText(data.company.registrationNumber)}`);
    }
    doc.moveDown(2);
    const readiness = data.readiness || {};
    doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(10).text(
      safeText(`Bid version ${data.version}  |  Status: ${String(data.generation?.status || 'draft').replace(/_/g, ' ')}`)
    );
    doc.moveDown(0.3);
    doc.fillColor(SLATE).font('Helvetica').fontSize(9).text(
      safeText(`Readiness: ${readiness.label || 'Not assessed'} (${readiness.status || 'incomplete'})`)
    );
    (readiness.blockers || []).slice(0, 6).forEach((blocker) => {
      doc.fillColor('#b45309').font('Helvetica').fontSize(8.5).text(safeText(`- ${blocker}`), {
        width: contentWidth,
      });
    });
    doc.moveDown(2);
    doc.fillColor('#b91c1c').font('Helvetica-Bold').fontSize(9).text(
      'DRAFT - NOT SUBMITTED. This document is an AI-assisted draft and has not been sent to any tender authority.'
    );

    // Contents
    doc.addPage();
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(16).text('Contents');
    doc.moveDown(0.5);
    (data.sections || []).forEach((section, index) => {
      doc.fillColor(SLATE).font('Helvetica').fontSize(9.5).text(
        safeText(`${index + 1}. ${section.title}`),
        PAGE.margins.left,
        doc.y,
        { width: contentWidth }
      );
      doc.moveDown(0.2);
    });

    // Compliance snapshot
    doc.moveDown(0.8);
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(12).text('Compliance summary');
    doc.moveDown(0.3);
    const compliance = data.compliance || {};
    const totals = compliance.totals || {};
    doc.fillColor(SLATE).font('Helvetica').fontSize(9).text(
      safeText(
        compliance.overallCompliance === undefined
          ? 'No completed compliance assessment is linked to this bid.'
          : `Overall compliance: ${compliance.overallCompliance}%  |  Mandatory compliance: ${compliance.mandatoryCompliance}%  |  ` +
            `Eligibility: ${compliance.eligibility?.label || compliance.eligibility?.status || 'not assessed'}\n` +
            `Requirements: ${totals.total || 0}  Compliant: ${totals.compliant || 0}  Partial: ${totals.partiallyCompliant || 0}  ` +
            `Non-compliant: ${totals.nonCompliant || 0}  Not verifiable: ${totals.notVerifiable || 0}`
      ),
      { width: contentWidth }
    );

    // Sections
    (data.sections || []).forEach((section, index) => {
      doc.addPage();
      doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(8).text(
        `SECTION ${index + 1}  |  ${String(section.verificationStatus || 'unverified').replace(/_/g, ' ').toUpperCase()}`
      );
      doc.moveDown(0.15);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(15).text(safeText(section.title));
      doc.moveDown(0.15);
      doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(
        safeText(
          `Completeness ${section.completeness || 0}%  |  ${section.wordCount || 0} words  |  ` +
            `${(section.evidence || []).length} evidence reference(s)  |  ${section.manuallyEdited ? 'HUMAN-EDITED' : section.generatedBy === 'llm' ? 'AI-ASSISTED' : 'DETERMINISTIC DRAFT'}`
        )
      );
      doc.moveDown(0.4);
      renderMarkdown(doc, section.content, { width: contentWidth, bottomLimit });

      if ((section.missingInformation || []).length) {
        doc.moveDown(0.3);
        doc.fillColor('#b45309').font('Helvetica-Bold').fontSize(8.5).text('Missing information');
        (section.missingInformation || []).slice(0, 8).forEach((item) => {
          doc.fillColor('#b45309').font('Helvetica').fontSize(8).text(safeText(`- ${item}`), {
            width: contentWidth,
          });
        });
      }
    });

    // Financial proposal
    const financial = data.financial || {};
    if (financial.items?.length) {
      doc.addPage();
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(15).text('Financial Proposal');
      doc.moveDown(0.3);
      doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(
        safeText(
          `Currency ${financial.currency || ''}  |  Status: ${financial.status || 'draft'}  |  ` +
            (financial.status === 'confirmed'
              ? 'Values confirmed by the user.'
              : 'Estimated values, not yet confirmed by an authorised signatory.')
        )
      );
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(NAVY);
      const columns = [30, 200, 50, 45, 75, 75];
      const headers = ['#', 'Description', 'Qty', 'Unit', 'Unit price', 'Total'];
      let x = PAGE.margins.left;
      headers.forEach((header, index) => {
        doc.text(header, x, doc.y, { width: columns[index], lineBreak: false });
        x += columns[index];
      });
      doc.moveDown(0.35);
      (financial.items || []).slice(0, 100).forEach((item, index) => {
        if (doc.y > bottomLimit) doc.addPage();
        doc.font('Helvetica').fontSize(8).fillColor(SLATE);
        x = PAGE.margins.left;
        const y = doc.y;
        [String(index + 1), item.description, item.quantity, item.unit, item.unitPrice, item.total].forEach(
          (cell, cellIndex) => {
            doc.text(safeText(String(cell ?? '')).slice(0, 90), x, y, {
              width: columns[cellIndex] - 4,
            });
            x += columns[cellIndex];
          }
        );
        doc.moveDown(0.2);
      });
      doc.moveDown(0.5);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9).text(
        safeText(
          `Subtotal: ${money(financial.totals?.subtotalValue, financial.currency)}   ` +
            `Tax: ${money(financial.totals?.taxValue, financial.currency)}   ` +
            `Grand total: ${money(financial.totals?.grandTotalValue, financial.currency)}`
        )
      );
      doc.moveDown(0.3);
      doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(8).text(
        'This figure is a draft. No price has been submitted to any tender portal.'
      );
    }

    // Requirement compliance summary
    if ((data.requirementMapping || []).length) {
      doc.addPage();
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(15).text('Requirement Compliance Summary');
      doc.moveDown(0.4);
      (data.requirementMapping || []).slice(0, 120).forEach((row) => {
        if (doc.y > bottomLimit) doc.addPage();
        doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8.5).text(
          safeText(`${row.requirementId || ''}  ${row.title || ''}`),
          PAGE.margins.left,
          doc.y,
          { width: contentWidth - 90 }
        );
        doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(7.5).text(
          safeText(STATUS_LABELS[row.verificationStatus] || row.verificationStatus || ''),
          PAGE.margins.left + contentWidth - 86,
          doc.y - 10,
          { width: 86, align: 'right' }
        );
        doc.fillColor(SLATE).font('Helvetica').fontSize(7.8).text(
          safeText(`${row.sourceDocumentName || 'Tender'} p. ${row.sourcePage}  |  ${row.categoryLabel || row.category}`),
          { width: contentWidth }
        );
        doc.moveDown(0.25);
      });
    }

    // Evidence index
    const evidenceIndex = [];
    const seenEvidence = new Set();
    (data.sections || []).forEach((section) => {
      (section.evidence || []).forEach((item) => {
        const key = `${item.source}|${item.documentId}|${item.page}|${String(item.text).slice(0, 80)}`;
        if (seenEvidence.has(key)) return;
        seenEvidence.add(key);
        evidenceIndex.push({ section: section.title, ...item });
      });
    });
    if (evidenceIndex.length) {
      doc.addPage();
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(15).text('Supporting Evidence Index');
      doc.moveDown(0.4);
      evidenceIndex.slice(0, 160).forEach((item) => {
        if (doc.y > bottomLimit) doc.addPage();
        const source =
          item.source === 'company-document'
            ? `${item.documentName || 'Company document'} p. ${item.page}`
            : item.source === 'company-profile'
              ? 'Company profile'
              : item.source === 'compliance'
                ? 'Compliance assessment'
                : item.source === 'risk'
                  ? 'Risk assessment'
                  : `${item.documentName || 'Tender'} p. ${item.page}`;
        doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(7.8).text(safeText(source));
        doc.fillColor(SLATE).font('Helvetica').fontSize(7.8).text(
          safeText(`"${String(item.text || '').slice(0, 300)}"  - ${item.section}`),
          { width: contentWidth }
        );
        doc.moveDown(0.25);
      });
    }

    if (data.summary) {
      doc.moveDown(0.6);
      doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(8).text(
        safeText(
          `Overall draft completeness: ${data.summary.overallCompleteness ?? 0}%  |  ` +
            `Evidence references: ${data.summary.evidenceCount ?? 0}  |  ` +
            `Placeholders outstanding: ${data.summary.placeholderCount ?? 0}`
        ),
        { width: contentWidth }
      );
    }

    // Header + footer on every page
    const range = doc.bufferedPageRange();
    const total = range.count;
    for (let index = range.start; index < range.start + total; index += 1) {
      doc.switchToPage(index);
      const headerY = 30;
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(7.5).text(
        safeText(companyName),
        PAGE.margins.left,
        headerY,
        { width: contentWidth - 160, lineBreak: false }
      );
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
        safeText(`Tender Response  |  ${data.tender?.referenceNumber || data.tender?.title || ''}`),
        PAGE.margins.left + contentWidth - 240,
        headerY,
        { width: 240, align: 'right', lineBreak: false }
      );
      doc.strokeColor('#e2e8f0').lineWidth(0.6)
        .moveTo(PAGE.margins.left, headerY + 12)
        .lineTo(PAGE.margins.left + contentWidth, headerY + 12)
        .stroke();

      const footerY = doc.page.height - 34;
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
        safeText('AI-assisted draft - not a submitted bid. Verify every figure and certificate before submission.'),
        PAGE.margins.left,
        footerY,
        { width: contentWidth - 70, lineBreak: false }
      );
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
        `Page ${index + 1} of ${total}`,
        PAGE.margins.left + contentWidth - 62,
        footerY,
        { width: 62, align: 'right', lineBreak: false }
      );
    }

    doc.end();
  });
}

// ---------------------------------------------------------------------------
// DOCX generation (no external dependency: a stored-entry OOXML package)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0 ^ -1;
  for (let index = 0; index < buffer.length; index += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buffer[index]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

function dosDateTime(date = new Date()) {
  const time =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((Math.floor(date.getSeconds() / 2)) & 0x1f);
  const day =
    (((date.getFullYear() - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { time, day };
}

/** Builds a valid ZIP archive with stored (uncompressed) entries. */
export function buildZip(entries) {
  const { time, day } = dosDateTime();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

function runsXml(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g).filter((part) => part !== '');
  return parts
    .map((part) => {
      const bold = part.startsWith('**') && part.endsWith('**');
      const value = xmlEscape(bold ? part.slice(2, -2) : part);
      if (!value) return '';
      return `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${value}</w:t></w:r>`;
    })
    .join('');
}

function paragraphXml(text, { style = '', bold = false, color = '' } = {}) {
  const props = [
    style ? `<w:pStyle w:val="${style}"/>` : '',
    color ? `<w:color w:val="${color}"/>` : '',
    bold ? '<w:b/>' : '',
  ]
    .filter(Boolean)
    .join('');
  return `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ''}${runsXml(text)}</w:p>`;
}

function tableXml(rows) {
  if (!rows.length) return '';
  const columns = Math.max(...rows.map((row) => row.length));
  const cell = (value, header) =>
    `<w:tc><w:tcPr><w:tcW w:w="${Math.floor(9000 / columns)}" w:type="dxa"/></w:tcPr>` +
    `<w:p>${header ? '<w:pPr><w:pStyle w:val="TableHeader"/></w:pPr>' : ''}${runsXml(value || '')}</w:p></w:tc>`;
  const body = rows
    .map(
      (row, index) =>
        `<w:tr>${Array.from({ length: columns })
          .map((_, columnIndex) => cell(row[columnIndex] || '', index === 0))
          .join('')}</w:tr>`
    )
    .join('');
  return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr>${body}</w:tbl>`;
}

function markdownToWordXml(markdown) {
  const lines = String(markdown || '').split('\n');
  const output = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    if (line.startsWith('|')) {
      const rows = [];
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        const cells = lines[index]
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((value) => value.trim());
        if (!cells.every((value) => /^:?-{2,}:?$/.test(value.replace(/\s/g, '')))) rows.push(cells);
        index += 1;
      }
      index -= 1;
      output.push(tableXml(rows.slice(0, 60)));
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = Math.min(3, heading[1].length);
      output.push(paragraphXml(heading[2], { style: `Heading${level}` }));
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      output.push(paragraphXml(`• ${line.replace(/^[-*]\s+/, '')}`, { style: 'ListParagraph' }));
      continue;
    }
    output.push(paragraphXml(line));
  }
  return output.join('');
}

function headerFooterXml(text, { align = 'right' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:p><w:pPr><w:jc w:val="${align}"/></w:pPr><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>
</w:hdr>`;
}

function footerXml(text) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:p><w:pPr><w:jc w:val="center"/></w:pPr>
<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)} - Page </w:t></w:r>
<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>
<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve"> of </w:t></w:r>
<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>
</w:p></w:ftr>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="56"/><w:color w:val="0F2744"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:spacing w:before="320" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="0F2744"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:spacing w:before="240" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="0F766E"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:pPr><w:spacing w:before="200" w:after="60"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="334155"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TableHeader"><w:name w:val="Table Header"/><w:rPr><w:b/></w:rPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr></w:style>
</w:styles>`;

export function buildBidDocx(data) {
  const companyName = data.company?.legalName || data.company?.name || '[COMPANY INFORMATION REQUIRED]';
  const body = [];

  body.push(paragraphXml('TENDER RESPONSE', { style: 'Title' }));
  body.push(paragraphXml(data.tender?.title || 'Tender', { style: 'Heading1' }));
  body.push(
    paragraphXml(
      [
        data.tender?.referenceNumber ? `Reference: ${data.tender.referenceNumber}` : '',
        data.tender?.buyer ? `Buyer: ${data.tender.buyer}` : '',
        `Submission deadline: ${formatDate(data.tender?.submissionDeadline)}`,
      ]
        .filter(Boolean)
        .join('\n')
    )
  );
  body.push(paragraphXml(`Submitted by: ${companyName}`, { bold: true }));
  if (data.company?.address) body.push(paragraphXml(data.company.address));
  if (data.company?.registrationNumber) {
    body.push(paragraphXml(`Registration: ${data.company.registrationNumber}`));
  }
  body.push(
    paragraphXml(
      `Bid version ${data.version} | Status: ${String(data.generation?.status || 'draft').replace(/_/g, ' ')} | ` +
        `Readiness: ${data.readiness?.label || 'Not assessed'}`
    )
  );
  body.push(
    paragraphXml('DRAFT - NOT SUBMITTED. This document is an AI-assisted draft and has not been sent to any tender authority.', {
      bold: true,
      color: 'B91C1C',
    })
  );

  body.push(paragraphXml('Contents', { style: 'Heading1' }));
  (data.sections || []).forEach((section, index) => {
    body.push(paragraphXml(`${index + 1}. ${section.title}`));
  });

  const compliance = data.compliance || {};
  body.push(paragraphXml('Compliance summary', { style: 'Heading1' }));
  body.push(
    paragraphXml(
      compliance.overallCompliance === undefined
        ? 'No completed compliance assessment is linked to this bid.'
        : `Overall compliance ${compliance.overallCompliance}% | Mandatory compliance ${compliance.mandatoryCompliance}% | ` +
            `Eligibility ${compliance.eligibility?.label || compliance.eligibility?.status || 'not assessed'}`
    )
  );
  const totals = compliance.totals || {};
  body.push(
    paragraphXml(
      `Requirements ${totals.total || 0} | Compliant ${totals.compliant || 0} | Partial ${totals.partiallyCompliant || 0} | ` +
        `Non-compliant ${totals.nonCompliant || 0} | Not verifiable ${totals.notVerifiable || 0}`
    )
  );

  (data.sections || []).forEach((section, index) => {
    body.push(paragraphXml(`${index + 1}. ${section.title}`, { style: 'Heading1' }));
    body.push(
      paragraphXml(
        `Completeness ${section.completeness || 0}% | ${(section.evidence || []).length} evidence reference(s) | ` +
          `${section.manuallyEdited ? 'HUMAN-EDITED' : section.generatedBy === 'llm' ? 'AI-ASSISTED' : 'DETERMINISTIC DRAFT'}`,
        { color: '64748B' }
      )
    );
    body.push(markdownToWordXml(section.content));
    if ((section.missingInformation || []).length) {
      body.push(paragraphXml('Missing information', { style: 'Heading2' }));
      (section.missingInformation || []).slice(0, 10).forEach((item) => {
        body.push(paragraphXml(`• ${item}`, { style: 'ListParagraph', color: 'B45309' }));
      });
    }
  });

  const financial = data.financial || {};
  if (financial.items?.length) {
    body.push(paragraphXml('Financial Proposal', { style: 'Heading1' }));
    body.push(
      paragraphXml(
        `Currency ${financial.currency || ''} | Status: ${financial.status || 'draft'} | ` +
          (financial.status === 'confirmed'
            ? 'Values confirmed by the user.'
            : 'Estimated values, not yet confirmed by an authorised signatory.')
      )
    );
    body.push(
      tableXml([
        ['#', 'Description', 'Qty', 'Unit', 'Unit price', 'Tax', 'Total'],
        ...(financial.items || [])
          .slice(0, 100)
          .map((item, index) => [
            String(index + 1),
            item.description,
            item.quantity,
            item.unit,
            item.unitPrice,
            item.taxAmount,
            item.total,
          ]),
      ])
    );
    body.push(
      paragraphXml(
        `Subtotal ${money(financial.totals?.subtotalValue, financial.currency)} | Tax ${money(
          financial.totals?.taxValue,
          financial.currency
        )} | Grand total ${money(financial.totals?.grandTotalValue, financial.currency)}`
      )
    );
  }

  if ((data.requirementMapping || []).length) {
    body.push(paragraphXml('Requirement Compliance Summary', { style: 'Heading1' }));
    body.push(
      tableXml([
        ['Ref', 'Requirement', 'Priority', 'Section', 'Verification'],
        ...(data.requirementMapping || [])
          .slice(0, 120)
          .map((row) => [
            row.requirementId,
            row.title,
            row.priority,
            row.sectionKey,
            STATUS_LABELS[row.verificationStatus] || row.verificationStatus,
          ]),
      ])
    );
  }

  const evidence = [];
  const seen = new Set();
  (data.sections || []).forEach((section) => {
    (section.evidence || []).forEach((item) => {
      const key = `${item.source}|${item.documentId}|${item.page}|${String(item.text).slice(0, 60)}`;
      if (seen.has(key)) return;
      seen.add(key);
      evidence.push({ section: section.title, ...item });
    });
  });
  if (evidence.length) {
    body.push(paragraphXml('Supporting Evidence Index', { style: 'Heading1' }));
    evidence.slice(0, 160).forEach((item) => {
      const source =
        item.source === 'company-document'
          ? `${item.documentName || 'Company document'} p. ${item.page}`
          : item.source === 'company-profile'
            ? 'Company profile'
            : item.source === 'compliance'
              ? 'Compliance assessment'
              : item.source === 'risk'
                ? 'Risk assessment'
                : `${item.documentName || 'Tender'} p. ${item.page}`;
      body.push(paragraphXml(source, { bold: true, color: '0F766E' }));
      body.push(paragraphXml(`"${String(item.text || '').slice(0, 400)}" - ${item.section}`));
    });
  }

  body.push(
    paragraphXml(
      `Overall draft completeness ${data.summary?.overallCompleteness ?? 0}% | Evidence references ${
        data.summary?.evidenceCount ?? 0
      } | Placeholders outstanding ${data.summary?.placeholderCount ?? 0}`
    )
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${body.join('')}
<w:sectPr>
<w:headerReference w:type="default" r:id="rIdHeader"/>
<w:footerReference w:type="default" r:id="rIdFooter"/>
<w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="1134" w:right="1021" w:bottom="1134" w:left="1021" w:header="567" w:footer="567"/>
</w:sectPr>
</w:body>
</w:document>`;

  const headerText = `${companyName} | Tender Response | ${data.tender?.referenceNumber || data.tender?.title || ''}`;
  const footerText = 'AI-assisted draft - not a submitted bid. Verify every figure before submission.';

  return buildZip([
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      name: 'word/_rels/document.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`,
    },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: STYLES_XML },
    { name: 'word/header1.xml', data: headerFooterXml(headerText) },
    { name: 'word/footer1.xml', data: footerXml(footerText) },
  ]);
}

export function exportFilename(data, format) {
  const base = String(data.tender?.title || 'bid')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'bid';
  const suffix = data.sectionExport ? `-${data.sections?.[0]?.key || 'section'}` : '';
  return `tender-response-${base}${suffix}-v${data.version}.${format}`;
}
