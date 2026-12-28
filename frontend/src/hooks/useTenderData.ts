import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as api from "@/services/api";
import { friendlyError } from "@/services/api";
import { normalizeAnalysis } from "@/services/analysis";
import type { CompanyInput, TenderDocument, TenderInput } from "@/types";

export const queryKeys = {
  tenders: ["tenders"] as const,
  tender: (id: number) => ["tenders", id] as const,
  companies: ["companies"] as const,
  documents: (tenderId: number) => ["tenders", tenderId, "documents"] as const,
  document: (id: number) => ["documents", id] as const,
};

const STALE = 30_000;

export function useTenders(companyId?: number) {
  const activeCid = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const cid = companyId ?? (activeCid ? Number(activeCid) : undefined);
  return useQuery({
    queryKey: [...queryKeys.tenders, cid],
    queryFn: () => api.getTenders(cid ? { company_id: cid } : {}),
    staleTime: STALE,
  });
}

export function useTender(id: number | null) {
  return useQuery({
    queryKey: queryKeys.tender(id ?? 0),
    queryFn: () => api.getTender(id as number),
    enabled: typeof id === "number" && !Number.isNaN(id),
    staleTime: STALE,
  });
}

export function useCompanies() {
  return useQuery({ queryKey: queryKeys.companies, queryFn: api.getCompanies, staleTime: STALE });
}

export function useDocuments(tenderId: number | null) {
  return useQuery({
    queryKey: queryKeys.documents(tenderId ?? 0),
    queryFn: () => api.getDocuments(tenderId as number),
    enabled: typeof tenderId === "number" && !Number.isNaN(tenderId),
    staleTime: STALE,
  });
}

export function useDocument(id: number | null) {
  return useQuery({
    queryKey: queryKeys.document(id ?? 0),
    queryFn: () => api.getDocument(id as number),
    enabled: typeof id === "number" && !Number.isNaN(id),
    staleTime: STALE,
  });
}

/** Documents across all tenders — used by dashboard stats and the analysis index. */
export function useAllDocuments() {
  const tenders = useTenders();
  const tenderList = (tenders.data as any[]) ?? [];
  return useQuery({
    queryKey: ["documents", "all", tenderList.map((t: any) => t.id).join(",")],
    enabled: tenders.isSuccess,
    staleTime: STALE,
    queryFn: async () => {
      const lists = await Promise.all(
        tenderList.map(async (tender: any) => {
          try {
            const docs = await api.getDocuments(tender.id);
            return docs.map((doc) => ({ ...doc, tender_id: tender.id }));
          } catch {
            return [] as TenderDocument[];
          }
        }),
      );
      return lists.flat();
    },
  });
}

export function useCreateTender() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TenderInput) => api.createTender(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.tenders }),
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useUpdateTender() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TenderInput> }) =>
      api.updateTender(id, data),
    onSuccess: (_result, vars) => {
      qc.invalidateQueries({ queryKey: queryKeys.tenders });
      qc.invalidateQueries({ queryKey: queryKeys.tender(vars.id) });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useDeleteTender() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteTender(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.tenders });
      qc.invalidateQueries({ queryKey: ["tenders"] });
      qc.invalidateQueries({ queryKey: queryKeys.tender(id) });
      qc.invalidateQueries({ queryKey: ["dashboard_stats"] });
      qc.invalidateQueries({ queryKey: ["compare"] });
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["analysis"] });
      toast.success("Tender deleted successfully.");
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useCreateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CompanyInput) => api.createCompany(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useUpdateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CompanyInput> }) =>
      api.updateCompany(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useDeleteCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteCompany(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      tenderId,
      file,
      onProgress,
    }: {
      tenderId: number;
      file: File;
      onProgress?: (percent: number) => void;
    }) => api.uploadDocument(tenderId, file, onProgress),
    onSuccess: (_doc, vars) => {
      qc.invalidateQueries({ queryKey: queryKeys.documents(vars.tenderId) });
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useUploadDocumentAuto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      companyId,
      onProgress,
    }: {
      file: File;
      companyId?: number;
      onProgress?: (percent: number) => void;
    }) => api.uploadDocumentAuto(file, companyId, onProgress),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.tenders });
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["dashboard_stats"] });
      qc.invalidateQueries({ queryKey: ["analysis"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useDeleteDocument(tenderId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteDocument(id),
    onSuccess: () => {
      if (tenderId) qc.invalidateQueries({ queryKey: queryKeys.documents(tenderId) });
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useDocumentStatus(documentId: number | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["document_status", documentId],
    queryFn: async () => {
      if (!documentId) return null;
      const status = await api.getDocumentStatus(documentId);
      if (status.status === "analyzed" || status.has_analysis) {
        qc.invalidateQueries({ queryKey: queryKeys.tenders });
        qc.invalidateQueries({ queryKey: ["tenders"] });
        qc.invalidateQueries({ queryKey: queryKeys.document(documentId) });
        qc.invalidateQueries({ queryKey: ["analysis", documentId] });
        qc.invalidateQueries({ queryKey: ["dashboard_stats"] });
      }
      return status;
    },
    enabled: !!documentId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "processing" ? 3000 : false;
    },
  });
}

export function useAnalysis(documentId: number | null, options?: { enabled?: boolean }) {
  const isEnabled = (options?.enabled ?? true) && typeof documentId === "number" && !Number.isNaN(documentId);
  return useQuery({
    queryKey: ["analysis", documentId],
    queryFn: async () => {
      if (!documentId) return null;
      const raw = await api.getDocumentAnalysis(documentId);
      return normalizeAnalysis(raw);
    },
    enabled: isEnabled,
    staleTime: STALE,
    retry: false,
  });
}

export function useAnalyzeDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (documentId: number) => {
      const payload = await api.analyzeDocument(documentId);
      return payload;
    },
    onSuccess: (data, documentId) => {
      toast.success("AI analysis completed successfully!");
      if (data) {
        try {
          const norm = normalizeAnalysis(data);
          qc.setQueryData(["analysis", documentId], norm);
        } catch {
          // ignore normalization error
        }
      }
      qc.invalidateQueries({ queryKey: queryKeys.tenders });
      qc.invalidateQueries({ queryKey: ["document_status", documentId] });
      qc.invalidateQueries({ queryKey: queryKeys.document(documentId) });
      qc.invalidateQueries({ queryKey: ["analysis", documentId] });
      qc.invalidateQueries({ queryKey: ["dashboard_stats"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

export function useReanalyzeDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (documentId: number) => api.reanalyzeDocument(documentId),
    onSuccess: (data, documentId) => {
      toast.success("AI re-analysis completed successfully!");
      if (data) {
        try {
          const norm = normalizeAnalysis(data);
          qc.setQueryData(["analysis", documentId], norm);
        } catch {
          // ignore normalization error
        }
      }
      qc.invalidateQueries({ queryKey: queryKeys.tenders });
      qc.invalidateQueries({ queryKey: ["document_status", documentId] });
      qc.invalidateQueries({ queryKey: queryKeys.document(documentId) });
      qc.invalidateQueries({ queryKey: ["analysis", documentId] });
      qc.invalidateQueries({ queryKey: ["dashboard_stats"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

/** Reads a previously computed analysis from cache (no network call). */
export function useCachedAnalysis(documentId: number | null) {
  const qc = useQueryClient();
  if (!documentId) return null;
  return qc.getQueryData(["analysis", documentId]) ?? null;
}
