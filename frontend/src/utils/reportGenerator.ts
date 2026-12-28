import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Tender, TenderAnalysis, TenderDocument, BidChecklistItem } from "@/types";
import { deriveDecisionSupport } from "@/services/analysis";
import { formatDateTime } from "@/utils/format";

/**
 * Robust, executive-ready TenderIQ analysis report generator.
 * Enforces strict margins, autoTable multi-page pagination, clean unicode text wrapping,
 * repeated headers, and zero text overflow.
 */

const BRAND: [number, number, number] = [40, 52, 130];
const ACCENT: [number, number, number] = [16, 122, 96];
const MUTED: [number, number, number] = [110, 116, 132];
const DANGER: [number, number, number] = [178, 45, 45];
const WARN: [number, number, number] = [176, 120, 20];
const LIGHT_BG: [number, number, number] = [246, 247, 251];
const BORDER_COLOR: [number, number, number] = [226, 229, 238];

const MARGIN = 42;

interface ReportInput {
  tender: Tender | null;
  document: TenderDocument | null;
  analysis: TenderAnalysis;
  companyName?: string | undefined;
  generatedBy?: string | undefined;
}

function severityColor(severity: string): [number, number, number] {
  const s = String(severity || "").toLowerCase();
  if (s.includes("critical") || s.includes("high")) return DANGER;
  if (s.includes("medium")) return WARN;
  if (s.includes("low")) return ACCENT;
  return MUTED;
}

function cleanPdfText(text: any): string {
  if (text === null || text === undefined) return "";
  let s = "";
  if (typeof text === "object") {
    s = text.source_text
      ? String(text.source_text)
      : text.display || text.value
      ? String(text.display || text.value)
      : "";
  } else {
    s = String(text);
  }
  // Replace currency and unsupported characters for jsPDF standard WinAnsi Helvetica font
  s = s
    .replace(/₹/g, "Rs. ")
    .replace(/¹/g, "Rs. ")
    .replace(/■/g, " - ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\s]/g, "");

  // Repair spaced-out character words like "M i n i m u m" -> "Minimum"
  s = s.replace(/\b([A-Za-z])\s+([A-Za-z])\s+([A-Za-z])\s+([A-Za-z])(?:\s+([A-Za-z]))*\b/g, (m) =>
    m.replace(/\s+/g, "")
  );
  s = s.replace(/\s+/g, " ").trim();

  // Break words longer than 35 characters to prevent table cell overflow on long URLs/hashes
  s = s.replace(/(\S{35})/g, "$1 ");
  return s.trim();
}

function getY(doc: jsPDF): number {
  const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  return lastTable ? lastTable.finalY : 100;
}

function ensureSpaceForSection(doc: jsPDF, minSpace: number = 60): number {
  const currentY = getY(doc);
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + minSpace > pageHeight - 50) {
    doc.addPage();
    return 50;
  }
  return currentY + 14;
}

function renderSectionHeading(doc: jsPDF, title: string) {
  const startY = ensureSpaceForSection(doc, 50);
  autoTable(doc, {
    startY: startY,
    theme: "plain",
    styles: {
      fontSize: 11,
      fontStyle: "bold",
      textColor: BRAND,
      cellPadding: { top: 6, bottom: 4, left: 0, right: 0 },
    },
    body: [[title]],
    margin: { left: MARGIN, right: MARGIN },
  });
}

function renderListSection(
  doc: jsPDF,
  title: string,
  items: string[],
  options: { bullet?: string; emptyText?: string } = {}
) {
  renderSectionHeading(doc, title);
  const bulletSymbol = options.bullet || "*";

  if (!items || items.length === 0) {
    autoTable(doc, {
      startY: getY(doc) + 2,
      theme: "plain",
      styles: { fontSize: 9, fontStyle: "italic", textColor: MUTED, cellPadding: { top: 2, bottom: 2, left: 0, right: 0 } },
      body: [[options.emptyText || "No items identified for this section."]],
      margin: { left: MARGIN, right: MARGIN },
    });
    return;
  }

  const tableBody = items.map((item) => [bulletSymbol, cleanPdfText(item)]);

  autoTable(doc, {
    startY: getY(doc) + 2,
    theme: "plain",
    styles: {
      fontSize: 9,
      textColor: [30, 33, 45],
      cellPadding: { top: 3, bottom: 3, left: 0, right: 0 },
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: "bold", textColor: ACCENT },
      1: { cellWidth: 495.28 },
    },
    body: tableBody,
    margin: { left: MARGIN, right: MARGIN },
  });
}

