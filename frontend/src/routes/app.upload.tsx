import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Sparkles, Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/States";
import { DocumentUploader } from "@/components/tenders/DocumentUploader";
import { useTenders, useDocumentStatus, useReanalyzeDocument } from "@/hooks/useTenderData";

function ActiveDocumentStatusCard({
  documentId,
  autoResult,
  tenderId,
  onViewAnalysis,
  onOpenTender,
}: {
  documentId: number;
  autoResult: any;
  tenderId: string;
  onViewAnalysis: () => void;
  onOpenTender: () => void;
}) {
  const statusQuery = useDocumentStatus(documentId);
  const reanalyzeMutation = useReanalyzeDocument();

  const status = statusQuery.data?.status || "processing";
  const isProcessing = status === "processing";
  const isFailed = status === "analysis_failed";
  const isAnalyzed = status === "analyzed" || statusQuery.data?.has_analysis;

  return (
    <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-5 shadow-lg shadow-cyan-500/10 space-y-3">
      <div className="flex items-center justify-between">
        {isProcessing && (
          <p className="text-sm font-bold text-amber-400 flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-amber-400" />
            Tender Created! AI analysis is processing in the background...
          </p>
        )}
        {isAnalyzed && (
          <p className="text-sm font-bold text-cyan-400 flex items-center gap-2">
            ✨ Tender & AI Analysis Completed Successfully!
          </p>
        )}
        {isFailed && (
          <p className="text-sm font-bold text-rose-400 flex items-center gap-2">
            <AlertCircle className="size-4 text-rose-400" />
            Tender saved, but AI analysis encountered an issue.
          </p>
        )}
      </div>

      {autoResult?.tender && (
        <div className="grid grid-cols-2 gap-2 text-xs border-t border-border/30 pt-3">
          <div>
            <span className="text-muted-foreground">Tender Title:</span>
            <p className="font-semibold text-foreground truncate">{autoResult.tender?.title}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Issuing Authority:</span>
            <p className="font-semibold text-foreground truncate">{autoResult.tender?.issuing_authority || "Extracted from PDF"}</p>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-3 pt-2">
        {isFailed ? (
          <Button
            variant="destructive"
            size="sm"
            disabled={reanalyzeMutation.isPending}
            onClick={() => reanalyzeMutation.mutate(documentId)}
            className="text-xs"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${reanalyzeMutation.isPending ? "animate-spin" : ""}`} />
            Retry AI Analysis
          </Button>
        ) : (
          <Button
            className="bg-gradient-brand text-primary-foreground font-semibold cyan-glow text-xs"
            onClick={onViewAnalysis}
          >
            <Sparkles className="size-4 text-cyan-950 font-bold" /> View AI Analysis Dashboard
          </Button>
        )}
        <Button
          variant="outline"
          className="border-border/50 text-xs hover:bg-accent/10"
          onClick={onOpenTender}
        >
          Open Tender Record
        </Button>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/app/upload")({
  head: () => ({
    meta: [
      { title: "Upload Tender Document — TenderIQ" },
      { name: "description", content: "Upload a tender PDF and send it for AI analysis." },
      { property: "og:title", content: "Upload Tender Document — TenderIQ" },
      { property: "og:description", content: "Upload a tender PDF and send it for AI analysis." },
    ],
  }),
  component: UploadPage,
});

function UploadPage() {
  const tenders = useTenders();
  const navigate = useNavigate();
  const [tenderId, setTenderId] = useState("");
  const [uploadedId, setUploadedId] = useState<number | null>(null);
  const [autoResult, setAutoResult] = useState<{ tender_id: number; document_id: number; tender: any } | null>(null);

  const activeDocId = autoResult?.document_id || uploadedId;

  return (
    <>
      <PageHeader
        title="Upload Tender"
        description="Attach a tender PDF to an existing tender, or directly drop a PDF to auto-create and analyze a tender record."
        actions={
          <Button variant="outline" asChild>
            <Link to="/app/tenders/new">
              <Plus className="size-4" /> Manual Tender Creation
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="glass-card border-border/40">
          <CardHeader className="border-b border-border/30 pb-4">
            <CardTitle className="text-base font-bold text-foreground">Document Upload & Analysis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-5">
            <div className="max-w-md">
              <Label htmlFor="tender" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Select Target Tender (Optional for Auto-Creation)
              </Label>
              {tenders.isError ? (
                <ErrorState error={tenders.error} title="Unable to load tenders" />
              ) : (
                <Select value={tenderId} onValueChange={(val) => { setTenderId(val); setAutoResult(null); setUploadedId(null); }}>
                  <SelectTrigger id="tender" className="mt-1.5 bg-background/50 border-border/50 focus:border-cyan-500/50 focus:ring-cyan-500/20 text-xs rounded-lg">
                    <SelectValue
                      placeholder={tenders.isLoading ? "Loading tenders…" : "Create new from PDF (No tender selected)"}
                    />
                  </SelectTrigger>
                  <SelectContent className="glass-card border-border/50">
                    <SelectItem value="" className="text-xs text-cyan-400 font-semibold cursor-pointer">
                      ✨ Auto-Create New Tender from PDF
                    </SelectItem>
                    {((tenders.data as any[]) ?? []).map((tender: any) => (
                      <SelectItem key={tender.id} value={String(tender.id)} className="text-xs hover:bg-cyan-500/10 cursor-pointer">
                        {tender.title} {tender.tender_number ? `(${tender.tender_number})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <DocumentUploader
              tenderId={tenderId ? Number(tenderId) : null}
              onUploaded={(doc) => setUploadedId(doc.id)}
              onAutoCreated={(res) => setAutoResult({ tender_id: res.tender_id, document_id: res.document_id, tender: res.tender })}
            />

            {activeDocId && (
              <ActiveDocumentStatusCard
                documentId={activeDocId}
                autoResult={autoResult}
                tenderId={tenderId}
                onViewAnalysis={() =>
                  navigate({
                    to: "/app/analysis/$documentId",
                    params: { documentId: String(activeDocId) },
                  })
                }
                onOpenTender={() =>
                  navigate({
                    to: "/app/tenders/$tenderId",
                    params: { tenderId: String(autoResult?.tender_id || tenderId) },
                  })
                }
              />
            )}
          </CardContent>
        </Card>

        <Card className="glass-card border-border/40 h-fit">
          <CardHeader className="border-b border-border/30 pb-4">
            <CardTitle className="text-base font-bold text-foreground">How AI Analysis Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs text-muted-foreground">
            <div className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 font-bold text-[11px]">1</span>
              <p>The PDF is uploaded to TenderIQ backend, where OCR & layout-aware engines parse document pages and source tags.</p>
            </div>
            <div className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-violet-400 font-bold text-[11px]">2</span>
              <p>The local AI model analyzes financial clauses, eligibility criteria, EMD, and statutory submission requirements.</p>
            </div>
            <div className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[11px]">3</span>
              <p>TenderIQ evaluates Company Profile Match, unified Risk Score, Suitability Index, and Bid Recommendation with clean PDF export.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
