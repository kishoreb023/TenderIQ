/**
 * TenderIQ domain types.
 */

export interface Company {
  id: number;
  name: string;
  industry?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  description?: string | null;
  state?: string | null;
  city?: string | null;
  annual_turnover?: number | null;
  net_worth?: number | null;
  experience_years?: number | null;
  certifications?: string[] | null;
  licenses?: string[] | null;
  technical_capabilities?: string[] | null;
  equipment?: string[] | null;
  past_projects?: string[] | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CompanyInput {
  name: string;
  industry?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  address?: string | undefined;
  website?: string | undefined;
  description?: string | undefined;
  state?: string | undefined;
  city?: string | undefined;
  annual_turnover?: number | undefined;
  net_worth?: number | undefined;
  experience_years?: number | undefined;
  certifications?: string[] | undefined;
  licenses?: string[] | undefined;
  technical_capabilities?: string[] | undefined;
  equipment?: string[] | undefined;
  past_projects?: string[] | undefined;
}

export interface TenderDocument {
  id: number;
  tender_id: number;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size?: number | null;
  extracted_text?: string | null;
  extraction_status?: "text_extracted" | "ocr_used" | "insufficient_text" | "extraction_failed" | null;
  page_count?: number | null;
  uploaded_at: string;
  created_at?: string | null;
}

export interface SourceReference {
  value?: string | number | null;
  page?: number | null;
  source_text?: string | null;
}

export interface TenderOverview {
  tender_number?: string | SourceReference | null;
  nit_number?: string | SourceReference | null;
  tender_reference_number?: string | SourceReference | null;
  tender_id?: string | SourceReference | null;
  title?: string | SourceReference | null;
  issuing_authority?: string | SourceReference | null;
  department?: string | SourceReference | null;
  organisation?: string | SourceReference | null;
  client?: string | SourceReference | null;
  project_name?: string | SourceReference | null;
  project_location?: string | SourceReference | null;
  state?: string | SourceReference | null;
  district?: string | SourceReference | null;
  city?: string | SourceReference | null;
  project_length_km?: number | SourceReference | null;
  project_area?: string | SourceReference | null;
  project_duration?: string | SourceReference | null;
  completion_period?: string | SourceReference | null;
  tender_type?: string | SourceReference | null;
  procurement_type?: string | SourceReference | null;
  contract_type?: string | SourceReference | null;
  sector?: string | SourceReference | null;
  category?: string | SourceReference | null;
}

export interface FinancialDetails {
  estimated_cost?: string | SourceReference | null;
  estimated_cost_cr?: number | SourceReference | null;
  tender_value?: string | SourceReference | null;
  project_cost?: string | SourceReference | null;
  contract_value?: string | SourceReference | null;
  bid_amount?: string | SourceReference | null; // NULL if not quoted by bidder
  quoted_amount?: string | SourceReference | null;
  suggested_bid_amount?: string | null; // Single AI-estimated bid amount based on verified cost data
  suggested_bid_range?: string | null; // AI-estimated range based on tender value
  emd_amount?: string | SourceReference | null;
  emd?: string | SourceReference | null;
  bid_security?: string | SourceReference | null;
  earnest_money?: string | SourceReference | null;
  tender_fee?: string | SourceReference | null;
  processing_fee?: string | SourceReference | null;
  performance_security?: string | SourceReference | null;
  performance_guarantee?: string | SourceReference | null;
  security_deposit?: string | SourceReference | null;
  gst?: string | SourceReference | null;
  taxes?: string | SourceReference | null;
  payment_terms?: string | SourceReference | null;
}

export interface ImportantDates {
  tender_date?: string | SourceReference | null;
  publication_date?: string | SourceReference | null;
  document_download_start?: string | SourceReference | null;
  document_download_end?: string | SourceReference | null;
  bid_start_date?: string | SourceReference | null;
  bid_end_date?: string | SourceReference | null;
  submission_deadline?: string | SourceReference | null;
  pre_bid_meeting_date?: string | SourceReference | null;
  pre_bid_meeting_location?: string | SourceReference | null;
  technical_bid_opening_date?: string | SourceReference | null;
  financial_bid_opening_date?: string | SourceReference | null;
  bid_opening_date?: string | SourceReference | null;
  award_date?: string | SourceReference | null;
}

export interface EligibilityRequirements {
  minimum_turnover?: string | SourceReference | null;
  average_turnover?: string | SourceReference | null;
  net_worth_requirement?: string | SourceReference | null;
  minimum_experience?: string | SourceReference | null;
  similar_work_experience?: string | SourceReference | null;
  years_of_experience?: string | SourceReference | null;
  technical_qualification?: string | SourceReference | null;
  financial_qualification?: string | SourceReference | null;
  licenses?: string[];
  certifications?: string[];
  manpower_requirement?: string | SourceReference | null;
  equipment_requirement?: string | SourceReference | null;
  registration_requirement?: string | SourceReference | null;
  geographic_requirement?: string | SourceReference | null;
  consortium_allowed?: boolean | string | SourceReference | null;
  subcontracting_allowed?: boolean | string | SourceReference | null;
  other_eligibility_conditions?: string[];
}

export interface TechnicalRequirements {
  scope_of_work?: string[];
  technical_specifications?: string[];
  equipment?: string[];
  manpower?: string[];
  materials?: string[];
  testing_requirements?: string[];
  quality_standards?: string[];
  safety_requirements?: string[];
  environmental_requirements?: string[];
  deliverables?: string[];
  milestones?: string[];
  maintenance_requirements?: string[];
  warranty_requirements?: string[];
}

export type RiskSeverity = "Low" | "Medium" | "High" | "critical" | "high" | "medium" | "low" | "unknown";

export interface RiskItem {
  risk: string;
  severity: RiskSeverity;
  reason?: string;
  source?: string;
  page?: number | null;
}

export interface BidChecklistItem {
  task: string;
  priority: "High" | "Medium" | "Low";
  status: "Pending" | "In Progress" | "Completed" | "Not Applicable";
  id?: string | number;
}

export type CategoryMatchStatus = "MATCH" | "PARTIAL MATCH" | "MISMATCH" | "NOT IDENTIFIED" | "INSUFFICIENT COMPANY INFORMATION";

export interface CategoryMatch {
  status: CategoryMatchStatus;
  reason: string;
}

export interface CompanyMatch {
  overall_status: CategoryMatchStatus;
  experience?: CategoryMatch;
  turnover?: CategoryMatch;
  net_worth?: CategoryMatch;
  technical?: CategoryMatch;
  certifications?: CategoryMatch;
  licenses?: CategoryMatch;
  manpower?: CategoryMatch;
  equipment?: CategoryMatch;
  location?: CategoryMatch;
  registrations?: CategoryMatch;
}

export interface SuitabilityScore {
  overall_score: number;
  eligibility_score: number;
  technical_score: number;
  financial_score: number;
  experience_score: number;
  timeline_score: number;
  risk_score: number;
  score_breakdown: Array<{
    category: string;
    score: number;
    max_score: number;
    weight: string;
    explanation: string;
  }>;
}

export interface BidDecision {
  recommendation: "Proceed" | "Review Carefully" | "Do Not Proceed";
  reason: string;
  confidence: "High" | "Medium" | "Low";
}

export interface StructuredAnalysisPayload {
  executive_summary?: string;
  summary?: string;
  tender_overview?: TenderOverview;
  financial_details?: FinancialDetails;
  important_dates?: ImportantDates;
  eligibility?: EligibilityRequirements;
  technical_requirements?: TechnicalRequirements;
  required_documents?: string[];
  important_points?: string[];
  risks?: RiskItem[];
  missing_information?: string[];
  bid_checklist?: BidChecklistItem[] | string[];
  bid_decision?: BidDecision;
  company_match?: CompanyMatch;
  suitability_score?: SuitabilityScore;
}

export interface TenderAnalysis {
  id: number;
  tender_id: number;
  document_id: number;
  created_at: string;
  analysis_text?: StructuredAnalysisPayload | Record<string, unknown>;
  summary: string;
  key_requirements: string[];
  important_points: string[];
  risks: RiskItem[];
  missing_information: string[];
  bid_checklist: BidChecklistItem[];
  tender_overview?: TenderOverview;
  financial_details?: FinancialDetails;
  important_dates?: ImportantDates;
  eligibility?: EligibilityRequirements;
  technical_requirements?: TechnicalRequirements;
  required_documents?: string[];
  company_match?: CompanyMatch;
  suitability_score?: SuitabilityScore;
  bid_decision?: BidDecision;
  source_references?: Record<string, SourceReference>;
  details: Record<string, Record<string, string | null>>;
  raw?: Record<string, unknown>;
}

export interface Tender {
  id: number;
  title: string;
  description?: string | null;
  company_id?: number | null;
  company?: Company | null;
  tender_number?: string | null;
  nit_number?: string | null;
  issuing_authority?: string | null;
  department?: string | null;
  tender_date?: string | null;
  project_location?: string | null;
  project_length_km?: number | null;
  project_cost_cr?: number | null;
  bid_amount?: number | null; // Nullable
  emd_amount?: string | null;
  tender_fee?: string | null;
  performance_security?: string | null;
  minimum_turnover?: string | null;
  minimum_experience?: string | null;
  submission_deadline?: string | null;
  bid_start_date?: string | null;
  bid_end_date?: string | null;
  bid_opening_date?: string | null;
  status?: string | null;
  risk_level?: "Low" | "Medium" | "High" | null;
  suitability_score?: number | null;
  tender_source_link?: string | null;
  source_url?: string | null;
  creation_source?: string | null;
  verification_status?: string | null;
  documents?: TenderDocument[];
  created_at?: string | null;
}

export interface TenderInput {
  title: string;
  description?: string | undefined;
  company_id?: number | null | undefined;
  tender_number?: string | undefined;
  nit_number?: string | undefined;
  tender_date?: string | undefined;
  project_location?: string | undefined;
  project_length_km?: number | null | undefined;
  project_cost_cr?: number | null | undefined;
  bid_amount?: number | null | undefined;
  emd_amount?: string | undefined;
  tender_fee?: string | undefined;
  performance_security?: string | undefined;
  minimum_turnover?: string | undefined;
  minimum_experience?: string | undefined;
  submission_deadline?: string | undefined;
  bid_start_date?: string | undefined;
  bid_end_date?: string | undefined;
  bid_opening_date?: string | undefined;
  status?: string | undefined;
}

export interface TenderComparison {
  tenders: Array<{
    tender: Tender;
    analysis?: TenderAnalysis | null;
    suitability_score?: SuitabilityScore | null;
    company_match?: CompanyMatch | null;
  }>;
  insights: {
    best_opportunity?: { tender_id: number; title: string; reason: string } | null;
    highest_risk?: { tender_id: number; title: string; reason: string } | null;
    lowest_financial_requirement?: { tender_id: number; title: string; value: string } | null;
    closest_deadline?: { tender_id: number; title: string; deadline: string } | null;
    best_company_match?: { tender_id: number; title: string; match_status: string } | null;
  };
}

export interface DashboardStats {
  total_tenders: number;
  active_tenders: number;
  analyzed_tenders: number;
  high_risk_tenders: number;
  suitable_tenders: number;
  deadlines_this_week: number;
  average_suitability_score: number;
  total_tender_value_cr: number;
  tenders_by_status: Record<string, number>;
  tenders_by_risk: Record<string, number>;
  recent_tenders: Tender[];
}

export interface StoredReport {
  id: string;
  tenderId: number | null;
  tenderTitle: string;
  documentId: number;
  documentName: string;
  generatedAt: string;
  analysisStatus: string;
}