/**
 * Centralized TenderIQ API client.
 *
 * The FastAPI backend URL comes from VITE_API_BASE_URL (see .env.example).
 * Never hardcode http://127.0.0.1:8000 anywhere else in the app.
 */
import type {
  Company,
  CompanyInput,
  DashboardStats,
  Tender,
  TenderComparison,
  TenderDocument,
  TenderInput,
} from "@/types";

export const API_BASE_URL: string =
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.replace(/\/$/, "") ||
  "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/** Turns any backend/network failure into a human readable message. */
export function friendlyError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 0:
        return `Cannot reach the TenderIQ backend at ${API_BASE_URL}. Make sure FastAPI is running and CORS allows this origin.`;
      case 404:
        return "The requested item could not be found on the backend.";
      case 409:
        return "This action conflicts with existing data.";
      case 413:
        return "The uploaded file is too large for the backend.";
      case 422:
        return error.message || "Some of the submitted values were rejected by the backend.";
      case 408:
      case 504:
        return "The request timed out. Local AI analysis can take a while — please try again.";
      default:
        return error.message || "The backend returned an unexpected error.";
    }
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

function extractDetail(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (item && typeof item === "object") {
          const loc = (item as { loc?: unknown[] }).loc;
          const msg = (item as { msg?: string }).msg;
          const field = Array.isArray(loc) ? loc.filter((l) => l !== "body").join(".") : "";
          return field ? `${field}: ${msg ?? "invalid"}` : (msg ?? "invalid value");
        }
        return String(item);
      })
      .filter(Boolean);
    if (parts.length) return parts.join(" • ");
  }
  return undefined;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, timeoutMs = 30_000, signal } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort());

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: formData ? {} : { "Content-Type": "application/json" },
      body: formData ?? (body !== undefined ? JSON.stringify(body) : null),
      signal: controller.signal,
    });

    const text = await response.text();
    let payload: unknown = undefined;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      throw new ApiError(
        extractDetail(payload) ?? `Request failed with status ${response.status}`,
        response.status,
        payload,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("The request timed out.", 408);
    }
    throw new ApiError("Network request failed.", 0, error);
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------- Tenders -------------------------------- */

export interface GetTendersParams {
  company_id?: number;
  status?: string;
  search?: string;
  risk_level?: string;
  min_value?: number;
  max_value?: number;
  min_suitability?: number;
  sort_by?: string;
}

export const getTenders = (params: GetTendersParams = {}) => {
  const activeCompanyId = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = params.company_id ?? (activeCompanyId ? Number(activeCompanyId) : undefined);
  const query = new URLSearchParams();
  if (cid) query.append("company_id", String(cid));
  if (params.status) query.append("status", params.status);
  if (params.search) query.append("search", params.search);
  if (params.risk_level) query.append("risk_level", params.risk_level);
  if (params.min_value !== undefined) query.append("min_value", String(params.min_value));
  if (params.max_value !== undefined) query.append("max_value", String(params.max_value));
  if (params.min_suitability !== undefined) query.append("min_suitability", String(params.min_suitability));
  if (params.sort_by) query.append("sort_by", params.sort_by);

  const q = query.toString();
  return request<Tender[]>(`/tenders/${q ? `?${q}` : ""}`);
};

export const getTender = (tenderId: number) => {
  const activeCompanyId = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = activeCompanyId ? Number(activeCompanyId) : undefined;
  return request<Tender>(`/tenders/${tenderId}${cid ? `?company_id=${cid}` : ""}`);
};
export const createTender = (data: TenderInput) =>
  request<Tender>("/tenders/", { method: "POST", body: data });
export const updateTender = (tenderId: number, data: Partial<TenderInput>) =>
  request<Tender>(`/tenders/${tenderId}`, { method: "PUT", body: data });
export const deleteTender = (tenderId: number) =>
  request<void>(`/tenders/${tenderId}`, { method: "DELETE" });

export const getDashboardStats = (companyId?: number) => {
  const activeCompanyId = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = companyId ?? (activeCompanyId ? Number(activeCompanyId) : undefined);
  return request<DashboardStats>(`/tenders/dashboard/stats${cid ? `?company_id=${cid}` : ""}`);
};
export const compareTenders = (tenderIds: number[]) => {
  const activeCompanyId = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = activeCompanyId ? Number(activeCompanyId) : undefined;
  return request<TenderComparison>(`/tenders/compare?ids=${tenderIds.join(",")}${cid ? `&company_id=${cid}` : ""}`);
};

/* ------------------------------ Companies -------------------------------- */

