import PDFDocument from 'pdfkit';

const COLORS = {
  navy: '#0f2744',
  slate: '#475569',
  muted: '#64748b',
  line: '#cbd5e1',
  background: '#f1f5f9',
  compliant: '#15803d',
  partial: '#b45309',
  nonCompliant: '#b91c1c',
  review: '#6d28d9',
  notVerifiable: '#475569',
  teal: '#0f766e',
};

const STATUS_COLORS = {
  compliant: COLORS.compliant,
  partially_compliant: COLORS.partial,
  non_compliant: COLORS.nonCompliant,
  needs_review: COLORS.review,
  not_verifiable: COLORS.notVerifiable,
};

const STATUS_SHORT = {
  compliant: 'COMPLIANT',
  partially_compliant: 'PARTIAL',
  non_compliant: 'NON-COMPLIANT',
  needs_review: 'NEEDS REVIEW',
  not_verifiable: 'NOT VERIFIABLE',
};

const PAGE = {
  size: 'A4',
  margins: { top: 52, bottom: 62, left: 46, right: 46 },
};

function safeText(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
    .replace(/[^\x09\x0a\x0d\x20-\xff]/g, '?');
}

function formatDate(value) {
  if (!value) return 'Not stated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not stated';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function buildComplianceReportPdf(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      ...PAGE,
      bufferPages: true,
      info: {
        Title: `Tender Compliance Assessment - ${data.tender?.title || 'Tender'}`,
        Author: 'Tender Copilot',
        Subject: 'Automated compliance matrix (not legal advice)',
      },
    });

    const buffers = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const contentWidth = doc.page.width - PAGE.margins.left - PAGE.margins.right;
    const bottomLimit = doc.page.height - PAGE.margins.bottom - 8;

    const ensure = (height) => {
      if (doc.y + height > bottomLimit) doc.addPage();
    };

    const heading = (label) => {
      ensure(34);
      doc.moveDown(0.6);
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(12).text(label.toUpperCase());
      doc.moveDown(0.25);
      doc.strokeColor(COLORS.teal).lineWidth(1.4)
        .moveTo(PAGE.margins.left, doc.y)
        .lineTo(PAGE.margins.left + 46, doc.y)
        .stroke();
      doc.moveDown(0.5);
    };

    const paragraph = (text, { size = 9.5, color = COLORS.slate, indent = 0 } = {}) => {
      const value = safeText(text);
      if (!value.trim()) return;
      doc.fillColor(color).font('Helvetica').fontSize(size).text(
        value,
        PAGE.margins.left + indent,
        doc.y,
        { width: contentWidth - indent, align: 'left' }
      );
      doc.moveDown(0.35);
    };

    const bullet = (text, color = COLORS.slate) => {
      const value = safeText(text);
      if (!value.trim()) return;
      ensure(20);
      doc.fillColor(color).font('Helvetica').fontSize(9);
      const startY = doc.y;
      doc.text('-', PAGE.margins.left + 4, startY, { width: 12 });
      doc.text(value, PAGE.margins.left + 18, startY, { width: contentWidth - 18 });
      doc.moveDown(0.3);
    };

    const badge = (label, color, x, y) => {
      const text = safeText(label).toUpperCase();
      doc.font('Helvetica-Bold').fontSize(7.5);
      const width = doc.widthOfString(text) + 14;
      doc.save();
      doc.roundedRect(x, y, width, 15, 3).fill(color);
      doc.fillColor('#ffffff').text(text, x + 7, y + 4, { lineBreak: false });
      doc.restore();
      return width;
    };

    // Header
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9).text('TENDER COPILOT');
    doc.moveDown(0.15);
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5)
      .text('AI TENDER COMPLIANCE MATRIX & ELIGIBILITY ASSESSMENT');
    doc.moveDown(0.8);

    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(19)
      .text(safeText(data.tender?.title || 'Tender'));
    doc.moveDown(0.2);
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text(
      safeText(
        [
          data.tender?.referenceNumber ? `Reference ${data.tender.referenceNumber}` : '',
          data.tender?.buyer || '',
          `Version ${data.analysisVersion}`,
          `Generated ${formatDate(data.generatedAt)}`,
        ].filter(Boolean).join('  |  ')
      )
    );
    doc.moveDown(0.8);

    const summary = data.summary || {};
    const totals = summary.totals || {};
    const panelY = doc.y;
    doc.save();
    doc.roundedRect(PAGE.margins.left, panelY, contentWidth, 96, 6).fill(COLORS.background);
    doc.restore();

    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7.5)
      .text('OVERALL COMPLIANCE', PAGE.margins.left + 16, panelY + 12);
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(28)
      .text(`${summary.overall?.score ?? 0}%`, PAGE.margins.left + 16, panelY + 24, { lineBreak: false });

    const eligible = summary.eligibility || {};
    badge(
      eligible.eligible ? 'ELIGIBLE' : safeText(eligible.label || 'NOT ELIGIBLE'),
      eligible.eligible ? COLORS.compliant : COLORS.review,
      PAGE.margins.left + 120,
      panelY + 18
    );

    const rightX = PAGE.margins.left + contentWidth - 210;
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5).text(
      safeText(
        `Mandatory compliance: ${summary.mandatoryScore ?? 0}%\n` +
        `Requirements: ${totals.total ?? 0}   Compliant: ${totals.compliant ?? 0}   Partial: ${totals.partiallyCompliant ?? 0}\n` +
        `Non-compliant: ${totals.nonCompliant ?? 0}   Not verifiable: ${totals.notVerifiable ?? 0}   Needs review: ${totals.needsReview ?? 0}`
      ),
      rightX,
      panelY + 20,
      { width: 194 }
    );
    doc.y = panelY + 108;

    heading('Executive summary');
    paragraph(data.executiveSummary || 'No executive summary was recorded.');
    doc.fillColor(COLORS.slate).font('Helvetica-Oblique').fontSize(8)
      .text(safeText(data.disclaimer), PAGE.margins.left, doc.y, { width: contentWidth });
    doc.moveDown(0.6);

    heading('Category breakdown');
    const tableX = PAGE.margins.left;
    const colWidths = [150, 50, 50, 60, contentWidth - 310];
    const headers = ['Category', 'Total', 'Mandatory', 'Score', 'Blocking'];
    ensure(24);
    let rowY = doc.y;
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8);
    let cellX = tableX;
    headers.forEach((title, index) => {
      doc.text(safeText(title), cellX, rowY, { width: colWidths[index], lineBreak: false });
      cellX += colWidths[index];
    });
    doc.moveDown(0.4);
    doc.strokeColor(COLORS.line).lineWidth(0.6)
      .moveTo(tableX, doc.y).lineTo(tableX + contentWidth, doc.y).stroke();
    doc.moveDown(0.25);

    for (const row of summary.categories || []) {
      ensure(20);
      rowY = doc.y;
      cellX = tableX;
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(8.5)
        .text(safeText(row.label || row.key), cellX, rowY, { width: colWidths[0], lineBreak: false });
      cellX += colWidths[0];
      doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5)
        .text(String(row.total ?? 0), cellX, rowY, { width: colWidths[1], lineBreak: false });
      cellX += colWidths[1];
      doc.text(String(row.mandatory ?? 0), cellX, rowY, { width: colWidths[2], lineBreak: false });
      cellX += colWidths[2];
      doc.fillColor(COLORS.navy).font('Helvetica-Bold')
        .text(`${row.score ?? 0}%`, cellX, rowY, { width: colWidths[3], lineBreak: false });
      cellX += colWidths[3];
      doc.fillColor(COLORS.slate).font('Helvetica')
        .text(`${row.blocking ?? 0}`, cellX, rowY, { width: colWidths[4], lineBreak: false });
      doc.moveDown(0.32);
    }

    heading('Compliance matrix');
    for (const section of data.sections || []) {
      ensure(36);
      doc.moveDown(0.3);
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(10.5)
        .text(safeText(section.label.toUpperCase()));
      doc.moveDown(0.3);

      section.requirements.forEach((requirement, index) => {
        ensure(175);
        const startY = doc.y;
        doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9.5).text(
          safeText(`${index + 1}. ${requirement.title}`),
          PAGE.margins.left,
          startY,
          { width: contentWidth - 110 }
        );
        badge(
          STATUS_SHORT[requirement.status] || requirement.status,
          STATUS_COLORS[requirement.status] || COLORS.notVerifiable,
          PAGE.margins.left + contentWidth - 98,
          startY - 1
        );

        doc.moveDown(0.15);
        doc.fillColor(COLORS.muted).font('Helvetica').fontSize(7.5).text(
          safeText(
            `${requirement.requirementId || ''}  |  ${requirement.categoryLabel || requirement.category}` +
            `  |  ${(requirement.priority || '').toUpperCase()}` +
            `  |  Confidence ${Math.round((requirement.confidence || 0) * 100)}%`
          )
        );
        paragraph(requirement.sourceText || requirement.description, { size: 8.8 });

        if (requirement.evaluationCriteria) {
          doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7.6).text('Evaluation criteria');
          paragraph(requirement.evaluationCriteria, { size: 8.4 });
        }
        paragraph(requirement.explanation || '', { size: 8.6, color: COLORS.navy });

        for (const item of (requirement.evidence || []).slice(0, 3)) {
          const source = item.source === 'bidder-profile'
            ? 'Bidder profile'
            : `${item.documentName || 'Document'} p. ${item.page}`;
          doc.fillColor(COLORS.teal).font('Helvetica-Bold').fontSize(7.6)
            .text(`Evidence - ${safeText(source)}`);
          paragraph(`"${item.text}"`, { size: 8.2 });
        }

        if ((requirement.missingEvidence || []).length) {
          doc.fillColor(COLORS.review).font('Helvetica-Bold').fontSize(7.6).text('Missing evidence');
          paragraph(requirement.missingEvidence.join('; '), { size: 8.2 });
        }
        if (requirement.recommendedAction) {
          doc.fillColor(COLORS.teal).font('Helvetica-Bold').fontSize(7.6).text('Recommended action');
          paragraph(requirement.recommendedAction, { size: 8.2 });
        }

        doc.fillColor(COLORS.muted).font('Helvetica').fontSize(7.4).text(
          safeText(
            `Source: ${requirement.sourceDocumentName || 'Document'}, page ${requirement.sourcePage}` +
            `  |  Reviewer: ${requirement.reviewerStatus || 'pending'}`
          )
        );
        doc.moveDown(0.5);
      });
    }

    if ((data.conflicts || []).length) {
      heading('Conflicting clauses flagged for review');
      for (const conflict of data.conflicts) {
        bullet(conflict.description || conflict.title || 'Conflicting clauses', COLORS.review);
      }
    }

    if ((data.recommendedActions || []).length) {
      heading('Recommended actions');
      for (const action of data.recommendedActions) {
        bullet(`${action.action} [${action.priority}]`);
      }
    }

    if ((data.sources || []).length) {
      heading('Source references');
      for (const source of data.sources) {
        paragraph(
          `${source.documentName || 'Document'}, page ${source.page}${source.section ? ` - ${source.section}` : ''}`,
          { size: 8.2, color: COLORS.navy }
        );
      }
    }

    const range = doc.bufferedPageRange();
    const total = range.count;
    for (let index = range.start; index < range.start + total; index += 1) {
      doc.switchToPage(index);
      const footerY = doc.page.height - 38;
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(7.5).text(
        safeText(
          `Tender Compliance Assessment  |  ${data.tender?.title || 'Tender'}  |  Automated analysis, not legal advice`
        ),
        PAGE.margins.left,
        footerY,
        { width: contentWidth - 70, lineBreak: false }
      );
      doc.text(`Page ${index + 1} of ${total}`, PAGE.margins.left + contentWidth - 62, footerY, {
        width: 62,
        align: 'right',
        lineBreak: false,
      });
    }

    doc.end();
  });
}

