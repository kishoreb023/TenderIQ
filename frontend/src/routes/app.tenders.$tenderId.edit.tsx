import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, LoadingRows } from "@/components/common/States";
import { TenderForm } from "@/components/tenders/TenderForm";
import { useTender, useUpdateTender } from "@/hooks/useTenderData";

export const Route = createFileRoute("/app/tenders/$tenderId/edit")({
  head: () => ({
    meta: [
      { title: "Edit Tender — TenderIQ" },
      { name: "description", content: "Update the details of a tender record in TenderIQ." },
      { property: "og:title", content: "Edit Tender — TenderIQ" },
      { property: "og:description", content: "Update the details of a tender record." },
    ],
  }),
  component: EditTenderPage,
});

function EditTenderPage() {
  const { tenderId } = useParams({ from: "/app/tenders/$tenderId/edit" });
  const id = Number(tenderId);
  const tender = useTender(Number.isNaN(id) ? null : id);
  const update = useUpdateTender();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Edit Tender" description="Update the stored details for this tender." />
      {tender.isLoading ? (
        <LoadingRows />
      ) : tender.isError ? (
        <ErrorState error={tender.error} />
      ) : (
        <TenderForm
          tender={tender.data ?? null}
          submitting={update.isPending}
          submitLabel="Save changes"
          onCancel={() => navigate({ to: "/app/tenders/$tenderId", params: { tenderId } })}
          onSubmit={(data) =>
            update.mutate(
              { id, data },
              {
                onSuccess: () => {
                  toast.success("Tender updated.");
                  navigate({ to: "/app/tenders/$tenderId", params: { tenderId } });
                },
              },
            )
          }
        />
      )}
    </>
  );
}
