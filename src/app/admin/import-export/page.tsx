'use client';

import { useRef, useState } from 'react';
import { importGuests, exportGuestsCSV, exportRSVPsCSV, type ImportResult, type ImportRow } from '@/lib/firebase/admin';

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseCSVRecord(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentValue = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        currentValue += '"';
        i += 1;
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
        i += 1;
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

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const records = parseCSVRecord(text);
  if (records.length < 2) return { headers: [], rows: [] };

  const headers = records[0].map((header) => header.trim().toLowerCase());
  const rows = records.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
  );

  return { headers, rows };
}

export default function ImportExportPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'guests' | 'rsvps' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleFile(file: File) {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setImportError('Please upload a CSV file.');
      return;
    }
    setImporting(true);
    setResult(null);
    setImportError(null);

    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);

      if (!headers.includes('full_name') || !headers.includes('email')) {
        setImportError('CSV must have columns: full_name, email');
        setImporting(false);
        return;
      }

      const importRows: ImportRow[] = rows.map((r) => ({
        full_name: r['full_name'] || '',
        email: r['email'] || '',
      }));

      const res = await importGuests(importRows);
      setResult(res);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : 'Failed to process the file. Please try again.'
      );
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleExport(type: 'guests' | 'rsvps') {
    setExporting(type);
    setExportError(null);
    setExportSuccess(null);
    try {
      const csv = type === 'guests' ? await exportGuestsCSV() : await exportRSVPsCSV();
      downloadCSV(csv, `tinds-${type}-${new Date().toISOString().slice(0, 10)}.csv`);
      setExportSuccess(type === 'guests' ? 'Guest list downloaded.' : 'RSVP export downloaded.');
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : 'Failed to export data. Please try again.'
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Import / Export</h1>
        <p className="font-body text-sm text-on-surface-variant mt-1">Bulk update invitations and download the latest records</p>
      </div>

      {/* Import */}
      <section className="bg-surface-container-lowest shadow-ambient rounded-2xl p-7 mb-6">
        <h2 className="font-display text-base font-bold text-on-surface mb-1">Import guests</h2>
        <p className="font-body text-sm text-on-surface-variant mb-5">
          Upload a CSV with columns: <code className="bg-surface-container-low px-1.5 py-0.5 rounded text-xs">full_name</code> and <code className="bg-surface-container-low px-1.5 py-0.5 rounded text-xs">email</code>. Duplicate rows are skipped automatically, and invalid rows are listed below.
        </p>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files[0];
            if (file) handleFile(file);
          }}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            dragOver
              ? 'border-primary bg-soft-tint'
              : 'border-surface-container-highest hover:border-primary hover:bg-soft-tint'
          }`}
        >
          <p className="font-body text-sm text-on-surface-variant">
            {importing ? 'Importing your CSV…' : 'Drop a CSV here or click to browse'}
          </p>
          {importing && (
            <div className="flex justify-center mt-3">
              <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />

        {/* Error */}
        {importError && (
          <div className="mt-4 bg-soft-tint rounded-xl p-4 font-body text-sm text-on-surface">
            {importError}
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-soft-tint rounded-xl p-4 text-center">
                <p className="font-display text-2xl font-bold text-primary">{result.created}</p>
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Created</p>
              </div>
              <div className="bg-surface-container-low rounded-xl p-4 text-center">
                <p className="font-display text-2xl font-bold text-on-surface">{result.skipped}</p>
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Skipped</p>
              </div>
              <div className="bg-surface-container-low rounded-xl p-4 text-center">
                <p className="font-display text-2xl font-bold text-on-surface">{result.errors.length}</p>
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Errors</p>
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="bg-surface-container-low rounded-xl p-4">
                <p className="font-body text-xs font-semibold text-on-surface-variant mb-2">Invalid rows:</p>
                <ul className="space-y-1">
                  {result.errors.map((err, i) => (
                    <li key={i} className="font-body text-xs text-on-surface">
                      Row {err.row}: {err.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Template download */}
        <div className="mt-5 pt-4 border-t border-surface-container-highest">
          <button
            onClick={() => downloadCSV('full_name,email\nJane Smith,jane@example.com', 'guest-import-template.csv')}
            className="font-body text-xs text-on-surface-variant hover:text-on-surface transition-colors"
          >
            Download CSV template →
          </button>
        </div>
      </section>

      {/* Export */}
      <section className="bg-surface-container-lowest shadow-ambient rounded-2xl p-7">
        <h2 className="font-display text-base font-bold text-on-surface mb-1">Export</h2>
        <p className="font-body text-sm text-on-surface-variant mb-5">Download your data as CSV.</p>
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => handleExport('guests')}
            disabled={!!exporting}
            className="h-10 px-5 bg-surface-container-low hover:bg-surface-container-highest transition-colors rounded-xl font-body text-sm font-medium text-on-surface disabled:opacity-60"
          >
            {exporting === 'guests' ? 'Exporting…' : 'Export guest list'}
          </button>
          <button
            onClick={() => handleExport('rsvps')}
            disabled={!!exporting}
            className="h-10 px-5 bg-surface-container-low hover:bg-surface-container-highest transition-colors rounded-xl font-body text-sm font-medium text-on-surface disabled:opacity-60"
          >
            {exporting === 'rsvps' ? 'Exporting…' : 'Export RSVPs'}
          </button>
        </div>
        {exportError && (
          <div className="mt-4 bg-soft-tint rounded-xl p-4 font-body text-sm text-on-surface">
            {exportError}
          </div>
        )}
        {exportSuccess && (
          <div className="mt-4 bg-surface-container-low rounded-xl p-4 font-body text-sm text-on-surface">
            {exportSuccess}
          </div>
        )}
      </section>
    </div>
  );
}
