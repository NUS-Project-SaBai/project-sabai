import { useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { HiOutlineArrowUpTray } from "react-icons/hi2";
import LoadingSpinner from "@/components/LoadingSpinner";
import FormSection from "@/components/interactive/inputs/FormSection";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";

const UploadDocumentsModal = dynamic(
  () => import("@/components/patient-documents/UploadDocumentsModal"),
  { ssr: false },
);

function formatUploadedAt(date: Date) {
  return new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Uploads and lists documents linked to this dental consultation's visit. */
export function DentalAttachments({
  patientId,
  visitId,
}: {
  patientId: number;
  visitId: number;
}) {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const {
    data: attachments,
    isLoading,
    isError,
  } = trpc.filesRouter.listByVisitId.useQuery(
    { visitId },
    { refetchOnMount: "always" },
  );

  return (
    <FormSection
      title="Dental Attachments"
      description="Documents uploaded here are linked to this dental consultation and remain available in the patient's documents."
    >
      <div className="flex flex-col gap-3">
        <Button
          colour="emerald"
          title="Upload Document"
          icon={<HiOutlineArrowUpTray className="h-5 w-5" />}
          onClick={() => setIsUploadOpen(true)}
          className="self-start"
        />
        {isLoading ? (
          <LoadingSpinner message="Loading attachments…" />
        ) : isError ? (
          <p className="text-sm text-red-700">
            Could not load dental attachments.
          </p>
        ) : attachments?.length ? (
          <ul className="divide-y divide-slate-100">
            {attachments.map((file) => (
              <li
                key={file.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <a
                    href={file.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-indigo-600 underline"
                  >
                    {file.fileName}
                  </a>
                  {file.description && (
                    <p className="text-sm text-slate-600">{file.description}</p>
                  )}
                </div>
                <p className="shrink-0 text-sm text-slate-500">
                  {formatUploadedAt(file.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">
            No attachments for this consultation.
          </p>
        )}
      </div>
      {isUploadOpen &&
        createPortal(
          <UploadDocumentsModal
            patientId={patientId}
            visitId={visitId}
            title="Upload Dental Attachments"
            onClose={() => setIsUploadOpen(false)}
          />,
          document.body,
        )}
    </FormSection>
  );
}
