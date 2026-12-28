import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  Building2,
  Calendar,
  DollarSign,
  FileCheck,
  Award,
  Layers,
  FileText
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import { LevelBadge, SeverityBadge } from "@/components/common/SeverityBadge";
import {
  useAnalysis,
  useAnalyzeDocument,
  useCompanies,
  useDocument,
  useTender,
  useDocumentStatus,
  useReanalyzeDocument,
} from "@/hooks/useTenderData";
import { useAnalysisStore } from "@/hooks/useAnalysisStore";
import { useAuth } from "@/hooks/useAuth";
import { downloadAnalysisReport } from "@/utils/reportGenerator";
import { documentName, formatDateTime } from "@/utils/format";
import { getDocumentAnalysis, updateChecklistItemStatus } from "@/services/api";
import { normalizeAnalysis } from "@/services/analysis";
import type { TenderAnalysis, BidChecklistItem } from "@/types";

export const Route = createFileRoute("/app/analysis/$documentId")({
  head: () => ({
    meta: [
      { title: "Document Analysis — TenderIQ" },
      { name: "description", content: "AI-extracted summary, requirements, risks and bid checklist for a tender document." },
      { property: "og:title", content: "Document Analysis — TenderIQ" },
      { property: "og:description", content: "AI summary, requirements, risks and bid checklist." },
    ],
  }),
  component: AnalysisDetailPage,
});

function RenderSourceBadge({ src }: { src?: any }) {
  if (!src || (typeof src === "object" && !src.page && !src.source_text)) return null;
  const page = typeof src === "object" ? src.page : null;
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
      <FileText className="size-3" />
      {page ? `Page ${page}` : "Document Source"}
    </span>
  );
}

