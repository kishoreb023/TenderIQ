import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, CheckCircle2, Database, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import { API_BASE_URL, checkBackendHealth, request } from "@/services/api";
import { useAnalysisStore } from "@/hooks/useAnalysisStore";

export const Route = createFileRoute("/app/settings")({
  head: () => ({
    meta: [
      { title: "Settings — TenderIQ" },
      { name: "description", content: "Backend connection, Ollama AI status, and local data settings for TenderIQ." },
      { property: "og:title", content: "Settings — TenderIQ" },
      { property: "og:description", content: "Backend connection and AI status settings." },
    ],
  }),
  component: SettingsPage,
});

interface StatusResult {
  ok: boolean;
  message: string;
}

interface OllamaStatus {
  ollama: boolean;
  message: string;
  model: string;
}

function StatusBadge({ ok, label }: { ok: boolean | null; label: string }) {
  if (ok === null) return <Badge variant="secondary">{label}</Badge>;
  return ok ? (
    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
      <CheckCircle2 className="size-3 mr-1" /> {label}
    </Badge>
  ) : (
    <Badge variant="destructive">
      <XCircle className="size-3 mr-1" /> {label}
    </Badge>
  );
}

function SettingsPage() {
  const [backendStatus, setBackendStatus] = useState<StatusResult | null>(null);
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const [checkingBackend, setCheckingBackend] = useState(false);
  const [checkingOllama, setCheckingOllama] = useState(false);
  const { entries, reports } = useAnalysisStore();

  const checkBackend = async () => {
    setCheckingBackend(true);
    setBackendStatus(await checkBackendHealth());
    setCheckingBackend(false);
  };

  const checkOllama = async () => {
    setCheckingOllama(true);
    try {
      const result = await request<OllamaStatus>("/health/ollama", { timeoutMs: 15_000 });
      setOllamaStatus(result);
    } catch {
      setOllamaStatus({ ollama: false, message: "Could not reach /health/ollama — is the backend running?", model: "qwen2.5:7b" });
    }
    setCheckingOllama(false);
  };

  const checkAll = async () => {
    await Promise.all([checkBackend(), checkOllama()]);
  };

  const clearLocal = () => {
    ["tenderiq.analyses.v1", "tenderiq.checklists.v1", "tenderiq.reports.v1"].forEach((key) =>
      window.localStorage.removeItem(key),
    );
    window.location.reload();
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Backend connectivity, Ollama AI model status, and locally cached analysis data."
        actions={
          <Button onClick={checkAll} disabled={checkingBackend || checkingOllama} variant="outline">
            {(checkingBackend || checkingOllama) && <Loader2 className="size-4 animate-spin" />}
            Run all checks
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">

        {/* ── Backend Connection ── */}
        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="size-4" /> Backend API
              </CardTitle>
              <StatusBadge
                ok={backendStatus === null ? null : backendStatus.ok}
                label={backendStatus === null ? "Not checked" : backendStatus.ok ? "Connected" : "Disconnected"}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              API base URL:{" "}
              <span className="font-mono text-foreground">{API_BASE_URL}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              Change it by setting{" "}
              <span className="font-mono">VITE_API_BASE_URL</span> in your environment file.
            </p>
            <Button onClick={checkBackend} disabled={checkingBackend} variant="outline" size="sm">
              {checkingBackend && <Loader2 className="size-4 animate-spin" />} Test backend
            </Button>
            {backendStatus && (
              <p className={`flex items-center gap-2 text-sm ${backendStatus.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                {backendStatus.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                {backendStatus.message}
              </p>
            )}
          </CardContent>
        </Card>

        {/* ── Ollama AI Status ── */}
        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bot className="size-4" /> Ollama AI (Local LLM)
              </CardTitle>
              <StatusBadge
                ok={ollamaStatus === null ? null : ollamaStatus.ollama}
                label={
                  ollamaStatus === null
                    ? "Not checked"
                    : ollamaStatus.ollama
                      ? "Ready"
                      : "Unavailable"
                }
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Model:{" "}
              <span className="font-mono text-foreground">qwen2.5:7b</span>
            </p>
            <p className="text-xs text-muted-foreground">
              TenderIQ uses Ollama running locally at{" "}
              <span className="font-mono">localhost:11434</span>. Install from{" "}
              <a
                href="https://ollama.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2"
              >
                ollama.com
              </a>{" "}
              and run{" "}
              <span className="font-mono">ollama pull qwen2.5:7b</span>.
            </p>
            <Button onClick={checkOllama} disabled={checkingOllama} variant="outline" size="sm">
              {checkingOllama && <Loader2 className="size-4 animate-spin" />} Test Ollama
            </Button>
            {ollamaStatus && (
              <p className={`flex items-center gap-2 text-sm ${ollamaStatus.ollama ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                {ollamaStatus.ollama ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                {ollamaStatus.message}
              </p>
            )}
          </CardContent>
        </Card>

        {/* ── Local Cache ── */}
        <Card className="shadow-card lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Local Analysis Cache</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-2xl font-bold">{Object.keys(entries).length}</p>
                <p className="text-xs text-muted-foreground">Cached analyses</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{reports.length}</p>
                <p className="text-xs text-muted-foreground">Generated reports</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Analyses are stored in your browser's local storage so the same document is not re-analysed unnecessarily.
              Clearing does not delete backend data.
            </p>
            <Button variant="destructive" size="sm" onClick={clearLocal}>
              Clear cached analyses
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
