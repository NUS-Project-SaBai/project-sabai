import { useMutation } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";

type FileToUpload = { file: File; description: string };

// "a.pdf - reason". Server messages often already start with the file name.
function failureMessage(file: File, reason: unknown) {
  const message = reason instanceof Error ? reason.message : "Upload failed";
  return message.startsWith(file.name) ? message : `${file.name} - ${message}`;
}

type UploadFailure = { item: FileToUpload; message: string };
type UploadedFile = { item: FileToUpload; fileId: number };

/** Thrown when any file fails; carries the failed files so they can be retried. */
export class UploadFailedError extends Error {
  constructor(public failures: UploadFailure[]) {
    super(`Failed to upload:\n${failures.map((f) => f.message).join("\n")}`);
  }
}

/**
 * Uploads files for a patient and refreshes the patient's document list. Each file uploads on
 * its own, so one failure doesn't stop the rest. Resolves with the uploaded files and their new
 * file ids; if any file failed, the mutation instead errors with every failure.
 */
export function useUploadPatientFiles(patientId: number, visitId?: number) {
  const createUploadUrl = trpc.filesRouter.createUploadUrl.useMutation();
  const confirmUpload = trpc.filesRouter.confirmUpload.useMutation();
  const utils = trpc.useUtils();

  // Get a presigned S3 form, POST the file to S3, then record it.
  const uploadOne = async ({ file, description }: FileToUpload) => {
    const { key, url, fields } = await createUploadUrl.mutateAsync({
      patientId,
      visitId,
      fileName: file.name,
      contentType: file.type,
      size: file.size,
    });

    // S3 requires every policy field before the file.
    const form = new FormData();
    Object.entries(fields).forEach(([name, value]) => form.append(name, value));
    form.append("file", file);
    const response = await fetch(url, { method: "POST", body: form });
    if (!response.ok) throw new Error(`S3 responded ${response.status}`);

    const { id } = await confirmUpload.mutateAsync({
      patientId,
      visitId,
      key,
      fileName: file.name,
      description: description.trim(),
    });
    return id;
  };

  return useMutation<UploadedFile[], UploadFailedError, FileToUpload[]>({
    mutationFn: async (items) => {
      const settled = await Promise.allSettled(items.map(uploadOne));
      const results = settled.map((result, i) => {
        const item = items[i];
        if (result.status === "rejected") {
          console.error(result.reason);
          const message = failureMessage(item.file, result.reason);
          return { ok: false as const, item, message };
        }
        return { ok: true as const, item, fileId: result.value };
      });
      const failures = results.filter((result) => !result.ok);
      if (failures.length > 0) throw new UploadFailedError(failures);
      return results.filter((result) => result.ok);
    },
    // Refresh whenever at least one file made it, even if others failed.
    onSettled: (_data, error, items) => {
      if (error && error.failures.length === items.length) return;
      utils.filesRouter.listByPatientId.invalidate({ patientId });
      if (visitId !== undefined) {
        utils.filesRouter.listByVisitId.invalidate({ visitId });
      }
    },
  });
}
