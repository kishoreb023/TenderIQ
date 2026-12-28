import { useCallback, useSyncExternalStore } from "react";
import type { StoredReport, TenderAnalysis } from "@/types";

/**
 * Local persistence layer for AI analyses, bid-checklist progress and report
 * history. This keeps results available across page reloads without requiring
 * extra backend endpoints. Swap the read/write helpers for API calls later.
 */

const ANALYSIS_KEY = "tenderiq.analyses.v1";
const CHECKLIST_KEY = "tenderiq.checklists.v1";
const REPORTS_KEY = "tenderiq.reports.v1";

export interface AnalysisEntry {
  documentId: number;
  tenderId: number | null;
  documentName?: string;
  tenderTitle?: string;
  analyzedAt?: string;
  analysis: TenderAnalysis;
}

type AnalysisMap = Record<string, AnalysisEntry>;
type ChecklistMap = Record<string, number[]>;

const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — ignore */
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", listener);
  };
}

/** Cached snapshots so useSyncExternalStore keeps referential stability. */
let snapshotSource = "";
let snapshot: { entries: AnalysisMap; checklists: ChecklistMap; reports: StoredReport[] } = {
  entries: {},
  checklists: {},
  reports: [],
};
const serverSnapshot = snapshot;

function getSnapshot() {
  if (typeof window === "undefined") return serverSnapshot;
  const source = [
    window.localStorage.getItem(ANALYSIS_KEY) ?? "",
    window.localStorage.getItem(CHECKLIST_KEY) ?? "",
    window.localStorage.getItem(REPORTS_KEY) ?? "",
  ].join("|");
  if (source !== snapshotSource) {
    snapshotSource = source;
    snapshot = {
      entries: read<AnalysisMap>(ANALYSIS_KEY, {}),
      checklists: read<ChecklistMap>(CHECKLIST_KEY, {}),
      reports: read<StoredReport[]>(REPORTS_KEY, []),
    };
  }
  return snapshot;
}

export function useAnalysisStore() {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);

  const saveAnalysis = useCallback((entry: AnalysisEntry) => {
    const entries = read<AnalysisMap>(ANALYSIS_KEY, {});
    entries[String(entry.documentId)] = entry;
    write(ANALYSIS_KEY, entries);
  }, []);

  const getAnalysis = useCallback(
    (documentId: number | null): AnalysisEntry | null =>
      documentId ? (state.entries[String(documentId)] ?? null) : null,
    [state.entries],
  );

  const toggleChecklistItem = useCallback((documentId: number, index: number) => {
    const checklists = read<ChecklistMap>(CHECKLIST_KEY, {});
    const key = String(documentId);
    const current = new Set(checklists[key] ?? []);
    if (current.has(index)) current.delete(index);
    else current.add(index);
    checklists[key] = [...current].sort((a, b) => a - b);
    write(CHECKLIST_KEY, checklists);
  }, []);

  const getChecklistProgress = useCallback(
    (documentId: number | null): number[] =>
      documentId ? (state.checklists[String(documentId)] ?? []) : [],
    [state.checklists],
  );

  const addReport = useCallback((report: StoredReport) => {
    const reports = read<StoredReport[]>(REPORTS_KEY, []);
    write(REPORTS_KEY, [report, ...reports].slice(0, 100));
  }, []);

  return {
    entries: state.entries,
    reports: state.reports,
    saveAnalysis,
    getAnalysis,
    toggleChecklistItem,
    getChecklistProgress,
    addReport,
  };
}
