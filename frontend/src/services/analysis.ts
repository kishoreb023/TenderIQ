/**
 * TenderIQ Analysis Normalizer
 *
 * Converts the backend analysis response into the common structure
 * used by the TenderIQ analysis screens and PDF reports.
 *
 * Backend response:
 *
 * {
 *   id,
 *   tender_id,
 *   document_id,
 *   analysis_text: {
 *      summary,
 *      key_requirements,
 *      important_points,
 *      risks,
 *      missing_information,
 *      bid_checklist
 *   },
 *   created_at
 * }
 */

import type {
  BidChecklistItem,
  BidDecision,
  CompanyMatch,
  EligibilityRequirements,
  FinancialDetails,
  ImportantDates,
  RiskItem,
  RiskSeverity,
  SuitabilityScore,
  TechnicalRequirements,
  TenderAnalysis,
  TenderOverview,
} from "@/types";

export const NOT_IDENTIFIED = "Not identified";

/**
 * Keys that belong to the main analysis structure.
 * Anything else can be preserved inside `details`.
 */
const CORE_KEYS = new Set([
  "summary",
  "short_summary",
  "key_requirements",
  "important_points",
  "risks",
  "missing_information",
  "bid_checklist",

  "id",
  "tender_id",
  "document_id",
  "created_at",
  "updated_at",

  "analysis",
  "result",
  "data",
  "analysis_result",
  "raw",
  "raw_response",
  "analysis_text",
]);

/**
 * Converts any value into readable text.
 */
function toText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value
      .map(toText)
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;

    for (const key of [
      "value",
      "text",
      "description",
      "detail",
      "name",
      "title",
      "point",
    ]) {
      if (record[key] !== undefined) {
        const result = toText(record[key]);

        if (result) {
          return result;
        }
      }
    }

    return Object.entries(record)
      .map(([key, value]) => {
        const text = toText(value);

        return text
          ? `${humanize(key)}: ${text}`
          : "";
      })
      .filter(Boolean)
      .join("; ");
  }

  return String(value);
}

/**
 * Converts snake_case / kebab-case keys into readable labels.
 */
export function humanize(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim();
}

/**
 * Converts a value into an array of readable strings.
 */
function toList(value: unknown): string[] {
  if (!value) {
    return [];
  }

  /**
   * Already an array.
   */
  if (Array.isArray(value)) {
    return value
      .map(toText)
      .map((text) => text.trim())
      .filter(Boolean);
  }

  /**
   * String containing multiple lines / bullet points.
   */
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) =>
        item
          .replace(/^\s*[-•*]\s*/, "")
          .replace(/^\s*\d+[.)]\s*/, "")
          .trim()
      )
      .filter(Boolean);
  }

  /**
   * Object.
   *
   * Example:
   * {
   *   requirement1: "...",
   *   requirement2: "..."
   * }
   */
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => {
        const text = toText(item);

        return text
          ? `${humanize(key)}: ${text}`
          : "";
      })
      .filter(Boolean);
  }

  return [];
}

/**
 * Converts AI risk severity into TenderIQ severity values.
 */
export function normalizeSeverity(value: unknown): RiskSeverity {
  const text = toText(value).toLowerCase();

  if (
    text.includes("critical") ||
    text.includes("severe")
  ) {
    return "critical";
  }

  if (text.includes("high")) {
    return "high";
  }

  if (
    text.includes("medium") ||
    text.includes("moderate")
  ) {
    return "medium";
  }

  if (
    text.includes("low") ||
    text.includes("minor")
  ) {
    return "low";
  }

  return "unknown";
}

/**
 * Converts backend risk data into TenderIQ RiskItem objects.
 */
