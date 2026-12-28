import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/States";
import {
  useCompanies,
  useCreateCompany,
  useDeleteCompany,
  useUpdateCompany,
} from "@/hooks/useTenderData";
import type { Company, CompanyInput } from "@/types";

export const Route = createFileRoute("/app/companies")({
  head: () => ({
    meta: [
      { title: "Companies — TenderIQ" },
      { name: "description", content: "Manage the organisations and their capability profiles for tender matching." },
      { property: "og:title", content: "Companies — TenderIQ" },
      { property: "og:description", content: "Manage tender organisations and capability profiles in TenderIQ." },
    ],
  }),
  component: CompaniesPage,
});

const EMPTY: CompanyInput = {
  name: "",
  industry: "",
  email: "",
  phone: "",
  address: "",
  website: "",
  description: "",
  state: "",
  city: "",
  annual_turnover: undefined,
  net_worth: undefined,
  experience_years: undefined,
  certifications: [],
  licenses: [],
  technical_capabilities: [],
  equipment: [],
  past_projects: [],
};

/** Converts an array to a comma-separated string for text inputs */
const arr2str = (arr?: string[] | null) => (arr ?? []).join(", ");
/** Converts a comma-separated string back to an array, trimming empty values */
const str2arr = (s: string) =>
  s
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

