import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import { useCompanies, useTenders } from "@/hooks/useTenderData";
import { formatCurrency, formatDate } from "@/utils/format";

export const Route = createFileRoute("/app/tenders/")({
  head: () => ({
    meta: [
      { title: "Tenders — TenderIQ" },
      { name: "description", content: "Manage every tender record tracked in your TenderIQ workspace." },
      { property: "og:title", content: "Tenders — TenderIQ" },
      { property: "og:description", content: "Manage tender records and their documents." },
    ],
  }),
  component: TendersPage,
});

function TendersPage() {
  const tenders = useTenders();
  const companies = useCompanies();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const list = tenders.data ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((t) =>
      [t.title, t.tender_number, t.project_location, t.status]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [tenders.data, query]);

  const renderCompanyCell = (id?: number | null) => {
    if (!id) return "—";
    const comp = companies.data?.find((c) => c.id === id);
    if (!comp) return `ID #${id}`;
    return (
      <div className="flex items-center gap-1.5">
        <span>{comp.name}</span>
        <Badge variant="outline" className="text-[10px] px-1 py-0 font-mono">
          #{comp.id}
        </Badge>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Tenders"
        description="All tender records available in the TenderIQ backend."
        actions={
          <Button asChild>
            <Link to="/app/tenders/new">
              <Plus className="size-4" /> New Tender
            </Link>
          </Button>
        }
      />
      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search tenders..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {tenders.isLoading ? (
            <LoadingRows />
          ) : tenders.isError ? (
            <ErrorState error={tenders.error} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No tenders found"
              description="Create a tender record to start uploading documents and running AI analysis."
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
                    <TableHead>Tender</TableHead>
                    <TableHead>Number</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((tender) => (
                    <TableRow key={tender.id}>
                      <TableCell className="max-w-[280px] truncate font-medium">{tender.title}</TableCell>
                      <TableCell className="text-muted-foreground">{tender.tender_number || "—"}</TableCell>
                      <TableCell>{renderCompanyCell(tender.company_id)}</TableCell>

                      <TableCell>{tender.project_location || "—"}</TableCell>
                      <TableCell>{formatCurrency(tender.project_cost_cr)}</TableCell>
                      <TableCell>{formatDate(tender.bid_end_date)}</TableCell>
                      <TableCell><Badge variant="secondary">{tender.status || "Open"}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to="/app/tenders/$tenderId" params={{ tenderId: String(tender.id) }}>
                            Open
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
    </>
  );
}
