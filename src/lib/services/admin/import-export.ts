'use client';

import {
  exportGuestsCSV,
  exportRSVPsCSV,
  importGuests,
  type ImportResult,
  type ImportRow,
} from '@/lib/firebase/commands';

export type AdminExportType = 'guests' | 'rsvps';

function downloadCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function parseCsvRecord(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentValue = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        currentValue += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      currentRow.push(currentValue);
      currentValue = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        index += 1;
      }
      currentRow.push(currentValue);
      if (currentRow.some((value) => value.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentValue = '';
      continue;
    }

    currentValue += char;
  }

  currentRow.push(currentValue);
  if (currentRow.some((value) => value.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export function parseGuestImportCsv(text: string): { headers: string[]; rows: ImportRow[] } {
  const records = parseCsvRecord(text);
  if (records.length < 2) {
    return { headers: [], rows: [] };
  }

  const headers = records[0].map((header) => header.trim().toLowerCase());
  const rows = records.slice(1).map((values) => {
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']));
    return {
      full_name: row.full_name || '',
      email: row.email || '',
    };
  });

  return { headers, rows };
}

export async function importGuestCsvFile(file: File): Promise<ImportResult> {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    throw new Error('Please upload a CSV file.');
  }

  const text = await file.text();
  const { headers, rows } = parseGuestImportCsv(text);

  if (!headers.includes('full_name') || !headers.includes('email')) {
    throw new Error('CSV must have columns: full_name, email');
  }

  return importGuests(rows);
}

export async function exportAdminCsv(type: AdminExportType): Promise<string> {
  const csv = type === 'guests' ? await exportGuestsCSV() : await exportRSVPsCSV();
  downloadCsv(csv, `tinds-${type}-${new Date().toISOString().slice(0, 10)}.csv`);

  return type === 'guests' ? 'Guest list downloaded.' : 'RSVP export downloaded.';
}
