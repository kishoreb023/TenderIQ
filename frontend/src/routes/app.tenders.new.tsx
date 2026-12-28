import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { TenderForm } from "@/components/tenders/TenderForm";
import { useCreateTender } from "@/hooks/useTenderData";

export const Route = createFileRoute("/app/tenders/new")({
  head: () => ({
    meta: [
      { title: "New Tender — TenderIQ" },
      { name: "description", content: "Create a tender record before uploading its document." },
      { property: "og:title", content: "New Tender — TenderIQ" },
      { property: "og:description", content: "Create a tender record before uploading its document." },
    ],
  }),
  component: NewTenderPage,
});

function NewTenderPage() {
  const create = useCreateTender();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        title="New Tender"
        description="Create the tender record first, then upload its PDF for AI analysis."
      />
      <TenderForm
        submitting={create.isPending}
        submitLabel="Create tender"
        onCancel={() => navigate({ to: "/app/tenders" })}
        onSubmit={(data) =>
          create.mutate(data, {
            onSuccess: (tender) => {
              toast.success("Tender created.");
              navigate({ to: "/app/tenders/$tenderId", params: { tenderId: String(tender.id) } });
            },
          })
        }
      />
    </>
  );
}
