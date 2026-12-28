import { useRef, useState, type DragEvent } from "react";
import { FileUp, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/utils/format";
import { useUploadDocument, useUploadDocumentAuto } from "@/hooks/useTenderData";
import type { AutoUploadResponse } from "@/services/api";
import type { TenderDocument } from "@/types";

const MAX_BYTES = 50 * 1024 * 1024;

/** Drag & drop PDF uploader wired to POST /tenders/{id}/documents or POST /tenders/upload_auto. */
export function DocumentUploader({
  tenderId,
  onUploaded,
  onAutoCreated,
  compact,
}: {
  tenderId: number | null;
  onUploaded?: (doc: TenderDocument) => void;
  onAutoCreated?: (res: AutoUploadResponse) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const upload = useUploadDocument();
  const uploadAuto = useUploadDocumentAuto();

  const isPending = upload.isPending || uploadAuto.isPending;

  const pick = (selected: File | null | undefined) => {
    if (!selected) return;
    const isPdf =
      selected.type === "application/pdf" || selected.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Only PDF tender documents are supported.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      toast.error("That file is larger than 50 MB.");
      return;
    }
    setFile(selected);
    setProgress(0);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files?.[0]);
  };

  const submit = () => {
    if (!file) return;

    if (tenderId) {
      upload.mutate(
        { tenderId, file, onProgress: setProgress },
        {
          onSuccess: (doc) => {
            toast.success(`${file.name} uploaded successfully.`);
            setFile(null);
            setProgress(0);
            onUploaded?.(doc);
          },
        },
      );
    } else {
      const activeCid = localStorage.getItem("tenderiq_active_company_id");
      const companyId = activeCid ? Number(activeCid) : undefined;
      
      // Simulate backend processing progress when file upload completes
      const timer = setInterval(() => {
        setProgress((prev) => {
          if (prev < 30) return prev + 10;
          if (prev < 60) return prev + 5;
          if (prev < 90) return prev + 2;
          if (prev < 98) return prev + 1;
          return prev;
        });
      }, 800);

      uploadAuto.mutate(
        companyId !== undefined
          ? { file, companyId, onProgress: (p) => setProgress((old) => Math.max(old, Math.min(p, 40))) }
          : { file, onProgress: (p) => setProgress((old) => Math.max(old, Math.min(p, 40))) },
        {
          onSuccess: (res) => {
            clearInterval(timer);
            setProgress(100);
            toast.success(`Tender created & analyzed from ${file.name}!`);
            setTimeout(() => {
              setFile(null);
              setProgress(0);
              onAutoCreated?.(res);
            }, 600);
          },
          onError: () => {
            clearInterval(timer);
            setProgress(0);
          },
        },
      );
    }
  };

  const getStageLabel = (p: number) => {
    if (p < 30) return "Uploading PDF document to server...";
    if (p < 55) return "Extracting PDF text & tables...";
    if (p < 75) return "Creating Tender & matching company profile...";
    if (p < 95) return "Running local AI analysis (Ollama Qwen2.5)...";
    if (p < 100) return "Saving analysis results to database...";
    return "Completed!";
  };

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-card/50 text-center transition-colors",
          compact ? "px-4 py-8" : "px-6 py-14",
          dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
        )}
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <FileUp className="size-5" />
        </span>
        <p className="mt-3 text-sm font-medium">Drop the tender PDF here, or click to browse</p>
        <p className="mt-1 text-xs text-muted-foreground">PDF only · up to 50 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>

      {file && (
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
            </div>
            {!isPending && (
              <Button variant="ghost" size="icon" onClick={() => setFile(null)} aria-label="Remove file">
                <X className="size-4" />
              </Button>
            )}
          </div>
          {isPending && (
            <div className="mt-3 space-y-1.5">
              <Progress value={progress} />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{getStageLabel(progress)}</span>
                <span>{progress}%</span>
              </div>
            </div>
          )}
        </div>
      )}

      <Button onClick={submit} disabled={!file || isPending} className={!tenderId ? "bg-gradient-brand text-primary-foreground font-semibold cyan-glow" : ""}>
        {isPending ? <Loader2 className="size-4 animate-spin" /> : tenderId ? <FileUp className="size-4" /> : <Sparkles className="size-4 text-cyan-950 font-bold" />}
        {isPending ? "Processing PDF & Analyzing…" : tenderId ? "Upload document to tender" : "Upload & Auto-Create Tender"}
      </Button>
      {!tenderId && (
        <p className="text-xs text-muted-foreground">
          No tender selected — uploading will automatically extract metadata and create a new Tender record.
        </p>
      )}
    </div>
  );
}
