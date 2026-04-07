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

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text.trim().split('\n').filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const rows = lines.slice(1).map((line) => {
    // Simple CSV parse — handles quoted fields
    const values: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === ',' && !inQuotes) { values.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    values.push(cur.trim());
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']));
  });
  return { headers, rows };
}

export default function ImportExportPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'guests' | 'rsvps' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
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
    try {
      const csv = type === 'guests' ? await exportGuestsCSV() : await exportRSVPsCSV();
      downloadCSV(csv, `tinds-${type}-${new Date().toISOString().slice(0, 10)}.csv`);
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
        <p className="font-body text-sm text-on-surface-variant mt-1">Bulk manage your guest list</p>
      </div>

      {/* Import */}
      <section className="bg-surface-container-lowest shadow-ambient rounded-2xl p-7 mb-6">
        <h2 className="font-display text-base font-bold text-on-surface mb-1">Import guests</h2>
        <p className="font-body text-sm text-on-surface-variant mb-5">
          Upload a CSV with columns: <code className="bg-surface-container-low px-1.5 py-0.5 rounded text-xs">full_name</code> and <code className="bg-surface-container-low px-1.5 py-0.5 rounded text-xs">email</code>. Duplicates are skipped automatically.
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
            {importing ? 'Importing…' : 'Drop CSV here or click to browse'}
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
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Skipped (dup)</p>
              </div>
              <div className="bg-surface-container-low rounded-xl p-4 text-center">
                <p className="font-display text-2xl font-bold text-on-surface">{result.errors.length}</p>
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Errors</p>
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="bg-surface-container-low rounded-xl p-4">
                <p className="font-body text-xs font-semibold text-on-surface-variant mb-2">Row errors:</p>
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
      </section>
    </div>
  );
}
