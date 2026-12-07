import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "react-hot-toast";
import userEvent from "@testing-library/user-event";
import { render, screen, waitFor } from "@testing-library/react";
import UploadPhotoModal from "@/components/patient-documents/UploadPhotoModal";

const { mockTrpc, listInvalidate, createUploadUrl, confirmUpload } = vi.hoisted(
  () => {
    const listInvalidate = vi.fn();
    const createUploadUrl = vi.fn();
    const confirmUpload = vi.fn();
    return {
      listInvalidate,
      createUploadUrl,
      confirmUpload,
      mockTrpc: {
        useUtils: vi.fn(() => ({
          filesRouter: { listByPatientId: { invalidate: listInvalidate } },
        })),
        filesRouter: {
          createUploadUrl: {
            useMutation: vi.fn(() => ({ mutateAsync: createUploadUrl })),
          },
          confirmUpload: {
            useMutation: vi.fn(() => ({ mutateAsync: confirmUpload })),
          },
        },
      },
    };
  },
);

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const PATIENT_ID = 3;
const fetchMock = vi.fn();
const PREVIEW = "data:image/jpeg;base64,aGVsbG8=";

function jpeg(name: string, contents = "hello") {
  return new File([contents], name, { type: "image/jpeg" });
}

async function renderModal(defaultDescription?: string) {
  const onClose = vi.fn();
  const onUploaded = vi.fn();
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <UploadPhotoModal
        patientId={PATIENT_ID}
        onClose={onClose}
        onUploaded={onUploaded}
        defaultDescription={defaultDescription}
      />
      <Toaster />
    </QueryClientProvider>,
  );
  const input =
    view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const user = userEvent.setup({ applyAccept: false });
  await screen.findByRole("button", { name: "Upload" });
  return { onClose, onUploaded, input, user, view };
}

describe("UploadPhotoModal", () => {
  beforeEach(() => {
    toast.remove();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(
      function (this: FileReader) {
        Object.defineProperty(this, "result", { value: PREVIEW, configurable: true });
        this.onload?.({ target: this } as ProgressEvent<FileReader>);
      },
    );
    createUploadUrl.mockImplementation(async ({ fileName }) => ({
      key: `patients/${PATIENT_ID}/${fileName}`,
      url: "https://bucket.s3.example.com",
      fields: { "Content-Type": "image/jpeg", Policy: "p" },
    }));
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    confirmUpload.mockResolvedValue({ id: 1 });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("disables upload until an image is selected", async () => {
    await renderModal();
    expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  });

  it("rejects a non-image before upload", async () => {
    const { input, user } = await renderModal();
    await user.upload(
      input,
      new File(["%PDF"], "note.pdf", { type: "application/pdf" }),
    );

    expect(
      await screen.findByText("note.pdf - Only JPEG and PNG images are allowed"),
    ).toBeInTheDocument();
    expect(createUploadUrl).not.toHaveBeenCalled();
  });

  it("uploads the selected image and passes it to onUploaded", async () => {
    confirmUpload.mockResolvedValue({ id: 42 });
    const { input, user, onClose, onUploaded } =
      await renderModal("Mouth photo");

    await user.upload(input, jpeg("mouth.jpg"));
    expect(
      await screen.findByRole("img", { name: "Selected mouth photo" }),
    ).toHaveAttribute("src", PREVIEW);
    expect(
      screen.getByRole("textbox", { name: "Photo description" }),
    ).toHaveValue("Mouth photo");

    await user.click(screen.getByRole("button", { name: "Upload" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createUploadUrl).toHaveBeenCalledWith({
      patientId: PATIENT_ID,
      fileName: "mouth.jpg",
      contentType: "image/jpeg",
      size: 5,
    });
    expect(confirmUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: PATIENT_ID,
        description: "Mouth photo",
      }),
    );
    expect(onUploaded).toHaveBeenCalledWith({
      fileId: 42,
      dataUrl: PREVIEW,
    });
    expect(listInvalidate).toHaveBeenCalledWith({ patientId: PATIENT_ID });
  });

  it("stays open and shows the error when the upload fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    const { input, user, onClose, onUploaded } = await renderModal();

    await user.upload(input, jpeg("mouth.jpg"));
    await user.click(screen.getByRole("button", { name: "Upload" }));

    expect(await screen.findByText(/S3 responded 403/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });
});
