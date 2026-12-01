import PDFDocument from 'pdfkit';

const COLORS = {
  navy: '#0f2744',
  slate: '#475569',
  muted: '#64748b',
  line: '#cbd5e1',
  background: '#f1f5f9',
  critical: '#b91c1c',
  high: '#c2410c',
  medium: '#b45309',
  low: '#15803d',
  needsReview: '#6d28d9',
  teal: '#0f766e',
};

const SEVERITY_COLORS = {
  critical: COLORS.critical,
  high: COLORS.high,
  medium: COLORS.medium,
  low: COLORS.low,
  needs_review: COLORS.needsReview,
};

const PAGE = {
  size: 'A4',
  margins: { top: 52, bottom: 62, left: 52, right: 52 },
};

/** pdfkit's built-in fonts are Latin-1; normalise typographic punctuation. */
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

function formatMoney(value, currency) {
  const amount = Number(value || 0);
  if (!amount) return 'Not stated';
  return `${currency || 'USD'} ${amount.toLocaleString('en-US')}`;
}

export function buildRiskReportPdf(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      ...PAGE,
      bufferPages: true,
      info: {
        Title: `Tender Risk Assessment - ${data.tender?.title || 'Tender'}`,
        Author: 'Tender Copilot',
        Subject: 'Automated tender risk assessment (not legal advice)',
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
      doc
        .strokeColor(COLORS.teal)
        .lineWidth(1.4)
        .moveTo(PAGE.margins.left, doc.y)
        .lineTo(PAGE.margins.left + 46, doc.y)
        .stroke();
      doc.moveDown(0.5);
    };

    const paragraph = (text, { size = 9.5, color = COLORS.slate, indent = 0 } = {}) => {
      const value = safeText(text);
      if (!value.trim()) return;
      doc
        .fillColor(color)
        .font('Helvetica')
        .fontSize(size)
        .text(value, PAGE.margins.left + indent, doc.y, { width: contentWidth - indent, align: 'left' });
      doc.moveDown(0.35);
    };

    const bullet = (text, color = COLORS.slate) => {
      const value = safeText(text);
      if (!value.trim()) return;
      doc.fillColor(color).font('Helvetica').fontSize(9.5);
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

    // ---------------------------------------------------------------- header
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9).text('TENDER COPILOT');
    doc.moveDown(0.15);
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5).text('AI TENDER RISK ASSESSMENT REPORT');
    doc.moveDown(0.8);

    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(19).text(safeText(data.tender?.title || 'Tender'));
    doc.moveDown(0.2);
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(9)
      .text(
        safeText(
          [
            data.tender?.referenceNumber ? `Reference ${data.tender.referenceNumber}` : '',
            data.tender?.buyer || '',
            `Version ${data.analysisVersion}`,
            `Generated ${formatDate(data.generatedAt)}`,
          ]
            .filter(Boolean)
            .join('  |  ')
        )
      );
    doc.moveDown(0.8);

    // Score panel
    const panelY = doc.y;
    doc.save();
    doc.roundedRect(PAGE.margins.left, panelY, contentWidth, 78, 6).fill(COLORS.background);
    doc.restore();
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7.5).text('OVERALL RISK SCORE', PAGE.margins.left + 16, panelY + 12);
    doc
      .fillColor(COLORS.navy)
      .font('Helvetica-Bold')
      .fontSize(30)
      .text(`${data.overall?.score ?? 0}`, PAGE.margins.left + 16, panelY + 24, { lineBreak: false });
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(9)
      .text('/ 100', PAGE.margins.left + 16 + doc.widthOfString(`${data.overall?.score ?? 0}`) + 4, panelY + 38, { lineBreak: false });

    const riskColor = SEVERITY_COLORS[data.overall?.level] || COLORS.low;
    badge(data.overall?.levelLabel || data.overall?.level || 'Low Risk', riskColor, PAGE.margins.left + 130, panelY + 16);

    const stats = data.statistics || {};
    const rightX = PAGE.margins.left + contentWidth - 190;
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5);
    doc.text(
      safeText(
        `Findings: ${data.assessment?.totalRisks ?? 0}   Critical: ${data.assessment?.criticalRisks ?? 0}   High: ${data.assessment?.highRisks ?? 0}`
      ),
      rightX,
      panelY + 20,
      { width: 174 }
    );
    doc.text(
      safeText(
        `Medium: ${data.assessment?.mediumRisks ?? 0}   Low: ${data.assessment?.lowRisks ?? 0}\nDocuments analysed: ${stats.documentsAnalysed ?? 0}`
      ),
      rightX,
      panelY + 36,
      { width: 174 }
    );
    doc.y = panelY + 90;

    // ------------------------------------------------------- executive summary
    heading('Executive summary');
    paragraph(data.executiveSummary || 'No executive summary was recorded for this assessment.');

    doc
      .fillColor(COLORS.slate)
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .text(safeText(data.disclaimer), PAGE.margins.left, doc.y, { width: contentWidth });
    doc.moveDown(0.6);

    // ------------------------------------------------------ category overview
    heading('Category scores');
    const tableX = PAGE.margins.left;
    const colWidths = [150, 70, 45, 60, contentWidth - 325];
    const colTitles = ['Category', 'Weight', 'Score', 'Level', 'Top finding'];
    ensure(26);
    let rowY = doc.y;
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8);
    let cellX = tableX;
    colTitles.forEach((title, index) => {
      doc.text(safeText(title), cellX, rowY, { width: colWidths[index], lineBreak: false });
      cellX += colWidths[index];
    });
    doc.moveDown(0.4);
    doc.strokeColor(COLORS.line).lineWidth(0.6).moveTo(tableX, doc.y).lineTo(tableX + contentWidth, doc.y).stroke();
    doc.moveDown(0.25);

    (data.categories || []).forEach((row) => {
      ensure(20);
      rowY = doc.y;
      cellX = tableX;
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(8.5).text(safeText(row.label || row.key), cellX, rowY, {
        width: colWidths[0],
        lineBreak: false,
      });
      cellX += colWidths[0];
      doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5).text(`${Math.round((row.weight || 0) * 100)}%`, cellX, rowY, { width: colWidths[1], lineBreak: false });
      cellX += colWidths[1];
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').text(`${row.score ?? 0}`, cellX, rowY, { width: colWidths[2], lineBreak: false });
      cellX += colWidths[2];
      doc
        .fillColor(SEVERITY_COLORS[row.level] || COLORS.low)
        .font('Helvetica')
        .fontSize(8.5)
        .text(safeText((row.level || '').toUpperCase()), cellX, rowY, { width: colWidths[3], lineBreak: false });
      cellX += colWidths[3];
      doc
        .fillColor(COLORS.slate)
        .font('Helvetica')
        .fontSize(8)
        .text(safeText(row.topRisk || `${row.riskCount || 0} finding(s)`), cellX, rowY + 1, {
          width: colWidths[4],
          lineBreak: false,
        });
      doc.moveDown(0.32);
    });

    // -------------------------------------------------------- risk findings
    heading('Risk findings');
    const sections = data.sections || [];
    if (!sections.length) {
      paragraph('No rule-backed risk condition was confirmed in the analysed text. Review the missing information section before treating this as a low-risk tender.');
    }

    sections.forEach((section) => {
      ensure(40);
      doc.moveDown(0.3);
      doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(10.5).text(safeText(section.label.toUpperCase()));
      doc.moveDown(0.3);

      section.risks.forEach((risk, index) => {
        ensure(190);
        const startY = doc.y;
        doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9.8).text(
          safeText(`${index + 1}. ${risk.title}`),
          PAGE.margins.left,
          startY,
          { width: contentWidth - 150 }
        );
        const badgeColor = SEVERITY_COLORS[risk.severity] || COLORS.low;
        badge(`${risk.severity} - ${risk.riskScore}`, badgeColor, PAGE.margins.left + contentWidth - 140, startY - 1);

        doc.moveDown(0.15);
        paragraph(risk.description, { size: 9 });

        if (risk.whyItMatters) {
          doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8).text('Why it matters');
          paragraph(risk.whyItMatters, { size: 9 });
        }
        if (risk.impact) {
          doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8).text('Business impact');
          paragraph(risk.impact, { size: 9 });
        }
        if (risk.mitigation) {
          doc.fillColor(COLORS.teal).font('Helvetica-Bold').fontSize(8).text('Recommended mitigation');
          paragraph(risk.mitigation, { size: 9 });
        }

        const sourceLabel = `${risk.sourceDocumentName || 'Document'}, page ${risk.sourcePage}`;
        doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8).text(`Source: ${safeText(sourceLabel)}`);
        doc.moveDown(0.1);
        const quoteY = doc.y;
        ensure(30);
        doc.save();
        doc.rect(PAGE.margins.left, quoteY, contentWidth, 2).fill(COLORS.line);
        doc.restore();
        doc.moveDown(0.2);
        doc
          .fillColor(COLORS.slate)
          .font('Helvetica-Oblique')
          .fontSize(8.5)
          .text(`"${safeText(risk.sourceText)}"`, PAGE.margins.left + 8, doc.y, {
            width: contentWidth - 16,
          });
        doc.moveDown(0.35);

        doc
          .fillColor(COLORS.muted)
          .font('Helvetica')
          .fontSize(7.5)
          .text(
            safeText(
              `Confidence ${Math.round((risk.confidence || 0) * 100)}%  |  Review status: ${(risk.reviewStatus || 'pending').replace('_', ' ')}  |  Source: ${risk.source || 'rules'}`
            )
          );
        doc.moveDown(0.5);
      });
    });

    // ------------------------------------------------------ missing information
    if ((data.missingInformation || []).length) {
      heading('Missing information');
      paragraph(
        'These topics could not be established from the analysed text. They are not counted as confirmed risks; they require clarification from the buyer.',
        { size: 9 }
      );
      data.missingInformation.forEach((item) => {
        ensure(26);
        doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9).text(safeText(item.title));
        paragraph(item.description || '', { size: 8.5 });
        if (item.suggestion) paragraph(`Action: ${item.suggestion}`, { size: 8.5, color: COLORS.teal });
      });
    }

    // ------------------------------------------------------ priority + actions
    if ((data.highPriorityConcerns || []).length) {
      heading('High-priority concerns');
      data.highPriorityConcerns.forEach((concern) => {
        ensure(24);
        bullet(
          `${concern.title} (${(concern.severity || '').toUpperCase()}, ${concern.riskScore}) - ${concern.sourceDocumentName || 'Document'} p. ${concern.sourcePage}`,
          COLORS.navy
        );
      });
    }

    if ((data.recommendedActions || []).length) {
      heading('Recommended actions');
      data.recommendedActions.forEach((action) => {
        ensure(22);
        bullet(`${action.action} [${action.priority}]`);
      });
    }

    // ---------------------------------------------------------------- sources
    if ((data.sources || []).length) {
      heading('Source references');
      data.sources.forEach((source) => {
        ensure(22);
        paragraph(
          `${source.documentName || 'Document'}, page ${source.page}${source.sectionTitle ? ` - ${source.sectionTitle}` : ''}`,
          { size: 8.5, color: COLORS.navy }
        );
      });
    }

    // ---------------------------------------------------------------- footer
    const range = doc.bufferedPageRange();
    const total = range.count;
    for (let index = range.start; index < range.start + total; index += 1) {
      doc.switchToPage(index);
      const footerY = doc.page.height - 38;
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(7.5)
        .text(
          safeText(
            `Tender Risk Assessment  |  ${data.tender?.title || 'Tender'}  |  Automated analysis, not legal advice`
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

export { safeText, formatDate, formatMoney };
