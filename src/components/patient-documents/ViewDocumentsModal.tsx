import { ExternalLink } from "lucide-react";
import { cn } from "cn";
import Modal from "@/components/interactive/Modal";
import LoadingSpinner from "@/components/LoadingSpinner";
import { trpc, type RouterOutput } from "@/utils/trpc";

type PatientDocument = RouterOutput["filesRouter"]["listByPatientId"][number];

function formatUploadedAt(createdAt: PatientDocument["createdAt"]) {
  return new Date(createdAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function DocumentRow({ doc }: { doc: PatientDocument }) {
  return (
    <li className="flex flex-col gap-0.5 px-2 py-1.5 odd:bg-card even:bg-stripe sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <a
          href={doc.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open document in new tab"
          className="inline-flex items-center gap-1 font-medium break-all text-primary underline-offset-2 hover:underline touch:min-h-11"
        >
          {doc.fileName}
          <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
        </a>
        <p
          className={cn(
            "text-xs touch:text-sm",
            doc.description
              ? "text-foreground"
              : "text-muted-foreground italic",
          )}
        >
          {doc.description || "No description"}
        </p>
      </div>
      <p className="shrink-0 text-xs text-muted-foreground tabular-nums touch:text-sm">
        {formatUploadedAt(doc.createdAt)}
      </p>
    </li>
  );
}

function DocumentList({ patientId }: { patientId: number }) {
  // Refetched on every open, since view links expire after an hour.
  const {
    data: documents,
    isLoading,
    isError,
  } = trpc.filesRouter.listByPatientId.useQuery(
    { patientId },
    { refetchOnMount: "always" },
  );

  if (isLoading) return <LoadingSpinner message="Loading documents…" />;

  if (isError) {
    return (
      <p role="alert" className="py-4 text-center text-destructive">
        Could not load documents.
      </p>
    );
  }

  if (!documents?.length) {
    return (
      <p className="py-4 text-center text-muted-foreground">
        No documents found.
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-border border border-border">
      {documents.map((doc) => (
        <DocumentRow key={doc.id} doc={doc} />
      ))}
    </ul>
  );
}

export default function ViewDocumentsModal({
  patientId,
  onClose,
}: {
  patientId: number;
  onClose: () => void;
}) {
  return (
    <Modal
      title="View Documents"
      onClose={onClose}
      maxWidthClassName="max-w-3xl"
    >
      <DocumentList patientId={patientId} />
    </Modal>
  );
}
