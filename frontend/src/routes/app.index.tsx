import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  Upload,
  Award,
  DollarSign,
  Calendar,
  Layers,
  ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import { getDashboardStats } from "@/services/api";
import type { DashboardStats } from "@/types";
import { formatDate } from "@/utils/format";

import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Dashboard — TenderIQ" },
      { name: "description", content: "Tender portfolio overview, analysis status and recent activity." },
      { property: "og:title", content: "Dashboard — TenderIQ" },
      { property: "og:description", content: "Tender portfolio overview and AI analysis status." },
    ],
  }),
  component: DashboardHome,
});

function DashboardHome() {
  const activeCid = typeof window !== "undefined" ? window.localStorage.getItem("tenderiq_active_company_id") : null;
  const { data: stats, isLoading: loading, error } = useQuery({
    queryKey: ["dashboard_stats", activeCid],
    queryFn: () => getDashboardStats(activeCid ? Number(activeCid) : undefined),
    staleTime: 5000,
  });

  if (loading) return <LoadingRows rows={6} />;
  if (error) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader
        title="Tender Intelligence Dashboard"
        description="Real-time analytics, suitability scores, and portfolio risk management."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/app/upload">
                <Upload className="size-4" /> Upload Tender PDF
              </Link>
            </Button>
            <Button asChild>
              <Link to="/app/tenders/new">
                <Plus className="size-4" /> Create Tender
              </Link>
            </Button>
          </>
        }
      />

      {/* Real Analytics Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Tenders"
          value={stats?.total_tenders ?? 0}
          hint="Total tender portfolio count"
          icon={FileText}
        />
        <StatCard
          label="Active Tenders"
          value={stats?.active_tenders ?? 0}
          hint="Open tenders currently in evaluation"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Analyzed Tenders"
          value={stats?.analyzed_tenders ?? 0}
          hint="Completed local AI evaluations"
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="High Risk Tenders"
          value={stats?.high_risk_tenders ?? 0}
          hint="High severity risk flags detected"
          icon={AlertTriangle}
          tone="destructive"
        />
        <StatCard
          label="Suitable Bids"
          value={stats?.suitable_tenders ?? 0}
          hint="Suitability score >= 65/100"
          icon={Award}
          tone="success"
        />
        <StatCard
          label="Deadlines Active"
          value={stats?.deadlines_this_week ?? 0}
          hint="Deadlines tracked this period"
          icon={Calendar}
        />
        <StatCard
          label="Avg Suitability Score"
          value={`${stats?.average_suitability_score ?? 0} / 100`}
          hint="Portfolio qualification average"
          icon={Layers}
        />
        <StatCard
          label="Total Tender Value"
          value={`₹${stats?.total_tender_value_cr ?? 0} Cr`}
          hint="Combined estimated budget value"
          icon={DollarSign}
        />
      </div>

      {/* Portfolio Status Distribution & Recent Activity */}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Recent Tenders Table */}
        <Card className="shadow-card xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Tenders</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/app/tenders">
                View all <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {!stats?.recent_tenders || stats.recent_tenders.length === 0 ? (
              <EmptyState
                title="No tenders yet"
                description="Create your first tender record, then upload its PDF for AI analysis."
                action={
                  <Button asChild>
                    <Link to="/app/tenders/new">
                      <Plus className="size-4" /> Create tender
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tender Title</TableHead>
                      <TableHead>Reference / NIT</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Estimated Cost</TableHead>
                      <TableHead>Risk</TableHead>
                      <TableHead>Suitability</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.recent_tenders.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="max-w-[240px] truncate font-medium">
                          {t.title}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {t.tender_number || t.nit_number || `#${t.id}`}
                        </TableCell>
                        <TableCell className="text-xs">{t.project_location || "—"}</TableCell>
                        <TableCell className="text-xs font-semibold">
                          {t.project_cost_cr ? `₹${t.project_cost_cr} Cr` : "Not identified"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={t.risk_level === "High" ? "destructive" : "secondary"}>
                            {t.risk_level || "Medium"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-semibold text-xs">
                          {t.suitability_score ? `${t.suitability_score}/100` : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" asChild>
                            <Link to="/app/tenders/$tenderId" params={{ tenderId: String(t.id) }}>
                              View
                            </Link>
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

        {/* Risk & Status Analytics Breakdown */}
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Portfolio Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 font-semibold">Tenders by Risk Profile</p>
              <div className="space-y-2">
                {Object.entries(stats?.tenders_by_risk || {}).map(([risk, count]) => (
                  <div key={risk} className="flex justify-between items-center text-sm border-b pb-1">
                    <span>{risk} Risk</span>
                    <span className="font-bold">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 font-semibold">Tenders by Status</p>
              <div className="space-y-2">
                {Object.entries(stats?.tenders_by_status || {}).map(([st, count]) => (
                  <div key={st} className="flex justify-between items-center text-sm border-b pb-1">
                    <span className="capitalize">{st}</span>
                    <span className="font-bold">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
