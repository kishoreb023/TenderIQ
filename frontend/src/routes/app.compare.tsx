import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Award, CheckCircle2, DollarSign, GitCompare, Layers, ShieldAlert, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import { compareTenders, getTenders } from "@/services/api";
import type { Tender, TenderComparison } from "@/types";

export const Route = createFileRoute("/app/compare")({
  head: () => ({
    meta: [
      { title: "Tender Comparison — TenderIQ" },
      { name: "description", content: "Compare multiple tenders side-by-side on value, risk, and suitability." },
    ],
  }),
  component: TenderComparisonPage,
});

function TenderComparisonPage() {
  const [allTenders, setAllTenders] = useState<Tender[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [comparison, setComparison] = useState<TenderComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    getTenders().then((list) => {
      setAllTenders(list || []);
      if (list && list.length >= 2 && list[0] && list[1]) {
        setSelectedIds([list[0].id, list[1].id]);
      } else if (list && list.length === 1 && list[0]) {
        setSelectedIds([list[0].id]);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setComparison(null);
      return;
    }
    setLoading(true);
    compareTenders(selectedIds)
      .then((res) => setComparison(res))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [selectedIds]);

  const toggleSelect = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      if (selectedIds.length >= 4) {
        alert("You can compare up to 4 tenders at a time.");
        return;
      }
      setSelectedIds([...selectedIds, id]);
    }
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" asChild>
        <Link to="/app/tenders">
          <ArrowLeft className="size-4" /> Back to Tenders
        </Link>
      </Button>

      <PageHeader
        title="Multi-Tender Intelligence Comparison"
        description="Side-by-side comparison of tender financial terms, qualification criteria, risk profiles, and bid suitability."
      />

      {/* Tender Selection Chips */}
      <Card className="mb-6 shadow-card">
        <CardHeader className="py-3">
          <CardTitle className="text-sm font-semibold">Select Tenders to Compare (Up to 4)</CardTitle>
        </CardHeader>
        <CardContent className="py-2">
          <div className="flex flex-wrap gap-2">
            {allTenders.map((t) => {
              const active = selectedIds.includes(t.id);
              return (
                <Button
                  key={t.id}
                  variant={active ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleSelect(t.id)}
                  className="text-xs"
                >
                  {t.title.slice(0, 30)}... #{t.id}
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* AI Comparison Highlights */}
      {comparison?.insights && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          {comparison.insights.best_opportunity && (
            <Card className="shadow-card border-l-4 border-l-emerald-500">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">Best Opportunity</p>
                <p className="font-bold text-sm mt-1">{comparison.insights.best_opportunity.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{comparison.insights.best_opportunity.reason}</p>
              </CardContent>
            </Card>
          )}

          {comparison.insights.highest_risk && (
            <Card className="shadow-card border-l-4 border-l-red-500">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-red-700 dark:text-red-400">Highest Risk</p>
                <p className="font-bold text-sm mt-1">{comparison.insights.highest_risk.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{comparison.insights.highest_risk.reason}</p>
              </CardContent>
            </Card>
          )}

          {comparison.insights.lowest_financial_requirement && (
            <Card className="shadow-card border-l-4 border-l-blue-500">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-blue-700 dark:text-blue-400">Lowest Financial Req</p>
                <p className="font-bold text-sm mt-1">{comparison.insights.lowest_financial_requirement.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{comparison.insights.lowest_financial_requirement.value}</p>
              </CardContent>
            </Card>
          )}

          {comparison.insights.best_company_match && (
            <Card className="shadow-card border-l-4 border-l-purple-500">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-purple-700 dark:text-purple-400">Best Profile Match</p>
                <p className="font-bold text-sm mt-1">{comparison.insights.best_company_match.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{comparison.insights.best_company_match.match_status}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Side-by-Side Matrix Table */}
      {loading ? (
        <LoadingRows rows={8} />
      ) : error ? (
        <ErrorState error={error} />
      ) : !comparison || comparison.tenders.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Select tenders to compare"
          description="Click on at least two tenders above to generate a side-by-side comparison matrix."
        />
      ) : (
        <Card className="shadow-card">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-48 font-bold bg-muted/50">Feature / Metric</TableHead>
                    {comparison.tenders.map((item) => (
                      <TableHead key={item.tender.id} className="min-w-[220px] font-bold text-foreground">
                        {item.tender.title}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Estimated Cost</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id} className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.tender.project_cost_cr ? `₹${item.tender.project_cost_cr} Crore` : "Not identified"}
                      </TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Location</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>{item.tender.project_location || "—"}</TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">EMD Amount</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>{item.tender.emd_amount || "Not identified"}</TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Tender Fee</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>{item.tender.tender_fee || "Not identified"}</TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Min Turnover</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>
                        {item.tender.minimum_turnover || "Not identified"}
                      </TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Submission Deadline</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>{item.tender.submission_deadline || item.tender.bid_end_date || "—"}</TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Risk Level</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>
                        <Badge variant={item.tender.risk_level === "High" ? "destructive" : "secondary"}>
                          {item.tender.risk_level || "Medium"}
                        </Badge>
                      </TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Suitability Score</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id} className="font-bold text-base">
                        {item.tender.suitability_score ? `${item.tender.suitability_score} / 100` : "Not evaluated"}
                      </TableCell>
                    ))}
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-semibold bg-muted/30">Company Match</TableCell>
                    {comparison.tenders.map((item) => (
                      <TableCell key={item.tender.id}>
                        <Badge variant={item.company_match?.overall_status === "MATCH" ? "default" : "secondary"}>
                          {item.company_match?.overall_status || "Evaluated"}
                        </Badge>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
