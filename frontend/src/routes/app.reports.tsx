import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FileBarChart2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/States";
import { useAnalysisStore } from "@/hooks/useAnalysisStore";
import { useAuth } from "@/hooks/useAuth";
import { useCompanies, useTenders } from "@/hooks/useTenderData";
import { downloadAnalysisReport } from "@/utils/reportGenerator";
import { formatDateTime } from "@/utils/format";

export const Route = createFileRoute("/app/reports")({
  head: () => ({
    meta: [
      { title: "Reports — TenderIQ" },
      { name: "description", content: "Generate and re-download professional TenderIQ analysis reports." },
      { property: "og:title", content: "Reports — TenderIQ" },
      { property: "og:description", content: "Generated TenderIQ PDF analysis reports." },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { entries, reports, addReport } = useAnalysisStore();
  const tenders = useTenders();
  const companies = useCompanies();
  const { user } = useAuth();

  const available = Object.values(entries).sort((a, b) =>
    (b.analyzedAt || "").localeCompare(a.analyzedAt || ""),
  );

  const generate = (documentId: number) => {
    const entry = entries[String(documentId)];
    if (!entry) return;
    const tender = tenders.data?.find((t) => t.id === entry.tenderId) ?? null;
    const fileName = downloadAnalysisReport({
      tender,
      document: null,
      analysis: entry.analysis,
      companyName: companies.data?.find((c) => c.id === tender?.company_id)?.name,
      generatedBy: user?.fullName,
    });
    addReport({
      id: `${documentId}-${Date.now()}`,
      tenderId: entry.tenderId,
      tenderTitle: entry.tenderTitle || tender?.title || "Tender Document",
      documentId,
      documentName: entry.documentName || `Document #${documentId}`,
      generatedAt: new Date().toISOString(),
      analysisStatus: "analyzed",
    });
    toast.success(`Report downloaded: ${fileName}`);
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Export professional PDF reports for any analysed tender document."
      />

      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          <h2 className="mb-3 text-sm font-semibold">Available analyses</h2>
          {available.length === 0 ? (
            <EmptyState
              icon={FileBarChart2}
              title="No analyses to report on"
              description="Run an AI analysis on a tender document to generate its report."
              action={
                <Button asChild>
                  <Link to="/app/analysis">Go to analysis</Link>
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Tender</TableHead>
                    <TableHead>Analyzed</TableHead>
                    <TableHead className="text-right">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {available.map((entry) => (
                    <TableRow key={entry.documentId}>
                      <TableCell className="max-w-[240px] truncate font-medium">
                        {entry.documentName}
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {entry.tenderTitle || "—"}
                      </TableCell>
                      <TableCell>{formatDateTime(entry.analyzedAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => generate(entry.documentId)}>
                          <Download className="size-4" /> Download PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4 shadow-card">
        <CardContent className="p-4 md:p-6">
          <h2 className="mb-3 text-sm font-semibold">Generation history</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reports generated yet.</p>
          ) : (
            <ul className="divide-y">
              {reports.map((report) => (
                <li key={report.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{report.documentName}</span>
                    {report.tenderTitle && (
                      <span className="text-muted-foreground"> — {report.tenderTitle}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(report.generatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