function toRisks(value: unknown): RiskItem[] {
  if (!value) {
    return [];
  }

  const items = Array.isArray(value)
    ? value
    : toList(value);

  return items
    .map((item): RiskItem | null => {
      /**
       * Risk returned as plain string.
       */
      if (typeof item === "string") {
        const text = item.trim();

        if (!text) {
          return null;
        }

        return {
          risk: text,
          severity: "unknown",
        };
      }

      /**
       * Risk returned as object.
       *
       * Example:
       * {
       *   risk: "...",
       *   severity: "Medium",
       *   reason: "..."
       * }
       */
      if (
        item &&
        typeof item === "object"
      ) {
        const record =
          item as Record<string, unknown>;

        const risk = toText(
          record["risk"] ??
          record["title"] ??
          record["description"] ??
          record["issue"]
        );

        if (!risk) {
          return null;
        }

        const reasonText = toText(
          record["reason"] ??
          record["justification"] ??
          record["explanation"]
        );

        const itemObj: RiskItem = {
          risk,
          severity: normalizeSeverity(
            record["severity"] ??
            record["level"] ??
            record["impact"]
          ),
        };
        if (reasonText) {
          itemObj.reason = reasonText;
        }

        return itemObj;
      }

      return null;
    })
    .filter(
      (item): item is RiskItem =>
        item !== null
    );
}

/**
 * Groups additional structured AI fields.
 *
 * Example:
 *
 * financial_details
 * timeline
 * eligibility
 *
 * These are preserved instead of being discarded.
 */
function toDetails(
  source: Record<string, unknown>
): Record<
  string,
  Record<string, string | null>
> {
  const details: Record<
    string,
    Record<string, string | null>
  > = {};

  for (const [key, value] of Object.entries(source)) {
    if (CORE_KEYS.has(key)) {
      continue;
    }

    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      const group: Record<
        string,
        string | null
      > = {};

      for (const [field, fieldValue] of Object.entries(
        value as Record<string, unknown>
      )) {
        const text = toText(fieldValue);

        group[field] =
          text &&
          text.toLowerCase() !== "not found"
            ? text
            : null;
      }

      if (Object.keys(group).length > 0) {
        details[key] = group;
      }
    }
  }

  return details;
}

/**
 * Extracts metadata from the outer backend response.
 */
function pickMeta(
  record: Record<string, unknown>
): Record<string, unknown> {
  const meta: Record<string, unknown> = {};

  for (const key of [
    "id",
    "tender_id",
    "document_id",
    "created_at",
    "updated_at",
  ]) {
    if (record[key] !== undefined) {
      meta[key] = record[key];
    }
  }

  return meta;
}

/**
 * Finds the actual analysis object.
 *
 * IMPORTANT:
 *
 * Your current backend now returns:
 *
 * {
 *   analysis_text: {
 *      summary: "...",
 *      key_requirements: [...]
 *   }
 * }
 *
 * Earlier the backend returned:
 *
 * {
 *   analysis_text: "{\"summary\":\"...\"}"
 * }
 *
 * This function supports BOTH formats.
 */
function unwrap(
  payload: unknown
): Record<string, unknown> {
  if (
    !payload ||
    typeof payload !== "object"
  ) {
    return {};
  }

  const record =
    payload as Record<string, unknown>;

  /**
   * ------------------------------------------------
   * CASE 1
   * ------------------------------------------------
   *
   * analysis_text is already an object.
   *
   * Current backend format.
   */
  const analysisText =
    record["analysis_text"];

  if (
    analysisText &&
    typeof analysisText === "object" &&
    !Array.isArray(analysisText)
  ) {
    return {
      ...(analysisText as Record<string, unknown>),
      ...pickMeta(record),
    };
  }

  /**
   * ------------------------------------------------
   * CASE 2
   * ------------------------------------------------
   *
   * analysis_text is a JSON string.
   *
   * Older backend format.
   */
  if (typeof analysisText === "string") {
    try {
      const parsed =
        JSON.parse(analysisText);

      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        return {
          ...(parsed as Record<string, unknown>),
          ...pickMeta(record),
        };
      }
    } catch {
      /**
       * Not JSON.
       * Treat it as plain text below.
       */
    }

    /**
     * If analysis_text is plain text,
     * at least expose it as summary.
     */
    return {
      summary: analysisText,
      ...pickMeta(record),
    };
  }

  /**
   * ------------------------------------------------
   * CASE 3
   * ------------------------------------------------
   *
   * Support wrapped backend responses.
   *
   * Example:
   *
   * {
   *   analysis: {...}
   * }
   *
   * or
   *
   * {
   *   result: {...}
   * }
   */
  for (const key of [
    "analysis",
    "result",
    "data",
    "analysis_result",
  ]) {
    const inner = record[key];

    /**
     * Inner object.
     */
    if (
      inner &&
      typeof inner === "object" &&
      !Array.isArray(inner)
    ) {
      return {
        ...(inner as Record<string, unknown>),
        ...pickMeta(record),
      };
    }

    /**
     * Inner JSON string.
     */
    if (typeof inner === "string") {
      try {
        const parsed =
          JSON.parse(inner);

        if (
          parsed &&
          typeof parsed === "object" &&
          !Array.isArray(parsed)
        ) {
          return {
            ...(parsed as Record<string, unknown>),
            ...pickMeta(record),
          };
        }
      } catch {
        // Ignore invalid JSON.
      }
    }
  }

  /**
   * ------------------------------------------------
   * CASE 4
   * ------------------------------------------------
   *
   * Payload itself is already the analysis object.
   */
  return record;
}

