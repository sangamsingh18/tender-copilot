import { saveBlob } from '../mobile/download.js';

function escapeCell(value) {
  const raw = String(value ?? '');
  const text = typeof value === 'string' && /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Downloads a CSV file using the existing web/Android save adapter. */
export async function downloadCsv(filename, headers, rows) {
  const lines = [headers.map(escapeCell).join(','), ...rows.map((row) => row.map(escapeCell).join(','))];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  await saveBlob(blob, filename);
}

export async function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  await saveBlob(blob, filename);
}