export function generateAnalysisReport(input: ReportInput): { fileName: string; doc: jsPDF } {
  const { tender, document: file, analysis, generatedBy } = input;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - MARGIN * 2;
  const decision = deriveDecisionSupport(analysis);

  /* ------------------------------- Header Banner ------------------------------- */
  doc.setFillColor(...BRAND);
  doc.rect(0, 0, pageWidth, 90, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("TenderIQ Analysis Report", MARGIN, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("AI-Powered Tender Intelligence & Bid Decision Support", MARGIN, 60);

  doc.setFontSize(8);
  doc.text(`Generated: ${formatDateTime(new Date().toISOString())}`, pageWidth - MARGIN, 42, {
    align: "right",
  });

  if (generatedBy) {
    doc.text(`Prepared by: ${cleanPdfText(generatedBy)}`, pageWidth - MARGIN, 58, { align: "right" });
  }

  /* ------------------------------- Document Title ------------------------------- */
  const rawTitle = tender?.title || file?.file_name || "Tender Document";
  const cleanedTitle = cleanPdfText(rawTitle);

  autoTable(doc, {
    startY: 98,
    theme: "plain",
    styles: {
      fontSize: 13,
      fontStyle: "bold",
      textColor: [20, 22, 30],
      cellPadding: { top: 6, bottom: 6, left: 0, right: 0 },
      overflow: "linebreak",
    },
    body: [[cleanedTitle]],
    margin: { left: MARGIN, right: MARGIN },
  });

  /* --------------------------- Tender Details Table --------------------------- */
  autoTable(doc, {
    startY: getY(doc) + 6,
    theme: "grid",
    showHead: "everyPage",
    styles: {
      fontSize: 9,
      cellPadding: 6,
      lineColor: BORDER_COLOR,
      textColor: [30, 33, 45],
      overflow: "linebreak",
    },
    headStyles: { fillColor: BRAND, textColor: 255, fontStyle: "bold" },
    head: [["Tender Overview Parameter", "Extracted Details"]],
    body: [
      ["Tender Number", cleanPdfText(tender?.tender_number || analysis.tender_overview?.tender_number || "Not identified")],
      ["Issuing Authority", cleanPdfText(tender?.issuing_authority || analysis.tender_overview?.issuing_authority || "Not identified")],
      ["Project Location", cleanPdfText(tender?.project_location || analysis.tender_overview?.project_location || "Not identified")],
      ["Estimated Project Cost", cleanPdfText(analysis.financial_details?.estimated_cost || (tender?.project_cost_cr ? `Rs. ${tender.project_cost_cr} Crore` : "Not identified"))],
      ["Suggested Bid Amount", cleanPdfText(analysis.financial_details?.suggested_bid_amount || "Not available — cost data pending")],
      ["Suggested Bid Range", cleanPdfText(analysis.financial_details?.suggested_bid_range || "Not available — cost data pending")],
      ["EMD Amount", cleanPdfText(tender?.emd_amount || analysis.financial_details?.emd_amount || "Not identified")],
      ["Tender Fee", cleanPdfText(tender?.tender_fee || analysis.financial_details?.tender_fee || "Not identified")],
      ["Performance Security", cleanPdfText(tender?.performance_security || analysis.financial_details?.performance_security || "Not identified")],
      ["Minimum Turnover Required", cleanPdfText(analysis.eligibility?.minimum_turnover || "Not identified")],
      ["Submission Deadline", cleanPdfText(tender?.submission_deadline || analysis.important_dates?.submission_deadline || "Not identified")],
      ["Bid Opening Date", cleanPdfText(tender?.bid_opening_date || analysis.important_dates?.bid_opening_date || "Not identified")],
      ["Official Source Link", cleanPdfText(tender?.tender_source_link || tender?.source_url || (analysis.tender_overview as any)?.source_url || "Not identified")],
      ["Creation Source", cleanPdfText(tender?.creation_source || "MANUAL")],
      ["Verification Status", cleanPdfText(tender?.verification_status || "VERIFIED")],
      ["Suitability Score", analysis.suitability_score?.overall_score ? `${analysis.suitability_score.overall_score}/100` : "Evaluated"],
      ["Company Qualification Status", cleanPdfText(analysis.company_match?.overall_status || "Evaluated")],
    ],
    columnStyles: {
      0: { cellWidth: 160, fontStyle: "bold", fillColor: LIGHT_BG },
      1: { cellWidth: 351.28 },
    },
    margin: { left: MARGIN, right: MARGIN },
  });

  /* ---------------------------- Executive Decision Band --------------------------- */
  autoTable(doc, {
    startY: getY(doc) + 12,
    theme: "grid",
    showHead: "everyPage",
    styles: { fontSize: 8.5, cellPadding: 6, halign: "center", lineColor: BORDER_COLOR },
    headStyles: { fillColor: ACCENT, textColor: 255, fontStyle: "bold", halign: "center" },
    head: [["Risk Level", "Suitability Score", "Key Requirements", "Identified Risks", "Checklist Tasks"]],
    body: [
      [
        decision.riskLevel.toUpperCase(),
        analysis.suitability_score?.overall_score ? `${analysis.suitability_score.overall_score}/100` : decision.opportunity,
        String(analysis.key_requirements.length),
        String(analysis.risks.length),
        String(analysis.bid_checklist.length),
      ],
    ],
    columnStyles: {
      0: { cellWidth: 102 },
      1: { cellWidth: 102 },
      2: { cellWidth: 102 },
      3: { cellWidth: 102 },
      4: { cellWidth: 103.28 },
    },
    margin: { left: MARGIN, right: MARGIN },
  });

  /* -------------------------- 1. Executive Summary -------------------------- */
  renderSectionHeading(doc, "1. Executive Summary");
  autoTable(doc, {
    startY: getY(doc) + 2,
    theme: "plain",
    styles: { fontSize: 9.5, textColor: [30, 33, 45], cellPadding: { top: 2, bottom: 2, left: 0, right: 0 }, overflow: "linebreak" },
    body: [[cleanPdfText(analysis.summary || "No executive summary was generated for this document.")]],
    margin: { left: MARGIN, right: MARGIN },
  });

  /* -------------------------- 2. Key Requirements & 3. Points -------------------------- */
  renderListSection(doc, "2. Key Requirements", analysis.key_requirements, { emptyText: "No specific key requirements extracted." });
  renderListSection(doc, "3. Important Points", analysis.important_points, { emptyText: "No specific important points extracted." });

  /* ------------------------------- 4. Risks -------------------------------- */
  renderSectionHeading(doc, "4. Risk Analysis");
  if (!analysis.risks || analysis.risks.length === 0) {
    autoTable(doc, {
      startY: getY(doc) + 2,
      theme: "plain",
      styles: { fontSize: 9, fontStyle: "italic", textColor: MUTED, cellPadding: { top: 2, bottom: 2, left: 0, right: 0 } },
      body: [["No specific risk factors were identified in the analyzed document."]],
      margin: { left: MARGIN, right: MARGIN },
    });
  } else {
    autoTable(doc, {
      startY: getY(doc) + 2,
      theme: "grid",
      showHead: "everyPage",
      styles: { fontSize: 8.5, cellPadding: 6, lineColor: BORDER_COLOR, valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: BRAND, textColor: 255, fontStyle: "bold" },
      head: [["#", "Risk Factor", "Severity", "Reason / Explanation"]],
      body: analysis.risks.map((risk, index) => [
        String(index + 1),
        cleanPdfText(risk.risk),
        cleanPdfText(risk.severity).toUpperCase(),
        cleanPdfText(risk.reason || "-"),
      ]),
      columnStyles: {
        0: { cellWidth: 26, halign: "center" },
        1: { cellWidth: 185 },
        2: { cellWidth: 70, halign: "center", fontStyle: "bold" },
        3: { cellWidth: 230.28 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 2) {
          data.cell.styles.textColor = severityColor(String(data.cell.raw));
        }
      },
      margin: { left: MARGIN, right: MARGIN },
    });
  }

  /* -------------------------- 5. Missing Info -------------------------- */
  renderListSection(doc, "5. Missing Information", analysis.missing_information, { emptyText: "No missing parameters or unclarified items flagged." });

  /* -------------------------- 6. Bid Preparation Checklist -------------------------- */
  renderSectionHeading(doc, "6. Bid Preparation Checklist");
  const checklistItems = analysis.bid_checklist || [];

  if (checklistItems.length === 0) {
    autoTable(doc, {
      startY: getY(doc) + 2,
      theme: "plain",
      styles: { fontSize: 9, fontStyle: "italic", textColor: MUTED, cellPadding: { top: 2, bottom: 2, left: 0, right: 0 } },
      body: [["No specific bid checklist items generated."]],
      margin: { left: MARGIN, right: MARGIN },
    });
  } else {
    autoTable(doc, {
      startY: getY(doc) + 2,
      theme: "grid",
      showHead: "everyPage",
      styles: { fontSize: 8.5, cellPadding: 6, lineColor: BORDER_COLOR, valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: BRAND, textColor: 255, fontStyle: "bold" },
      head: [["#", "Action Item / Task", "Priority", "Status"]],
      body: checklistItems.map((item: any, index: number) => {
        const taskText = typeof item === "string" ? item : item.task;
        const priorityText = typeof item === "string" ? "Medium" : item.priority || "Medium";
        const statusText = typeof item === "string" ? "Pending" : item.status || "Pending";
        return [
          String(index + 1),
          cleanPdfText(taskText),
          cleanPdfText(priorityText),
          cleanPdfText(statusText),
        ];
      }),
      columnStyles: {
        0: { cellWidth: 26, halign: "center" },
        1: { cellWidth: 315.28 },
        2: { cellWidth: 85, halign: "center" },
        3: { cellWidth: 85, halign: "center" },
      },
      margin: { left: MARGIN, right: MARGIN },
    });
  }

  /* ----------------------- 7. Additional Extracted Details ---------------------- */
  const detailSections = Object.entries(analysis.details || {}).filter(
    ([, value]) => value && typeof value === "object" && Object.keys(value).length > 0
  );

  if (detailSections.length > 0) {
    renderSectionHeading(doc, "7. Additional Extracted Details");
    for (const [sectionKey, values] of detailSections) {
      const rows = Object.entries(values).map(([k, v]) => [
        cleanPdfText(k.replace(/_/g, " ").toUpperCase()),
        cleanPdfText(typeof v === "object" ? JSON.stringify(v) : v || "Not identified"),
      ]);

      autoTable(doc, {
        startY: getY(doc) + 6,
        theme: "grid",
        showHead: "everyPage",
        styles: { fontSize: 8.5, cellPadding: 5, lineColor: BORDER_COLOR, overflow: "linebreak" },
        headStyles: { fillColor: LIGHT_BG, textColor: [30, 33, 45], fontStyle: "bold" },
        head: [[cleanPdfText(sectionKey.replace(/_/g, " ").toUpperCase()), "Extracted Value"]],
        body: rows,
        columnStyles: {
          0: { cellWidth: 170, fontStyle: "bold" },
          1: { cellWidth: 341.28 },
        },
        margin: { left: MARGIN, right: MARGIN },
      });
    }
  }

  /* ------------------------------- Footer Page Numbers ------------------------------- */
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.8);
    doc.line(MARGIN, pageHeight - 38, pageWidth - MARGIN, pageHeight - 38);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Generated by TenderIQ - AI-assisted analysis, verify against original tender document.", MARGIN, pageHeight - 24);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - MARGIN, pageHeight - 24, { align: "right" });
  }

  const safeTitle = cleanedTitle.replace(/[^a-z0-9]+/gi, "_").slice(0, 48).replace(/^_|_$/g, "");
  const fileName = `TenderIQ_Report_${safeTitle || "tender"}_${new Date().toISOString().slice(0, 10)}.pdf`;

  return { fileName, doc };
}

export function downloadAnalysisReport(input: ReportInput): string {
  const { fileName, doc } = generateAnalysisReport(input);
  doc.save(fileName);
  return fileName;
}