function toChecklistItems(value: unknown): BidChecklistItem[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item, idx) => {
      if (typeof item === "string") {
        return { task: item, priority: "Medium", status: "Pending", id: idx };
      }
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        const recId = rec["id"];
        return {
          task: toText(rec["task"] ?? rec["title"] ?? rec["action"] ?? "Task"),
          priority: (rec["priority"] as "High" | "Medium" | "Low") ?? "Medium",
          status: (rec["status"] as "Pending" | "In Progress" | "Completed" | "Not Applicable") ?? "Pending",
          id: typeof recId === "number" || typeof recId === "string" ? recId : idx,
        };
      }
      return { task: String(item), priority: "Medium", status: "Pending", id: idx };
    });
  }
  return toList(value).map((item, idx) => ({ task: item, priority: "Medium", status: "Pending", id: idx }));
}

/**
 * Converts backend analysis into the common
 * TenderIQ frontend structure.
 */
export function normalizeAnalysis(
  payload: unknown
): TenderAnalysis {
  const source = unwrap(payload);

  const tender_overview = (source["tender_overview"] ?? source["overview"]) as TenderOverview | undefined;
  const financial_details = source["financial_details"] as FinancialDetails | undefined;
  const important_dates = (source["important_dates"] ?? source["dates"]) as ImportantDates | undefined;
  const eligibility = source["eligibility"] as EligibilityRequirements | undefined;
  const technical_requirements = source["technical_requirements"] as TechnicalRequirements | undefined;
  const required_documents = toList(source["required_documents"]);
  const company_match = (source["company_match"] ?? source["match"]) as CompanyMatch | undefined;
  const suitability_score = (source["suitability_score"] ?? source["score"]) as SuitabilityScore | undefined;
  const bid_decision = (source["bid_decision"] ?? source["decision"]) as BidDecision | undefined;
  const source_references = source["source_references"] as Record<string, any> | undefined;

  const result: TenderAnalysis = {
    id: typeof source["id"] === "number" ? source["id"] : 0,
    tender_id: typeof source["tender_id"] === "number" ? source["tender_id"] : 0,
    document_id: typeof source["document_id"] === "number" ? source["document_id"] : 0,
    created_at: typeof source["created_at"] === "string" ? source["created_at"] : new Date().toISOString(),
    summary: toText(source["summary"] ?? source["executive_summary"] ?? source["short_summary"]),
    key_requirements: toList(source["key_requirements"]),
    important_points: toList(source["important_points"]),
    risks: toRisks(source["risks"]),
    missing_information: toList(source["missing_information"]),
    bid_checklist: toChecklistItems(source["bid_checklist"]),
    details: toDetails(source),
    raw: source as Record<string, unknown>,
  };

  if (tender_overview) result.tender_overview = tender_overview;
  if (financial_details) result.financial_details = financial_details;
  if (important_dates) result.important_dates = important_dates;
  if (eligibility) result.eligibility = eligibility;
  if (technical_requirements) result.technical_requirements = technical_requirements;
  if (required_documents) result.required_documents = required_documents;
  if (company_match) result.company_match = company_match;
  if (suitability_score) result.suitability_score = suitability_score;
  if (bid_decision) result.bid_decision = bid_decision;
  if (source_references) result.source_references = source_references;

  return result;
}