function csvCell(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildComplianceCsv(data) {
  const headers = [
    'Requirement ID',
    'Requirement',
    'Category',
    'Priority',
    'Mandatory / Optional',
    'Compliance Status',
    'Evidence Available',
    'Source Document',
    'Page Citation',
    'Confidence',
    'Recommended Action',
    'Reviewer Status',
    'AI Status',
    'Original Clause',
    'Evaluation Explanation',
    'Missing Evidence',
  ];
  const lines = [headers.map(csvCell).join(',')];
  for (const row of data.requirements || []) {
    lines.push(
      [
        row.requirementId,
        row.title,
        row.categoryLabel || row.category,
        row.priority,
        row.mandatory ? 'Mandatory' : 'Optional',
        row.statusLabel || row.status,
        (row.evidence || []).length ? 'Yes' : 'No',
        row.sourceDocumentName,
        `p. ${row.sourcePage}`,
        `${Math.round((row.confidence || 0) * 100)}%`,
        row.recommendedAction,
        row.reviewerStatus || 'pending',
        row.aiStatus,
        row.sourceText,
        row.explanation,
        (row.missingEvidence || []).join('; '),
      ].map(csvCell).join(',')
    );
  }
  return `\ufeff${lines.join('\r\n')}\r\n`;
}

export { safeText };