function CompaniesPage() {
  const companies = useCompanies();
  const create = useCreateCompany();
  const update = useUpdateCompany();
  const remove = useDeleteCompany();

  const [open, setOpen] = useState(false);
  const [showCapability, setShowCapability] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState<CompanyInput & {
    certifications_str: string;
    licenses_str: string;
    technical_capabilities_str: string;
    equipment_str: string;
    past_projects_str: string;
  }>({
    ...EMPTY,
    certifications_str: "",
    licenses_str: "",
    technical_capabilities_str: "",
    equipment_str: "",
    past_projects_str: "",
  });

  const openCreate = () => {
    setEditing(null);
    setShowCapability(false);
    setForm({
      ...EMPTY,
      certifications_str: "",
      licenses_str: "",
      technical_capabilities_str: "",
      equipment_str: "",
      past_projects_str: "",
    });
    setOpen(true);
  };

  const openEdit = (company: Company) => {
    setEditing(company);
    setShowCapability(false);
    setForm({
      name: company.name ?? "",
      industry: company.industry ?? "",
      email: company.email ?? "",
      phone: company.phone ?? "",
      address: company.address ?? "",
      website: company.website ?? "",
      description: company.description ?? "",
      state: company.state ?? "",
      city: company.city ?? "",
      annual_turnover: company.annual_turnover ?? undefined,
      net_worth: company.net_worth ?? undefined,
      experience_years: company.experience_years ?? undefined,
      certifications: company.certifications ?? [],
      licenses: company.licenses ?? [],
      technical_capabilities: company.technical_capabilities ?? [],
      equipment: company.equipment ?? [],
      past_projects: company.past_projects ?? [],
      certifications_str: arr2str(company.certifications),
      licenses_str: arr2str(company.licenses),
      technical_capabilities_str: arr2str(company.technical_capabilities),
      equipment_str: arr2str(company.equipment),
      past_projects_str: arr2str(company.past_projects),
    });
    setOpen(true);
  };

  const save = () => {
    if (!form.name.trim()) return;

    const payload: CompanyInput = {
      name: form.name.trim(),
      industry: form.industry?.trim() || undefined,
      email: form.email?.trim() || undefined,
      phone: form.phone?.trim() || undefined,
      address: form.address?.trim() || undefined,
      website: form.website?.trim() || undefined,
      description: form.description?.trim() || undefined,
      state: form.state?.trim() || undefined,
      city: form.city?.trim() || undefined,
      annual_turnover: form.annual_turnover || undefined,
      net_worth: form.net_worth || undefined,
      experience_years: form.experience_years || undefined,
      certifications: str2arr(form.certifications_str ?? ""),
      licenses: str2arr(form.licenses_str ?? ""),
      technical_capabilities: str2arr(form.technical_capabilities_str ?? ""),
      equipment: str2arr(form.equipment_str ?? ""),
      past_projects: str2arr(form.past_projects_str ?? ""),
    };

    const done = () => {
      toast.success(editing ? "Company updated." : "Company added.");
      setOpen(false);
    };

    if (editing) update.mutate({ id: editing.id, data: payload }, { onSuccess: done });
    else create.mutate(payload, { onSuccess: done });
  };

  const [activeCompanyId, setActiveCompanyId] = useState<number | null>(() => {
    const saved = localStorage.getItem("tenderiq_active_company_id");
    return saved ? Number(saved) : null;
  });

  const selectActiveCompany = (id: number) => {
    setActiveCompanyId(id);
    localStorage.setItem("tenderiq_active_company_id", String(id));
    toast.success("Active company updated for tender workflows.");
  };

  const rows = companies.data ?? [];
  const selectedCompany = rows.find((c) => c.id === activeCompanyId) ?? rows[0];

  return (
    <>
      <PageHeader
        title="Companies"
        description="Organisations linked to your tenders. Capability profiles are used for AI bid suitability matching."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Add company
          </Button>
        }
      />

      {/* ── Active Company Banner ── */}
      {selectedCompany && (
        <Card className="mb-6 border-primary/30 bg-primary/5 shadow-card">
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                <Building2 className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-bold tracking-wider text-muted-foreground">Default Active Company for Tenders</span>
                  <Badge variant="outline" className="text-[10px]">ID #{selectedCompany.id}</Badge>
                </div>
                <h3 className="font-semibold text-base text-foreground mt-0.5">{selectedCompany.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedCompany.annual_turnover ? `Turnover: ₹${selectedCompany.annual_turnover} Cr` : "No turnover set"} •{" "}
                  {selectedCompany.experience_years ? `Experience: ${selectedCompany.experience_years} yrs` : "No experience set"} •{" "}
                  {selectedCompany.state || "State unspecified"}
                </p>
              </div>
            </div>
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">Active Selection</Badge>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-card">
        <CardContent className="p-4 md:p-6">
          {companies.isLoading ? (
            <LoadingRows />
          ) : companies.isError ? (
            <ErrorState error={companies.error} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No companies yet"
              description="Add the organisation bidding on tenders with their full capability profile for AI analysis."
              action={<Button onClick={openCreate}>Add company</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Profile Status</TableHead>
                    <TableHead>Turnover (₹ Cr)</TableHead>
                    <TableHead>Experience (yrs)</TableHead>
                    <TableHead>State</TableHead>
                    <TableHead>Capabilities</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((company) => {
                    const isSelected = (activeCompanyId === company.id) || (!activeCompanyId && selectedCompany?.id === company.id);
                    const isComplete = Boolean(company.annual_turnover != null || company.experience_years != null);

                    return (
                      <TableRow key={company.id} className={isSelected ? "bg-muted/50 font-medium" : ""}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[11px]">
                            #{company.id}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-foreground">{company.name}</div>
                          <div className="text-xs text-muted-foreground">{company.industry || "—"}</div>
                        </TableCell>
                        <TableCell>
                          {isComplete ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                              Complete Profile
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-muted-foreground text-[10px]">
                              Incomplete Profile
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{company.annual_turnover ? `₹${company.annual_turnover} Cr` : "—"}</TableCell>
                        <TableCell>{company.experience_years ? `${company.experience_years} yrs` : "—"}</TableCell>
                        <TableCell>{company.state || "—"}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {(company.certifications ?? []).slice(0, 2).map((c) => (
                              <Badge key={c} variant="secondary" className="text-[10px] px-1.5 py-0">{c}</Badge>
                            ))}
                            {(company.certifications ?? []).length > 2 && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                +{(company.certifications ?? []).length - 2} more
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {isSelected ? (
                            <Button variant="secondary" size="sm" className="mr-2 text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 pointer-events-none">
                              Selected
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" className="mr-2 text-xs" onClick={() => selectActiveCompany(company.id)}>
                              Select
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => openEdit(company)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              remove.mutate(company.id, {
                                onSuccess: () => toast.success("Company deleted."),
                              })
                            }
                          >
                            <Trash2 className="size-4" />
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit company" : "Add company"}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Fill in the capability profile so TenderIQ's AI can accurately match this company to tenders.
            </p>
          </DialogHeader>

          <div className="grid gap-4">
            {/* ── Basic Info ── */}
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b pb-1">
              Basic Information
            </p>
            <div>
              <Label htmlFor="co-name">Company Name *</Label>
              <Input
                id="co-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Acme Infrastructure Ltd."
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="co-industry">Industry / Sector</Label>
                <Input
                  id="co-industry"
                  value={form.industry ?? ""}
                  onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  placeholder="Construction, Roads, Irrigation..."
                />
              </div>
              <div>
                <Label htmlFor="co-email">Email</Label>
                <Input
                  id="co-email"
                  type="email"
                  value={form.email ?? ""}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="co-phone">Phone</Label>
                <Input
                  id="co-phone"
                  value={form.phone ?? ""}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="co-website">Website</Label>
                <Input
                  id="co-website"
                  value={form.website ?? ""}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="co-state">State</Label>
                <Input
                  id="co-state"
                  value={form.state ?? ""}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="Maharashtra"
                />
              </div>
              <div>
                <Label htmlFor="co-city">City</Label>
                <Input
                  id="co-city"
                  value={form.city ?? ""}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="co-address">Address</Label>
              <Input
                id="co-address"
                value={form.address ?? ""}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="co-desc">Description</Label>
              <Textarea
                id="co-desc"
                rows={2}
                value={form.description ?? ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {/* ── Capability Profile (collapsible) ── */}
            <button
              type="button"
              className="flex items-center justify-between w-full text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b pb-1 hover:text-foreground transition-colors"
              onClick={() => setShowCapability(!showCapability)}
            >
              Capability Profile (used for AI bid matching)
              {showCapability ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            {showCapability && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="co-turnover">Annual Turnover (₹ Crore)</Label>
                  <Input
                    id="co-turnover"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.annual_turnover ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, annual_turnover: e.target.value ? Number(e.target.value) : undefined })
                    }
                    placeholder="50"
                  />
                </div>
                <div>
                  <Label htmlFor="co-networth">Net Worth (₹ Crore)</Label>
                  <Input
                    id="co-networth"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.net_worth ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, net_worth: e.target.value ? Number(e.target.value) : undefined })
                    }
                    placeholder="20"
                  />
                </div>
                <div>
                  <Label htmlFor="co-exp">Years of Experience</Label>
                  <Input
                    id="co-exp"
                    type="number"
                    min="0"
                    step="1"
                    value={form.experience_years ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, experience_years: e.target.value ? Number(e.target.value) : undefined })
                    }
                    placeholder="10"
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="co-certs">
                    Certifications{" "}
                    <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span>
                  </Label>
                  <Input
                    id="co-certs"
                    value={form.certifications_str ?? ""}
                    onChange={(e) => setForm({ ...form, certifications_str: e.target.value })}
                    placeholder="ISO 9001, ISO 14001, OHSAS 18001"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="co-licenses">
                    Licenses / Registrations{" "}
                    <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span>
                  </Label>
                  <Input
                    id="co-licenses"
                    value={form.licenses_str ?? ""}
                    onChange={(e) => setForm({ ...form, licenses_str: e.target.value })}
                    placeholder="Class AA Contractor, PWD Registration"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="co-tech">
                    Technical Capabilities{" "}
                    <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span>
                  </Label>
                  <Input
                    id="co-tech"
                    value={form.technical_capabilities_str ?? ""}
                    onChange={(e) => setForm({ ...form, technical_capabilities_str: e.target.value })}
                    placeholder="Road construction, Bridge building, Tunneling"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="co-equip">
                    Equipment Owned{" "}
                    <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span>
                  </Label>
                  <Input
                    id="co-equip"
                    value={form.equipment_str ?? ""}
                    onChange={(e) => setForm({ ...form, equipment_str: e.target.value })}
                    placeholder="Excavator, Paver, Compactor, Batching Plant"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="co-projects">
                    Past Similar Projects{" "}
                    <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span>
                  </Label>
                  <Textarea
                    id="co-projects"
                    rows={2}
                    value={form.past_projects_str ?? ""}
                    onChange={(e) => setForm({ ...form, past_projects_str: e.target.value })}
                    placeholder="NH-48 widening 45 Cr, Pune Ring Road Phase 2 120 Cr"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={save}
              disabled={!form.name.trim() || create.isPending || update.isPending}
            >
              {editing ? "Save changes" : "Add company"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