/**
 * Determines whether meaningful analysis exists.
 */
export function hasAnalysis(
  analysis: TenderAnalysis | null | undefined
): boolean {
  if (!analysis) {
    return false;
  }

  return Boolean(
    analysis.summary ||
    analysis.key_requirements.length ||
    analysis.important_points.length ||
    analysis.risks.length ||
    analysis.missing_information.length ||
    analysis.bid_checklist.length
  );
}

/**
 * Categorises requirements into TenderIQ buckets.
 */
export function categorizeRequirements(
  requirements: string[]
) {
  const buckets = {
    eligibility: [] as string[],
    technical: [] as string[],
    financial: [] as string[],
    documents: [] as string[],
    other: [] as string[],
  };

  for (const item of requirements) {
    const text = item.toLowerCase();

    if (
      /(document|certificate|attach|submit|copy|proof|affidavit|undertaking)/.test(
        text
      )
    ) {
      buckets.documents.push(item);
    } else if (
      /(emd|fee|turnover|financial|cost|payment|security deposit|net worth|bank)/.test(
        text
      )
    ) {
      buckets.financial.push(item);
    } else if (
      /(technical|specification|standard|equipment|scope|design|quality|machinery)/.test(
        text
      )
    ) {
      buckets.technical.push(item);
    } else if (
      /(eligib|experience|registration|qualif|licen|blacklist|consortium|jv)/.test(
        text
      )
    ) {
      buckets.eligibility.push(item);
    } else {
      buckets.other.push(item);
    }
  }

  return buckets;
}

export interface DecisionSupport {
  opportunity: string;
  complexity: "Low" | "Medium" | "High";
  riskLevel: "Low" | "Medium" | "High";
  completeness: "Low" | "Medium" | "High";
  recommendedAction: string;
}

/**
 * Derives decision-support indicators from
 * the existing AI analysis.
 *
 * This is deterministic scoring.
 * It does NOT invent tender facts.
 */
export function deriveDecisionSupport(
  analysis: TenderAnalysis
): DecisionSupport {
  const severityScore =
    analysis.risks.reduce(
      (total, risk) => {
        if (
          risk.severity === "critical"
        ) {
          return total + 4;
        }

        if (
          risk.severity === "high"
        ) {
          return total + 3;
        }

        if (
          risk.severity === "medium"
        ) {
          return total + 2;
        }

        if (
          risk.severity === "low"
        ) {
          return total + 1;
        }

        return total + 1;
      },
      0
    );

  const riskLevel: DecisionSupport["riskLevel"] =
    severityScore >= 8
      ? "High"
      : severityScore >= 4
        ? "Medium"
        : "Low";

  const requirementCount =
    analysis.key_requirements.length +
    analysis.important_points.length;

  const complexity: DecisionSupport["complexity"] =
    requirementCount >= 18
      ? "High"
      : requirementCount >= 8
        ? "Medium"
        : "Low";

  const missing =
    analysis.missing_information.length;

  const completeness: DecisionSupport["completeness"] =
    missing >= 6
      ? "Low"
      : missing >= 3
        ? "Medium"
        : "High";

  let opportunity =
    "Potentially suitable";

  let recommendedAction =
    "Review eligibility and financial qualification before proceeding.";

  if (completeness === "Low") {
    opportunity =
      "Insufficient information for decision";

    recommendedAction =
      "Obtain the full tender document and clarify the missing sections before evaluating this opportunity.";
  } else if (
    riskLevel === "High" ||
    complexity === "High"
  ) {
    opportunity =
      "High attention required";

    recommendedAction =
      "Assign a senior reviewer to assess the identified risks and technical scope before committing resources.";
  } else if (
    riskLevel === "Low" &&
    completeness === "High"
  ) {
    opportunity =
      "Suitable for further evaluation";

    recommendedAction =
      "Proceed to detailed eligibility verification and prepare the bid checklist items.";
  } else {
    opportunity =
      "Requires further review";
  }

  return {
    opportunity,
    complexity,
    riskLevel,
    completeness,
    recommendedAction,
  };
}