export const getCompanies = () => request<Company[]>("/companies/");
export const getCompany = (companyId: number) => request<Company>(`/companies/${companyId}`);
export const createCompany = (data: CompanyInput) =>
  request<Company>("/companies/", { method: "POST", body: data });
export const updateCompany = (companyId: number, data: Partial<CompanyInput>) =>
  request<Company>(`/companies/${companyId}`, { method: "PUT", body: data });
export const deleteCompany = (companyId: number) =>
  request<void>(`/companies/${companyId}`, { method: "DELETE" });

/* ------------------------------ Documents -------------------------------- */

export const getDocuments = (tenderId: number) =>
  request<TenderDocument[]>(`/tenders/${tenderId}/documents`);
export const getDocument = (documentId: number) =>
  request<TenderDocument>(`/tenders/documents/${documentId}`);
export const deleteDocument = (documentId: number) =>
  request<void>(`/tenders/documents/${documentId}`, { method: "DELETE" });

/** Uploads a PDF with progress reporting. */
export function uploadDocument(
  tenderId: number,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<TenderDocument> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/tenders/${tenderId}/documents`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = xhr.responseText;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(payload as TenderDocument);
      } else {
        reject(new ApiError(extractDetail(payload) ?? "Upload failed.", xhr.status, payload));
      }
    };
    xhr.onerror = () => reject(new ApiError("Network request failed.", 0));
    xhr.ontimeout = () => reject(new ApiError("The upload timed out.", 408));
    xhr.timeout = 180_000;
    xhr.send(form);
  });
}

export interface AutoUploadResponse {
  message: string;
  tender_id: number;
  document_id: number;
  analysis_id: number;
  tender: Tender;
  document: TenderDocument;
  analysis: Record<string, unknown>;
}

export function uploadDocumentAuto(
  file: File,
  companyId?: number,
  onProgress?: (percent: number) => void,
): Promise<AutoUploadResponse> {
  const activeCompanyId = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = companyId ?? (activeCompanyId ? Number(activeCompanyId) : undefined);
  if (!cid) {
    return Promise.reject(new Error("No active company session found. Please log in again."));
  }
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/tenders/upload_auto?company_id=${cid}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = xhr.responseText;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(payload as AutoUploadResponse);
      } else {
        reject(new ApiError(extractDetail(payload) ?? "Upload failed.", xhr.status, payload));
      }
    };
    xhr.onerror = () => reject(new ApiError("Network request failed.", 0));
    xhr.ontimeout = () => reject(new ApiError("The upload timed out.", 408));
    xhr.timeout = 300_000;
    xhr.send(form);
  });
}

/* ------------------------------- Analysis -------------------------------- */

export interface DocumentStatusResponse {
  document_id: number;
  tender_id: number;
  status: string; // "processing" | "analyzed" | "analysis_failed" | "uploaded"
  extraction_status: string;
  tender_status?: string | null;
  has_analysis: boolean;
  analysis_id?: number | null;
  error?: string | null;
}

export const getDocumentStatus = (documentId: number) =>
  request<DocumentStatusResponse>(`/tenders/documents/${documentId}/status`);

/** Local AI (Ollama + Qwen2.5:7b) analysis request. */
export const analyzeDocument = (documentId: number) =>
  request<{ success: boolean; message: string; status: string; document_id: number }>(
    `/tenders/documents/${documentId}/analyze`,
    {
      method: "POST",
      timeoutMs: 300_000,
    }
  );

export const reanalyzeDocument = (documentId: number) =>
  request<{ success: boolean; message: string; status: string; document_id: number }>(
    `/tenders/documents/${documentId}/re-analyze`,
    {
      method: "POST",
      timeoutMs: 300_000,
    }
  );

export const getAnalysisHistory = (documentId: number) =>
  request<Record<string, unknown>[]>(`/tenders/documents/${documentId}/history`);

export const getDocumentAnalysis = (documentId: number) =>
  request<Record<string, unknown>>(`/tenders/documents/${documentId}/analysis`);

export const updateChecklistItemStatus = (analysisId: number, itemIndex: number, status: string) =>
  request<{ message: string; bid_checklist: unknown }>(`/tenders/analyses/${analysisId}/checklist`, {
    method: "PATCH",
    body: { item_index: itemIndex, status },
  });

/** Simple connectivity probe used by the Settings page. */
export async function checkBackendHealth(): Promise<{ ok: boolean; message: string }> {
  try {
    await request("/tenders/", { timeoutMs: 8_000 });
    return { ok: true, message: `Connected to ${API_BASE_URL}` };
  } catch (error) {
    return { ok: false, message: friendlyError(error) };
  }
}
