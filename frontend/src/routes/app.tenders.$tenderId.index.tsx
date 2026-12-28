import { useState } from "react";
import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { PageHeader } from "@/components/common/PageHeader";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/common/States";
import { DocumentUploader } from "@/components/tenders/DocumentUploader";

import {
  useCompanies,
  useDeleteDocument,
  useDeleteTender,
  useDocuments,
  useTender,
} from "@/hooks/useTenderData";

import { useAnalysisStore } from "@/hooks/useAnalysisStore";

import {
  documentName,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatFileSize,
  orNotIdentified,
} from "@/utils/format";

export const Route = createFileRoute("/app/tenders/$tenderId/")({
  head: () => ({
    meta: [
      { title: "Tender Details — TenderIQ" },
      {
        name: "description",
        content:
          "Tender details, uploaded documents and AI analysis status.",
      },
      {
        property: "og:title",
        content: "Tender Details — TenderIQ",
      },
      {
        property: "og:description",
        content: "Tender details, documents and AI analysis status.",
      },
    ],
  }),
  component: TenderDetailPage,
});

function Field({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border bg-card/60 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <p className="mt-1 text-sm font-medium break-words">
        {value}
      </p>
    </div>
  );
}

function TenderDetailPage() {
  const { tenderId } = useParams({
    from: "/app/tenders/$tenderId/",
  });

  const id = Number(tenderId);

  const navigate = useNavigate();

  const tender = useTender(
    Number.isNaN(id) ? null : id
  );

  const documents = useDocuments(
    Number.isNaN(id) ? null : id
  );

  const companies = useCompanies();

  const deleteTender = useDeleteTender();

  const deleteDocument = useDeleteDocument(id);

  const { entries } = useAnalysisStore();

  const [confirmDelete, setConfirmDelete] = useState(false);

  const data = tender.data;

  const company = companies.data?.find(
    (c) => c.id === data?.company_id
  );

  const docs = documents.data ?? [];

  if (tender.isLoading) {
    return <LoadingRows rows={6} />;
  }

  if (tender.isError) {
    return <ErrorState error={tender.error} />;
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="mb-2 -ml-2"
        asChild
      >
        <Link to="/app/tenders">
          <ArrowLeft className="size-4" />
          Back to tenders
        </Link>
      </Button>

      <PageHeader
        title={data?.title ?? `Tender #${tenderId}`}
        description={orNotIdentified(data?.tender_number)}
        actions={
          <>
            {(data?.tender_source_link || data?.source_url) && (
              <Button
                variant="default"
                className="bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1.5 shadow-md shadow-cyan-600/20"
                asChild
              >
                <a
                  href={data.tender_source_link || data.source_url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="size-4" />
                  Apply for Tender
                </a>
              </Button>
            )}

            <Button variant="outline" asChild>
              <Link
                to="/app/tenders/$tenderId/edit"
                params={{ tenderId }}
              >
                <Pencil className="size-4" />
                Edit
              </Link>
            </Button>

            <Button
              variant="destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">
            Overview
          </TabsTrigger>

          <TabsTrigger value="documents">
            Documents ({docs.length})
          </TabsTrigger>

          <TabsTrigger value="upload">
            Upload
          </TabsTrigger>
        </TabsList>

        {/* =========================
            OVERVIEW
        ========================== */}

        <TabsContent
          value="overview"
          className="mt-4 space-y-4"
        >
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">
                Tender information
              </CardTitle>
            </CardHeader>

            <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

              <Field
                label="Status"
                value={orNotIdentified(
                  data?.status ?? "Open"
                )}
              />

              <Field
                label="Creation Source"
                value={data?.creation_source ?? "MANUAL"}
              />

              <Field
                label="Verification Status"
                value={data?.verification_status ?? "VERIFIED"}
              />

              <Field
                label="Organisation"
                value={
                  company?.name ?? "Not identified"
                }
              />

              <Field
                label="Location"
                value={orNotIdentified(
                  data?.project_location
                )}
              />

              <Field
                label="Official Tender Link"
                value={data?.tender_source_link || data?.source_url || "Not identified"}
              />

              <Field
                label="Project length"
                value={
                  data?.project_length_km != null
                    ? `${data.project_length_km} km`
                    : "Not identified"
                }
              />

              <Field
                label="Estimated project cost"
                value={
                  data?.project_cost_cr != null
                    ? `₹${data.project_cost_cr} Crore`
                    : "Not identified"
                }
              />

              <Field
                label="Bid amount"
                value={
                  data?.bid_amount != null
                    ? `₹${data.bid_amount} Crore`
                    : "Not identified"
                }
              />

              <Field
                label="Publication date"
                value={formatDate(
                  data?.tender_date
                )}
              />

              <Field
                label="Bid start"
                value={formatDate(
                  data?.bid_start_date
                )}
              />

              <Field
                label="Submission deadline"
                value={formatDate(
                  data?.bid_end_date
                )}
              />

              <Field
                label="Bid opening"
                value={formatDate(
                  data?.bid_opening_date
                )}
              />

            </CardContent>
          </Card>

          {/* DESCRIPTION */}

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">
                Description
              </CardTitle>
            </CardHeader>

            <CardContent className="whitespace-pre-wrap text-sm text-muted-foreground">
              {data?.description?.trim() ||
                "No description was provided for this tender."}
            </CardContent>
          </Card>
        </TabsContent>

        {/* =========================
            DOCUMENTS
        ========================== */}

        <TabsContent
          value="documents"
          className="mt-4"
        >
          <Card className="shadow-card">
            <CardContent className="p-4 md:p-6">

              {documents.isLoading ? (
                <LoadingRows />

              ) : documents.isError ? (
                <ErrorState
                  error={documents.error}
                />

              ) : docs.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No documents uploaded"
                  description="Upload the tender PDF to run AI analysis on it."
                />

              ) : (
                <div className="overflow-x-auto">
                  <Table>

                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          Document
                        </TableHead>

                        <TableHead>
                          Size
                        </TableHead>

                        <TableHead>
                          Uploaded
                        </TableHead>

                        <TableHead>
                          Analysis
                        </TableHead>

                        <TableHead className="text-right">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>

                      {docs.map((doc) => {

                        const analyzed =
                          Boolean(
                            entries[String(doc.id)]
                          );

                        return (
                          <TableRow key={doc.id}>

                            <TableCell className="max-w-[280px] truncate font-medium">
                              {documentName(doc)}
                            </TableCell>

                            <TableCell>
                              {formatFileSize(
                                doc.file_size
                              )}
                            </TableCell>

                            <TableCell>
                              {formatDateTime(
                                doc.uploaded_at ??
                                  doc.created_at
                              )}
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={
                                  analyzed
                                    ? "default"
                                    : "secondary"
                                }
                              >
                                {analyzed
                                  ? "Analyzed"
                                  : "Pending"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right whitespace-nowrap">

                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                              >
                                <Link
                                  to="/app/analysis/$documentId"
                                  params={{
                                    documentId:
                                      String(doc.id),
                                  }}
                                >
                                  <Sparkles className="size-4" />

                                  {analyzed
                                    ? "View analysis"
                                    : "Analyze"}
                                </Link>
                              </Button>

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  deleteDocument.mutate(
                                    doc.id,
                                    {
                                      onSuccess: () =>
                                        toast.success(
                                          "Document deleted."
                                        ),
                                    }
                                  )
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
        </TabsContent>

        {/* =========================
            UPLOAD
        ========================== */}

        <TabsContent
          value="upload"
          className="mt-4"
        >
          <Card className="shadow-card">

            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Upload className="size-4" />
                Upload a document to this tender
              </CardTitle>
            </CardHeader>

            <CardContent>
              <DocumentUploader
                tenderId={
                  Number.isNaN(id)
                    ? null
                    : id
                }
              />
            </CardContent>

          </Card>
        </TabsContent>

      </Tabs>

      {/* =========================
          DELETE DIALOG
      ========================== */}

      <AlertDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
      >
        <AlertDialogContent>

          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete this tender?
            </AlertDialogTitle>

            <AlertDialogDescription>
              This permanently removes the tender and
              its documents from the backend.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>

            <AlertDialogCancel>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={() =>
                deleteTender.mutate(id, {
                  onSuccess: () => {
                    toast.success(
                      "Tender deleted."
                    );

                    navigate({
                      to: "/app/tenders",
                    });
                  },
                })
              }
            >
              Delete
            </AlertDialogAction>

          </AlertDialogFooter>

        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}