function SectionList({ title, items, empty }: { title: string; items?: string[]; empty: string }) {
  if (!items || items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div>
      {title && <p className="mb-2 text-sm font-semibold">{title}</p>}
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2 text-sm">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function toDisplayString(val: any): string {
  if (val === null || val === undefined) return "Not identified";
  if (typeof val === "object") {
    return val.display || val.value || val.source_text || "Not identified";
  }
  return String(val);
}

function AnalysisDetailPage() {
  const { documentId } = useParams({ from: "/app/analysis/$documentId" });
  const id = Number(documentId);
  const doc = useDocument(Number.isNaN(id) ? null : id);
  const tenderId = doc.data?.tender_id ?? null;
  const tender = useTender(tenderId);
  const companies = useCompanies();
  const analyze = useAnalyzeDocument();
  const reanalyze = useReanalyzeDocument();
  const docStatus = useDocumentStatus(Number.isNaN(id) ? null : id);
  const statusData = docStatus.data;
  const statusStr = statusData?.status || doc.data?.extraction_status || "uploaded";

  const isProcessing = analyze.isPending || reanalyze.isPending || statusStr === "processing";
  const isFailed = statusStr === "analysis_failed";

  const analysisQuery = useAnalysis(Number.isNaN(id) ? null : id, {
    enabled: !isProcessing && (statusStr === "analyzed" || statusData?.has_analysis === true)
  });
  const { user } = useAuth();
  const { getAnalysis, saveAnalysis, addReport } = useAnalysisStore();

  const stored = getAnalysis(Number.isNaN(id) ? null : id);
  const [analysis, setAnalysis] = useState<TenderAnalysis | null>(stored?.analysis ?? null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (analysisQuery.data) {
      setAnalysis(analysisQuery.data);
      saveAnalysis({ documentId: id, tenderId, analysis: analysisQuery.data });
    } else if (stored?.analysis && !analysis) {
      setAnalysis(stored.analysis);
    }
  }, [analysisQuery.data, stored?.analysis, id, tenderId, saveAnalysis]);

  useEffect(() => {
    if ((statusStr === "analyzed" || statusData?.has_analysis) && !Number.isNaN(id) && !analysis) {
      getDocumentAnalysis(id)
        .then((data: any) => {
          if (data && typeof data === "object") {
            const norm = normalizeAnalysis(data);
            setAnalysis(norm);
            saveAnalysis({ documentId: id, tenderId, analysis: norm });
          }
        })
        .catch(() => {});
    }
  }, [id, statusStr, statusData?.has_analysis, analysis, tenderId, saveAnalysis]);

  useEffect(() => {
    if (!isProcessing) {
      setElapsed(0);
      return;
    }
    const timer = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(timer);
  }, [isProcessing]);

  const run = () => {
    if (Number.isNaN(id)) return;
    analyze.mutate(id, {
      onSuccess: (data: any) => {
        if (data) {
          const norm = normalizeAnalysis(data);
          setAnalysis(norm);
          saveAnalysis({ documentId: id, tenderId, analysis: norm });
        }
      },
    });
  };

  const handleReanalyze = () => {
    if (Number.isNaN(id)) return;
    reanalyze.mutate(id, {
      onSuccess: (data: any) => {
        if (data) {
          const norm = normalizeAnalysis(data);
          setAnalysis(norm);
          saveAnalysis({ documentId: id, tenderId, analysis: norm });
        }
      },
    });
  };

  const handleChecklistStatusChange = async (index: number, newStatus: string) => {
    if (!analysis) return;
    const updatedChecklist = [...analysis.bid_checklist];
    const target = updatedChecklist[index];
    if (typeof target === "object") {
      target.status = newStatus as BidChecklistItem["status"];
    }
    setAnalysis({ ...analysis, bid_checklist: updatedChecklist });

    if (analysis.id) {
      try {
        await updateChecklistItemStatus(analysis.id, index, newStatus);
        toast.success("Checklist status updated");
      } catch (err) {
        toast.error("Failed to update checklist status on backend");
      }
    }
  };

  const completedChecklistItems = useMemo(
    () => analysis?.bid_checklist?.filter((item) => typeof item === "object" && item.status === "Completed").length ?? 0,
    [analysis],
  );

  const checklistPercent = analysis?.bid_checklist?.length
    ? Math.round((completedChecklistItems / analysis.bid_checklist.length) * 100)
    : 0;

  const exportReport = () => {
    if (!analysis) return;
    const fileName = downloadAnalysisReport({
      tender: tender.data ?? null,
      document: doc.data ?? null,
      analysis,
      companyName: companies.data?.find((c) => c.id === tender.data?.company_id)?.name,
      generatedBy: user?.fullName,
    });
    addReport({
      id: `${id}-${Date.now()}`,
      tenderId,
      tenderTitle: tender.data?.title ?? "",
      documentId: id,
      documentName: doc.data ? documentName(doc.data) : `Document #${id}`,
      generatedAt: new Date().toISOString(),
      analysisStatus: "analyzed",
    });
    toast.success(`Report downloaded: ${fileName}`);
  };

  if (doc.isLoading) return <LoadingRows rows={6} />;
  if (doc.isError) return <ErrorState error={doc.error} />;

  const suitability = analysis?.suitability_score;
  const companyMatch = analysis?.company_match;
  const decision = analysis?.bid_decision;

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" asChild>
        <Link to="/app/analysis">
          <ArrowLeft className="size-4" /> Back to analysis
        </Link>
      </Button>

      <PageHeader
        title={doc.data ? documentName(doc.data) : `Document #${documentId}`}
        description={
          tender.data
            ? `Tender: ${tender.data.title}`
            : "AI-extracted intelligence for this tender document."
        }
        actions={
          <>
            {analysis && (
              <Button variant="outline" onClick={exportReport}>
                <Download className="size-4" /> Download report
              </Button>
            )}
            <Button onClick={run} disabled={isProcessing}>
              {isProcessing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : analysis ? (
                <RefreshCw className="size-4" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {isProcessing ? "Analyzing…" : analysis ? "Re-analyze" : "Run AI analysis"}
            </Button>
          </>
        }
      />

      {isProcessing && (
        <Card className="mb-4 border-cyan-500/40 bg-cyan-500/10 shadow-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
              <Loader2 className="size-4 animate-spin" />
              <span>Analyzing document with Qwen2.5:7b local AI model in the background...</span>
            </div>
            <Progress className="mt-3 bg-background/50 [&>div]:bg-cyan-400" value={Math.min(95, elapsed * 2)} />
            <p className="mt-2 text-xs text-muted-foreground">
              Elapsed {Math.floor(elapsed / 60)}m {elapsed % 60}s — processing PDF text and generating intelligence. Status will update automatically.
            </p>
          </CardContent>
        </Card>
      )}

      {isFailed && !analysis && (
        <Card className="mb-4 border-rose-500/40 bg-rose-500/10 shadow-card">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-bold text-rose-400">AI Analysis Encountered an Issue</p>
              <p className="text-xs text-muted-foreground">
                {statusData?.error || "The local AI engine could not complete document analysis. Your uploaded PDF and tender data are safe."}
              </p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              disabled={isProcessing}
              onClick={handleReanalyze}
              className="text-xs shrink-0"
            >
              <RefreshCw className={`size-3.5 mr-1.5 ${isProcessing ? "animate-spin" : ""}`} />
              Retry AI Analysis
            </Button>
          </CardContent>
        </Card>
      )}

      {analyze.isError && !analysis && !isFailed && (
        <div className="mb-4">
          <ErrorState error={analyze.error} title="Analysis failed" />
        </div>
      )}

      {!analysis ? (
        !isProcessing && !isFailed && (
          <EmptyState
            icon={Sparkles}
            title="No analysis yet"
            description="Run AI analysis to extract summary, financial breakdown, suitability score, risks, missing information and bid checklist."
            action={<Button onClick={run}>Run AI analysis</Button>}
          />
        )
      ) : (
        <>
          {/* Top Intelligence Overview Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <Card className="glass-card glass-card-hover border-cyan-500/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 size-24 rounded-full bg-cyan-500/10 blur-xl pointer-events-none" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-cyan-400">Suitability Score</p>
                  <Award className="size-4 text-cyan-400 cyan-glow" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-foreground tracking-tight">{suitability?.overall_score ?? "N/A"}</span>
                  <span className="text-xs text-muted-foreground font-medium">/ 100</span>
                </div>
                <Progress className="mt-3 h-2 bg-background/50 [&>div]:bg-gradient-to-r [&>div]:from-cyan-500 [&>div]:to-violet-500" value={suitability?.overall_score ?? 0} />
              </CardContent>
            </Card>

            <Card className="glass-card glass-card-hover border-blue-500/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 size-24 rounded-full bg-blue-500/10 blur-xl pointer-events-none" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-blue-400">Suggested Bid Amount</p>
                  <DollarSign className="size-4 text-blue-400 blue-glow" />
                </div>
                <div className="mt-2.5">
                  <span className="text-xl font-extrabold text-foreground tracking-tight block truncate">
                    {analysis.financial_details?.suggested_bid_amount || "Not available"}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground truncate font-medium">
                  {analysis.financial_details?.suggested_bid_range || "AI / Rule-Based Estimate"}
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card glass-card-hover border-violet-500/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 size-24 rounded-full bg-violet-500/10 blur-xl pointer-events-none" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-violet-400">Company Match</p>
                  <Building2 className="size-4 text-violet-400 violet-glow" />
                </div>
                <div className="mt-3">
                  <Badge variant={companyMatch?.overall_status === "MATCH" ? "default" : "secondary"} className="font-semibold text-xs py-0.5 px-2.5">
                    {companyMatch?.overall_status || "Evaluated"}
                  </Badge>
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground truncate font-medium">
                  {companyMatch?.overall_status === "INSUFFICIENT COMPANY INFORMATION"
                    ? "Update company profile for exact match"
                    : "Profile qualification checked"}
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card glass-card-hover border-amber-500/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 size-24 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-amber-400">Risk Level</p>
                  <ShieldAlert className="size-4 text-amber-400" />
                </div>
                <div className="mt-3">
                  <LevelBadge level={tender.data?.risk_level || "Medium"} />
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground font-medium">
                  {analysis.risks.length} risk items identified
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card glass-card-hover border-emerald-500/30 relative overflow-hidden">
              <div className="absolute top-0 right-0 size-24 rounded-full bg-emerald-500/10 blur-xl pointer-events-none" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">Bid Decision</p>
                  <Sparkles className="size-4 text-emerald-400 emerald-glow" />
                </div>
                <p className="mt-2.5 text-sm font-bold text-foreground truncate">
                  {decision?.recommendation || "Review Carefully"}
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground font-medium">
                  Confidence: <span className="text-foreground font-semibold">{decision?.confidence || "High"}</span>
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Decision Rationale Banner */}
          {decision && (
            <Card className={`mt-4 border-2 shadow-sm transition-all ${
              decision.recommendation?.includes("RECOMMENDED TO BID")
                ? "border-emerald-500/50 bg-emerald-50/60 dark:bg-emerald-950/30"
                : decision.recommendation?.includes("CAUTION")
                ? "border-amber-500/50 bg-amber-50/60 dark:bg-amber-950/30"
                : "border-red-500/50 bg-red-50/60 dark:bg-red-950/30"
            }`}>
              <CardHeader className="py-3.5">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Award className={`size-4 ${
                      decision.recommendation?.includes("RECOMMENDED TO BID")
                        ? "text-emerald-600 dark:text-emerald-400"
                        : decision.recommendation?.includes("CAUTION")
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-red-600 dark:text-red-400"
                    }`} />
                    Bid Decision Recommendation & Strategy
                  </CardTitle>
                  <Badge variant={
                    decision.recommendation?.includes("RECOMMENDED TO BID") ? "default" :
                    decision.recommendation?.includes("CAUTION") ? "outline" : "destructive"
                  } className="font-semibold uppercase tracking-wider text-[11px]">
                    {decision.recommendation}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="py-2 pb-4 text-sm space-y-2">
                <p className="text-xs font-semibold text-foreground/90">Decision Rationale:</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{decision.reason}</p>
                {decision.confidence && (
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Evaluation Confidence: <span className="font-medium text-foreground">{decision.confidence}</span> (Rule-Based Verification)
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Main Content Tabs */}
          <Tabs defaultValue="overview" className="mt-6">
            <TabsList className="flex-wrap">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="financial">Financial Details</TabsTrigger>
              <TabsTrigger value="dates">Important Dates</TabsTrigger>
              <TabsTrigger value="requirements">Requirements</TabsTrigger>
              <TabsTrigger value="suitability">Suitability Score</TabsTrigger>
              <TabsTrigger value="company_match">Company Match</TabsTrigger>
              <TabsTrigger value="risks">Risks ({analysis.risks.length})</TabsTrigger>
              <TabsTrigger value="missing">Missing Info</TabsTrigger>
              <TabsTrigger value="checklist">Bid Checklist</TabsTrigger>
            </TabsList>

            {/* TAB 1: OVERVIEW */}
            <TabsContent value="overview" className="mt-4 space-y-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="size-4 text-primary" /> Executive Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="whitespace-pre-wrap text-sm leading-relaxed">
                  {analysis.summary || "No executive summary available."}
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="size-4 text-primary" /> Tender Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Tender / NIT Number</span>
                      <RenderSourceBadge src={analysis.source_references?.["tender_number"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">{tender.data?.tender_number || tender.data?.nit_number || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Issuing Authority</span>
                      <RenderSourceBadge src={analysis.source_references?.["issuing_authority"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">{tender.data?.issuing_authority || tender.data?.department || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Project Location</span>
                      <RenderSourceBadge src={analysis.source_references?.["project_location"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">{tender.data?.project_location || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Estimated Tender Value</span>
                      <RenderSourceBadge src={analysis.source_references?.["estimated_cost"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">
                      {tender.data?.project_cost_cr ? `₹${tender.data.project_cost_cr} Crore` : toDisplayString(analysis.financial_details?.estimated_cost)}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-blue-50/40 dark:bg-blue-950/20 p-3">
                    <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold uppercase">
                      Suggested Bid Amount (AI Estimate)
                    </p>
                    <p className="font-semibold text-sm mt-1 text-blue-700 dark:text-blue-300">
                      {analysis.financial_details?.suggested_bid_amount || "Not available"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{analysis.financial_details?.suggested_bid_range || "AI / Rule-Based Estimate"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase">Bidder Quoted Amount</p>
                    <p className="font-medium text-sm mt-1 text-muted-foreground italic">
                      Not identified — bidder quote pending
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 2: FINANCIAL DETAILS */}
            <TabsContent value="financial" className="mt-4 space-y-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <DollarSign className="size-4 text-emerald-600" /> Financial Details & Statutory Amounts
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-lg border bg-emerald-50/40 dark:bg-emerald-950/20 p-3">
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 uppercase font-semibold flex items-center justify-between">
                      <span>Estimated Tender Value</span>
                      <RenderSourceBadge src={analysis.source_references?.["estimated_cost"]} />
                    </p>
                    <p className="font-semibold text-base mt-1">
                      {tender.data?.project_cost_cr ? `₹${tender.data.project_cost_cr} Crore` : toDisplayString(analysis.financial_details?.estimated_cost)}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Government estimated budget</p>
                  </div>

                  <div className="rounded-lg border bg-blue-50/40 dark:bg-blue-950/20 p-3">
                    <p className="text-xs text-blue-700 dark:text-blue-400 uppercase font-semibold">
                      Suggested Bid Amount (AI Estimate)
                    </p>
                    <p className="font-semibold text-base mt-1 text-blue-800 dark:text-blue-300">
                      {analysis.financial_details?.suggested_bid_amount || "Not available"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{analysis.financial_details?.suggested_bid_range || "Calculated from verified tender value"}</p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase">Bidder Quoted Amount</p>
                    <p className="font-medium text-sm mt-1 text-muted-foreground italic">
                      Not identified — bidder quote pending
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Entered separately by bidder upon quote submission</p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Earnest Money Deposit (EMD)</span>
                      <RenderSourceBadge src={analysis.source_references?.["emd_amount"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">
                      {tender.data?.emd_amount || toDisplayString(analysis.financial_details?.emd || analysis.financial_details?.emd_amount)}
                    </p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Tender / Document Fee</span>
                      <RenderSourceBadge src={analysis.source_references?.["tender_fee"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">
                      {tender.data?.tender_fee || toDisplayString(analysis.financial_details?.tender_fee)}
                    </p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Performance Security</span>
                      <RenderSourceBadge src={analysis.source_references?.["performance_security"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">
                      {tender.data?.performance_security || toDisplayString(analysis.financial_details?.performance_security)}
                    </p>
                  </div>

                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase flex items-center justify-between">
                      <span>Minimum Turnover Required</span>
                      <RenderSourceBadge src={analysis.source_references?.["minimum_turnover"]} />
                    </p>
                    <p className="font-medium text-sm mt-1">
                      {toDisplayString(analysis.eligibility?.minimum_turnover)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 3: IMPORTANT DATES */}
            <TabsContent value="dates" className="mt-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calendar className="size-4 text-primary" /> Key Procurement Schedule
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase">Publication / Tender Date</p>
                    <p className="font-medium text-sm mt-1">{tender.data?.tender_date || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase">Bid Start Date</p>
                    <p className="font-medium text-sm mt-1">{tender.data?.bid_start_date || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-red-50/40 dark:bg-red-950/20 p-3">
                    <p className="text-xs text-red-700 dark:text-red-400 uppercase font-semibold">Submission Deadline</p>
                    <p className="font-semibold text-sm mt-1">{tender.data?.submission_deadline || tender.data?.bid_end_date || "Not identified"}</p>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground uppercase">Technical Bid Opening</p>
                    <p className="font-medium text-sm mt-1">{tender.data?.bid_opening_date || "Not identified"}</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 4: REQUIREMENTS */}
            <TabsContent value="requirements" className="mt-4 space-y-4">
              <Card className="shadow-card">
                <CardContent className="grid gap-6 p-5 md:grid-cols-2">
                  <SectionList
                    title="Key Requirements"
                    items={analysis.key_requirements || []}
                    empty="No key requirements identified."
                  />
                  <SectionList
                    title="Required Documents to Submit"
                    items={analysis.required_documents || []}
                    empty="No document requirements listed."
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 5: SUITABILITY SCORE */}
            <TabsContent value="suitability" className="mt-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Award className="size-4 text-primary" /> Transparent Bid Suitability Breakdown (0 - 100)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {suitability?.score_breakdown?.map((item, idx) => (
                    <div key={idx} className="space-y-1.5 rounded-lg border p-3">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{item.category} ({item.weight})</span>
                        <span className="font-bold">{item.score} / {item.max_score}</span>
                      </div>
                      <Progress value={(item.score / item.max_score) * 100} className="h-2" />
                      <p className="text-xs text-muted-foreground">{item.explanation}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 6: COMPANY MATCH */}
            <TabsContent value="company_match" className="mt-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="size-4 text-primary" /> Company Profile Qualification Match
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {(companyMatch as any)?.categories ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Category</TableHead>
                          <TableHead>Match Status</TableHead>
                          <TableHead>Evaluation Rationale</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Object.entries((companyMatch as any).categories).map(([cat, info]: [string, any], idx) => (
                          <TableRow key={idx}>
                            <TableCell className="font-medium capitalize">{cat}</TableCell>
                            <TableCell>
                              <Badge variant={info?.status === "MATCH" ? "default" : "secondary"}>
                                {info?.status || "EVALUATED"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{info?.reason || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-sm text-muted-foreground">Insufficient company profile data available for evaluation.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 7: RISKS */}
            <TabsContent value="risks" className="mt-4">
              <Card className="shadow-card">
                <CardContent className="p-4 md:p-6">
                  {analysis.risks.length === 0 ? (
                    <EmptyState
                      icon={CheckCircle2}
                      title="No risks identified"
                      description="No critical risks flagged in this document."
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">#</TableHead>
                          <TableHead>Risk</TableHead>
                          <TableHead className="w-32">Severity</TableHead>
                          <TableHead>Reason & Source</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysis.risks.map((risk, index) => (
                          <TableRow key={index}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell className="font-medium">{risk.risk}</TableCell>
                            <TableCell>
                              <SeverityBadge severity={risk.severity} />
                            </TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {risk.reason || "—"} {risk.source && <span className="ml-2 font-semibold text-foreground">({risk.source})</span>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 8: MISSING INFO */}
            <TabsContent value="missing" className="mt-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <HelpCircle className="size-4" /> Missing Information & Clarifications
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SectionList
                    title=""
                    items={analysis.missing_information}
                    empty="All critical tender parameters were identified in the document."
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 9: BID CHECKLIST */}
            <TabsContent value="checklist" className="mt-4">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileCheck className="size-4 text-primary" /> Bid Preparation Checklist ({checklistPercent}% complete)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Progress value={checklistPercent} className="h-2" />
                  <div className="space-y-3">
                    {analysis.bid_checklist.map((item, index) => {
                      const taskText = typeof item === "string" ? item : item.task;
                      const status = typeof item === "string" ? "Pending" : item.status || "Pending";
                      const priority = typeof item === "string" ? "Medium" : item.priority || "Medium";

                      return (
                        <div key={index} className="flex items-center justify-between rounded-lg border p-3">
                          <div className="flex items-center gap-3">
                            <span className={`size-2 rounded-full ${priority === "High" ? "bg-red-500" : priority === "Medium" ? "bg-amber-500" : "bg-blue-500"}`} />
                            <span className={status === "Completed" ? "line-through text-muted-foreground text-sm" : "text-sm font-medium"}>
                              {taskText}
                            </span>
                          </div>
                          <select
                            value={status}
                            onChange={(e) => handleChecklistStatusChange(index, e.target.value)}
                            className="rounded border bg-background px-2 py-1 text-xs font-medium"
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                            <option value="Not Applicable">Not Applicable</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
            <AlertTriangle className="size-3.5" />
            AI-assisted analysis generated by TenderIQ local engine — always verify key clauses against the original tender PDF.
          </p>
        </>
      )}
    </>
  );
}
