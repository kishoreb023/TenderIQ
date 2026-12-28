import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { generateAnalysisReport } from "./reportGenerator";

const longTitle = "NATIONAL HIGHWAYS AUTHORITY OF INDIA (NHAI) - CONSTRUCTION OF 8-LANE ELEVATED ACCESS CONTROLLED CORRIDOR FROM KM 12+400 TO KM 45+800 INCLUDING MAJOR BRIDGES, INTERCHANGES, TOLL PLAZAS AND SMART TRAFFIC MANAGEMENT SYSTEM IN MAHARASHTRA";

const mockInput = {
  tender: {
    id: 101,
    company_id: 1,
    title: longTitle,
    description: "Detailed engineering, procurement, construction (EPC) contract for 33.4 km access controlled expressway with 4 major flyovers, 12 vehicular underpasses, 2 ROBs, and state-of-the-art tolling systems. Total estimated construction timeline is 36 months followed by 5 years of maintenance.",
    status: "active",
    created_at: new Date().toISOString(),
    tender_number: "NHAI/HQ/MH/EPC-2026/CORRIDOR-08",
    nit_number: "NIT-NHAI-2026-AUG-9876543210-VOL2",
    issuing_authority: "National Highways Authority of India, Regional Office Mumbai",
    department: "Highway Development & Project Management Division IV",
    tender_type: "Global Competitive Bidding (Two Envelope System)",
    tender_date: "2026-08-01",
    project_location: "Mumbai-Thane Expressway Extension, Maharashtra, India",
    project_length_km: 33.4,
    project_cost_cr: 1450.5,
    bid_amount: 1420.0,
    emd_amount: "Rs. 14.50 Crore (Bank Guarantee / Online Transfer)",
    tender_fee: "Rs. 50,000 + 18% GST (Non-refundable)",
    performance_security: "5% of Contract Value within 14 days of LOA",
    submission_deadline: "2026-09-30 17:00 IST",
    bid_start_date: "2026-08-15",
    bid_end_date: "2026-09-30",
    bid_opening_date: "2026-10-01 11:30 IST",
    minimum_turnover: "Rs. 450.0 Crore average annual turnover in last 3 financial years",
    minimum_experience: "Completion of at least 2 highway/elevated corridor projects of >= Rs. 600 Crore each",
    tender_source_link: "https://eprocure.gov.in/eprocure/app?page=FrontEndTenderDetails&service=page&sf=1234567890123456789012345678901234567890",
    source_url: "https://eprocure.gov.in/eprocure/app?page=FrontEndTenderDetails&service=page&sf=1234567890123456789012345678901234567890",
    creation_source: "PDF_AUTOMATIC",
    verification_status: "VERIFIED",
    risk_level: "Medium",
    suitability_score: 82.5
  },
  document: {
    id: 202,
    tender_id: 101,
    file_name: "NHAI_Elevated_Corridor_Detailed_Tender_Notice_2026_Final.pdf",
    file_path: "uploads/test.pdf",
    file_type: "application/pdf",
    file_size: 4850000,
    created_at: new Date().toISOString(),
  },
  analysis: {
    id: 303,
    tender_id: 101,
    document_id: 202,
    created_at: new Date().toISOString(),
    summary: "Comprehensive evaluation of the NHAI elevated expressway contract. The project involves high-volume civil infrastructure, pre-stressed concrete girders, intelligent traffic control systems, and strict environmental compliance. The company meets the annual turnover and technical execution capability criteria with strong bid suitability.",
    key_requirements: [
      "Average Annual Financial Turnover of at least Rs. 450 Crore in the last 3 financial years (FY 2023-24, FY 2024-25, FY 2025-26).",
      "Successful completion of 1 single highway/elevated structure work of value >= Rs. 1,000 Crore, OR 2 works of >= Rs. 600 Crore each in last 7 years.",
      "Bidder must own or furnish lease commitment for at least 2 automated hot mix plants, 4 concrete batching plants (min 60 cum/hr capacity), and 2 launching gantries.",
      "Joint Venture (JV) permitted up to maximum of 2 partners, with Lead Partner holding at least 51% equity share.",
      "Submission of EMD of Rs. 14.50 Crore in form of Bank Guarantee from any Scheduled Commercial Bank valid for 180 days from bid submission date."
    ],
    important_points: [
      "Pre-bid conference scheduled for August 28, 2026 at 11:00 AM IST at NHAI Regional Office, Mumbai.",
      "Defect Liability Period (DLP) is fixed at 5 years from issuance of Taking-Over Certificate.",
      "Price adjustment clause (escalation) is applicable for cement, steel, bitumen, labor, and fuel as per IRC standard formulas.",
      "Liquidated Damages (LD) capped at 0.05% per day up to maximum 10% of total contract price for delays."
    ],
    risks: [
      {
        risk: "Land acquisition and ROW availability along 4.2 km stretch between Km 22+000 and Km 26+200 is currently under statutory clearance.",
        severity: "high",
        reason: "Delay in handing over unencumbered ROW may impact launching gantry movement and foundation piling schedules."
      },
      {
        risk: "Strict environmental mitigation required near coastal regulation zone (CRZ-II) alignment.",
        severity: "medium",
        reason: "Requires continuous ambient noise monitoring and non-disruptive night construction methods."
      },
      {
        risk: "Traffic diversion on existing heavily congested expressway during girder launching operations.",
        severity: "medium",
        reason: "Permissions required from City Traffic Police department with mandatory night-window blocks (1:00 AM to 5:00 AM)."
      }
    ],
    missing_information: [
      "Utility shifting estimates for high-voltage 220kV power lines between Km 15+000 and Km 18+000 not finalized in NIT document.",
      "Geotechnical soil borehole test report for Pier P-45 to Pier P-60 pending final clearance."
    ],
    bid_checklist: [
      { task: "Obtain original Bank Guarantee for Rs. 14.50 Cr EMD from SBI/HDFC Bank", priority: "High", status: "In Progress" },
      { task: "Prepare JV Agreement & Power of Attorney documentation (if bidding in consortium)", priority: "High", status: "Pending" },
      { task: "Compile Audited Balance Sheets & CA Turnover Certificates for FY23, FY24, FY25", priority: "High", status: "Completed" },
      { task: "Submit Technical Experience Certificates signed by Superintending Engineer or above", priority: "Medium", status: "In Progress" },
      { task: "Upload signed Integrity Pact and Non-Blacklisting Affidavit on E-Procurement Portal", priority: "High", status: "Pending" }
    ],
    tender_overview: {
      tender_number: "NHAI/HQ/MH/EPC-2026/CORRIDOR-08",
      issuing_authority: "National Highways Authority of India",
      project_location: "Mumbai-Thane Expressway Extension, Maharashtra",
      source_url: "https://eprocure.gov.in/eprocure/app?page=FrontEndTenderDetails&service=page&sf=1234567890123456789012345678901234567890"
    },
    financial_details: {
      estimated_cost: "Rs. 1,450.50 Crore",
      suggested_bid_amount: "Rs. 1,420.00 Crore",
      suggested_bid_range: "Rs. 1,390.00 Crore - Rs. 1,440.00 Crore",
      emd_amount: "Rs. 14.50 Crore",
      tender_fee: "Rs. 50,000",
      performance_security: "5% of Contract Price"
    },
    important_dates: {
      submission_deadline: "2026-09-30 17:00 IST",
      bid_opening_date: "2026-10-01 11:30 IST"
    },
    eligibility: {
      minimum_turnover: "Rs. 450.0 Crore average annual turnover"
    },
    technical_requirements: {},
    required_documents: [
      "EMD Bank Guarantee",
      "Tender Fee Receipt",
      "CA Certified Turnover Certificate",
      "Experience Certificates (Completion Reports)",
      "Machinery Ownership Details",
      "Key Technical Personnel Resumes"
    ],
    company_match: {
      overall_status: "MATCH",
      match_score: 90
    },
    suitability_score: {
      overall_score: 82.5
    },
    bid_decision: {
      recommendation: "RECOMMENDED TO BID",
      reason: "Strong company financial alignment and extensive elevated corridor construction track record.",
      confidence: "High"
    },
    details: {
      equipment_mandate: {
        batching_plant: "4 Nos (Min 60 cum/hr)",
        hot_mix_plant: "2 Nos (Min 120 TPH)",
        launching_gantry: "2 Heavy Duty Gantries (150 MT)"
      }
    }
  },
  generatedBy: "Executive Bid Evaluation Committee (TenderIQ Engine)"
};

console.log("Generating report PDF...");
const { fileName, doc } = generateAnalysisReport(mockInput as any);
const pdfArrayBuffer = doc.output("arraybuffer");
const outputPath = path.join(process.cwd(), "..", "reports", "TenderIQ_Sample_Executive_Report.pdf");

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, Buffer.from(pdfArrayBuffer));

console.log("PDF generated successfully!");
console.log("Saved to:", outputPath);
console.log("Total Pages:", doc.getNumberOfPages());
