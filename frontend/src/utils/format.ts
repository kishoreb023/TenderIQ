/** Small shared formatting helpers used across TenderIQ screens and reports. */

export const NOT_IDENTIFIED = "Not identified";

export function formatDate(value?: string | null): string {
  if (!value) return NOT_IDENTIFIED;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return NOT_IDENTIFIED;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCurrency(value?: number | string | null): string {
  if (value === null || value === undefined || value === "") return NOT_IDENTIFIED;
  const amount = typeof value === "number" ? value : Number(String(value).replace(/[^0-9.]/g, ""));
  if (Number.isNaN(amount)) return String(value);
  if (amount >= 1_00_00_000) return `INR ${(amount / 1_00_00_000).toFixed(2)} Cr`;
  if (amount >= 1_00_000) return `INR ${(amount / 1_00_000).toFixed(2)} Lakh`;
  return `INR ${amount.toLocaleString("en-IN")}`;
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes && bytes !== 0) return NOT_IDENTIFIED;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function orNotIdentified(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return NOT_IDENTIFIED;
  const text = String(value).trim();
  if (!text || text.toLowerCase() === "not found" || text.toLowerCase() === "null") {
    return NOT_IDENTIFIED;
  }
  return text;
}

export function daysUntil(value?: string | null): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export function documentName(doc: { file_name?: string | null; filename?: string | null; id: number }) {
  return doc.file_name || doc.filename || `Document #${doc.id}`;
}
