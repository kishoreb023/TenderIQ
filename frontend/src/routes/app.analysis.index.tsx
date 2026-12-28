import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import { LevelBadge } from "@/components/common/SeverityBadge";
import { useAllDocuments, useTenders } from "@/hooks/useTenderData";
import { useAnalysisStore } from "@/hooks/useAnalysisStore";
import { deriveDecisionSupport } from "@/services/analysis";
import { documentName, formatDateTime } from "@/utils/format";

export const Route = createFileRoute("/app/analysis/")({
  head: () => ({
    meta: [
      { title: "AI Analysis — TenderIQ" },
      { name: "description", content: "Every uploaded tender document and its AI analysis status." },
      { property: "og:title", content: "AI Analysis — TenderIQ" },
      { property: "og:description", content: "Documents and their AI analysis status." },
    ],
  }),
  component: AnalysisIndexPage,
});

function AnalysisIndexPage() {
  const documents = useAllDocuments();
  const tenders = useTenders();
  const { entries } = useAnalysisStore();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const list = (documents.data as any[]) ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((doc: any) => documentName(doc).toLowerCase().includes(q));
  }, [documents.data, query]);

  const tenderTitle = (id: number) =>
    (tenders.data as any[])?.find((t: any) => t.id === id)?.title ?? `Tender #${id}`;

  return (
    <>
      <PageHeader
        title="AI Analysis"
        description="All uploaded documents, their analysis status and risk level."
      />
      <Card className="glass-card border-border/40">
        <CardContent className="p-4 md:p-6">
          <div className="relative mb-6 max-w-sm">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-10 bg-background/40 border-border/50 focus:border-cyan-500/50 focus:ring-cyan-500/20 text-xs rounded-lg"
              placeholder="Search documents..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {documents.isLoading ? (
            <LoadingRows />
          ) : documents.isError ? (
            <ErrorState error={documents.error} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No documents yet"
              description="Upload a tender PDF to run the AI analysis."
              action={
                <Button asChild className="bg-gradient-brand text-primary-foreground font-semibold cyan-glow">
                  <Link to="/app/upload">Upload document</Link>
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow className="border-border/40 hover:bg-transparent">
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Document</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Tender</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Risk</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Analyzed at</TableHead>
                    <TableHead className="text-right text-xs uppercase tracking-wider text-muted-foreground">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((doc) => {
                    const entry = entries[String(doc.id)];
                    const decision = entry ? deriveDecisionSupport(entry.analysis) : null;
                    return (
                      <TableRow key={doc.id} className="border-border/30 hover:bg-cyan-500/5 transition-all">
                        <TableCell className="max-w-[260px] truncate font-medium text-foreground text-xs">
                          {documentName(doc)}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                          {tenderTitle(doc.tender_id)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={entry ? "default" : "secondary"} className={entry ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" : ""}>
                            {entry ? "Analyzed" : "Pending"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {decision ? <LevelBadge level={decision.riskLevel} /> : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{entry ? formatDateTime(entry.analyzedAt) : "—"}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" asChild className="hover:bg-cyan-500/10 hover:text-cyan-400 transition-all text-xs">
                            <Link to="/app/analysis/$documentId" params={{ documentId: String(doc.id) }}>
                              <Sparkles className="size-3.5 text-cyan-400" /> {entry ? "View" : "Analyze"}
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
