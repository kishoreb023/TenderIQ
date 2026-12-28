import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { useCompanies } from "@/hooks/useTenderData";
import type { Tender, TenderInput } from "@/types";

const STATUSES = [
  "Open",
  "Under Review",
  "Submitted",
  "Awarded",
  "Closed",
  "Cancelled",
];

function dateValue(value?: string | null): string {
  if (!value) return "";
  return String(value).slice(0, 10);
}

type FormState = {
  title: string;
  tender_number: string;
  nit_number: string;
  description: string;
  company_id: string;
  project_location: string;
  project_length_km: string;
  project_cost_cr: string;
  bid_amount: string;
  emd_amount: string;
  tender_fee: string;
  performance_security: string;
  minimum_turnover: string;
  minimum_experience: string;
  status: string;
  tender_date: string;
  bid_start_date: string;
  bid_end_date: string;
  bid_opening_date: string;
  submission_deadline: string;
};

export function TenderForm({
  tender,
  submitting = false,
  submitLabel = "Save tender",
  onSubmit,
  onCancel,
}: {
  tender?: Tender | null;
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (data: TenderInput) => void;
  onCancel?: () => void;
}) {
  const companies = useCompanies();

  const [form, setForm] = useState<FormState>({
    title: tender?.title ?? "",
    tender_number: tender?.tender_number ?? "",
    nit_number: tender?.nit_number ?? "",
    description: tender?.description ?? "",
    company_id:
      tender?.company_id != null
        ? String(tender.company_id)
        : (localStorage.getItem("tenderiq_active_company_id") || ""),
    project_location: tender?.project_location ?? "",


    project_length_km:
      tender?.project_length_km != null
        ? String(tender.project_length_km)
        : "",

    project_cost_cr:
      tender?.project_cost_cr != null
        ? String(tender.project_cost_cr)
        : "",

    bid_amount:
      tender?.bid_amount != null
        ? String(tender.bid_amount)
        : "",

    emd_amount: tender?.emd_amount ?? "",
    tender_fee: tender?.tender_fee ?? "",
    performance_security: tender?.performance_security ?? "",
    minimum_turnover: tender?.minimum_turnover ?? "",
    minimum_experience: tender?.minimum_experience ?? "",

    status: tender?.status ?? "Open",

    tender_date: dateValue(tender?.tender_date),
    bid_start_date: dateValue(tender?.bid_start_date),
    bid_end_date: dateValue(tender?.bid_end_date),
    bid_opening_date: dateValue(tender?.bid_opening_date),
    submission_deadline: dateValue(tender?.submission_deadline),
  });

  const setField = (key: keyof FormState, value: string) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim()) {
      return;
    }

    const payload: TenderInput = {
      title: form.title.trim(),

      company_id: form.company_id
        ? Number(form.company_id)
        : null,

      tender_number: form.tender_number.trim() || undefined,
      nit_number: form.nit_number.trim() || undefined,
      description: form.description.trim() || undefined,
      project_location: form.project_location.trim() || undefined,

      project_length_km: form.project_length_km.trim()
        ? Number(form.project_length_km)
        : null,

      project_cost_cr: form.project_cost_cr.trim()
        ? Number(form.project_cost_cr)
        : null,

      bid_amount: form.bid_amount.trim()
        ? Number(form.bid_amount)
        : null,

      emd_amount: form.emd_amount.trim() || undefined,
      tender_fee: form.tender_fee.trim() || undefined,
      performance_security: form.performance_security.trim() || undefined,
      minimum_turnover: form.minimum_turnover.trim() || undefined,
      minimum_experience: form.minimum_experience.trim() || undefined,

      tender_date: form.tender_date || undefined,
      bid_start_date: form.bid_start_date || undefined,
      bid_end_date: form.bid_end_date || undefined,
      bid_opening_date: form.bid_opening_date || undefined,
      submission_deadline: form.submission_deadline || undefined,

      status: form.status,
    };

    onSubmit(payload);
  };

  return (
    <Card className="shadow-card">
      <CardContent className="p-5 md:p-6">
        <form className="grid gap-6" onSubmit={handleSubmit}>

          {/* ═══ SECTION: Identification ═══ */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3 border-b pb-1">
              Identification
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {/* Tender title */}
              <div className="md:col-span-2">
                <Label htmlFor="title">Tender title *</Label>
                <Input
                  id="title"
                  required
                  value={form.title}
                  onChange={(event) => setField("title", event.target.value)}
                  placeholder="Construction of rural road package IV"
                />
              </div>

              {/* Tender reference number */}
              <div>
                <Label htmlFor="tender_number">Tender Reference Number</Label>
                <Input
                  id="tender_number"
                  value={form.tender_number}
                  onChange={(event) => setField("tender_number", event.target.value)}
                  placeholder="NHAI/2024/PKG-IV"
                />
              </div>

              {/* NIT Number */}
              <div>
                <Label htmlFor="nit_number">NIT / Bid Number</Label>
                <Input
                  id="nit_number"
                  value={form.nit_number}
                  onChange={(event) => setField("nit_number", event.target.value)}
                  placeholder="NIT/2024/WD/001"
                />
              </div>

              {/* Company */}
              <div>
                <Label htmlFor="company">Organisation / Company</Label>
                <Select
                  value={form.company_id}
                  onValueChange={(value) => setField("company_id", value)}
                >
                  <SelectTrigger id="company">
                    <SelectValue
                      placeholder={
                        companies.isLoading ? "Loading companies..." : "Select company"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(companies.data ?? []).map((company) => {
                      const details = [
                        company.annual_turnover ? `₹${company.annual_turnover} Cr` : null,
                        company.experience_years ? `${company.experience_years} yrs` : null,
                        company.state || null
                      ].filter(Boolean).join(" | ");

                      return (
                        <SelectItem key={company.id} value={String(company.id)}>
                          <span className="font-medium">{company.name}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            (ID #{company.id}) {details ? `— ${details}` : "— Incomplete Profile"}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>

                </Select>
              </div>

              {/* Status */}
              <div>
                <Label htmlFor="status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setField("status", value)}
                >
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Project Details ═══ */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3 border-b pb-1">
              Project Details
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label htmlFor="project_location">Project Location</Label>
                <Input
                  id="project_location"
                  value={form.project_location}
                  onChange={(event) => setField("project_location", event.target.value)}
                  placeholder="District, State"
                />
              </div>

              <div>
                <Label htmlFor="project_length_km">Project Length (km)</Label>
                <Input
                  id="project_length_km"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.project_length_km}
                  onChange={(event) => setField("project_length_km", event.target.value)}
                  placeholder="15.5"
                />
              </div>

              <div>
                <Label htmlFor="project_cost_cr">Estimated Cost (₹ Crore)</Label>
                <Input
                  id="project_cost_cr"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.project_cost_cr}
                  onChange={(event) => setField("project_cost_cr", event.target.value)}
                  placeholder="30"
                />
              </div>

              <div>
                <Label htmlFor="bid_amount">
                  Bid / Quoted Amount (₹ Crore)
                  <span className="ml-1 text-muted-foreground text-xs font-normal">— only if actually quoted</span>
                </Label>
                <Input
                  id="bid_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.bid_amount}
                  onChange={(event) => setField("bid_amount", event.target.value)}
                  placeholder="Leave blank if not submitted yet"
                />
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Financial Details ═══ */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3 border-b pb-1">
              Financial & Fee Details
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="emd_amount">EMD / Bid Security</Label>
                <Input
                  id="emd_amount"
                  value={form.emd_amount}
                  onChange={(event) => setField("emd_amount", event.target.value)}
                  placeholder="₹2,00,000 or 1% of tender value"
                />
              </div>

              <div>
                <Label htmlFor="tender_fee">Tender Document Fee</Label>
                <Input
                  id="tender_fee"
                  value={form.tender_fee}
                  onChange={(event) => setField("tender_fee", event.target.value)}
                  placeholder="₹5,000"
                />
              </div>

              <div>
                <Label htmlFor="performance_security">Performance Security / Guarantee</Label>
                <Input
                  id="performance_security"
                  value={form.performance_security}
                  onChange={(event) => setField("performance_security", event.target.value)}
                  placeholder="5% of contract value"
                />
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Eligibility Criteria ═══ */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3 border-b pb-1">
              Eligibility Criteria
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="minimum_turnover">Minimum Turnover Requirement</Label>
                <Input
                  id="minimum_turnover"
                  value={form.minimum_turnover}
                  onChange={(event) => setField("minimum_turnover", event.target.value)}
                  placeholder="₹15 Crore per year"
                />
              </div>

              <div>
                <Label htmlFor="minimum_experience">Minimum Experience Requirement</Label>
                <Input
                  id="minimum_experience"
                  value={form.minimum_experience}
                  onChange={(event) => setField("minimum_experience", event.target.value)}
                  placeholder="5 years in similar work"
                />
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Important Dates ═══ */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3 border-b pb-1">
              Important Dates
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label htmlFor="tender_date">Publication Date</Label>
                <Input
                  id="tender_date"
                  type="date"
                  value={form.tender_date}
                  onChange={(event) => setField("tender_date", event.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="bid_start_date">Bid Start Date</Label>
                <Input
                  id="bid_start_date"
                  type="date"
                  value={form.bid_start_date}
                  onChange={(event) => setField("bid_start_date", event.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="submission_deadline">Submission Deadline</Label>
                <Input
                  id="submission_deadline"
                  type="date"
                  value={form.submission_deadline}
                  onChange={(event) => setField("submission_deadline", event.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="bid_end_date">Bid End / Last Date</Label>
                <Input
                  id="bid_end_date"
                  type="date"
                  value={form.bid_end_date}
                  onChange={(event) => setField("bid_end_date", event.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="bid_opening_date">Bid Opening Date</Label>
                <Input
                  id="bid_opening_date"
                  type="date"
                  value={form.bid_opening_date}
                  onChange={(event) => setField("bid_opening_date", event.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label htmlFor="description">Description / Scope of Work</Label>
            <Textarea
              id="description"
              rows={4}
              value={form.description}
              onChange={(event) => setField("description", event.target.value)}
              placeholder="Brief description of the work, scope, or additional notes..."
            />
          </div>

          {/* Buttons */}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={submitting || !form.title.trim()}
            >
              {submitting ? "Saving..." : submitLabel}
            </Button>

            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}