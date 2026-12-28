import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RiskSeverity } from "@/types";

const styles: Record<string, string> = {
  critical: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 font-semibold",
  high: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 font-semibold",
  High: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 font-semibold",
  medium: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 font-semibold",
  Medium: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 font-semibold",
  low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold",
  Low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold",
  unknown: "bg-muted text-muted-foreground border-border font-medium",
};

export function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  const key = String(severity || "unknown").toLowerCase();
  const cls = styles[severity] || styles[key] || styles["unknown"];
  return (
    <Badge variant="outline" className={cn("uppercase tracking-wide", cls)}>
      {severity}
    </Badge>
  );
}

const levelStyles: Record<string, string> = {
  Low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold",
  Medium: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 font-semibold",
  High: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 font-semibold",
};

export function LevelBadge({ level }: { level: string }) {
  return (
    <Badge variant="outline" className={cn(levelStyles[level] ?? "bg-muted text-muted-foreground font-medium")}>
      {level}
    </Badge>
  );
}
