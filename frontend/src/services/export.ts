/**
 * Client-side export helpers used by the reports, attendance and finance
 * modules. Everything runs in the browser so exports work without extra
 * backend endpoints.
 */

export type CsvCell = string | number | null | undefined;

function escapeCell(value: CsvCell): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Download a set of rows as a CSV file (with a BOM so Excel reads UTF-8). */
export function downloadCsv(filename: string, rows: CsvCell[][]): void {
  const csv = rows.map(row => row.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Build a CSV filename stamped with today's date, e.g. `attendance-2026-11-30.csv`. */
export function datedFilename(prefix: string): string {
  const today = new Date().toISOString().slice(0, 10);
  return `${prefix}-${today}.csv`;
}
