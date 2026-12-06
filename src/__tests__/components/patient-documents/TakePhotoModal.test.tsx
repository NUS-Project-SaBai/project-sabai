import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "react-hot-toast";
import userEvent from "@testing-library/user-event";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import TakePhotoModal from "@/components/patient-documents/TakePhotoModal";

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

// A tiny JPEG-typed data URL ("hello" in base64) stands in for a camera capture.
const CAPTURE = "data:image/jpeg;base64,aGVsbG8=";

vi.mock("@/components/interactive/inputs/WebcamInput", () => ({
  WebcamInput: ({
    setImageDetails,
  }: {
    setImageDetails: (picture: string | null) => void;
  }) => (
    <button type="button" onClick={() => setImageDetails(CAPTURE)}>
      Capture
    </button>
  ),
}));

const PATIENT_ID = 3;
const fetchMock = vi.fn();

async function renderModal(defaultDescription?: string) {
  const onClose = vi.fn();
  const onUploaded = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TakePhotoModal
        patientId={PATIENT_ID}
        onClose={onClose}
        onUploaded={onUploaded}
        defaultDescription={defaultDescription}
      />
      <Toaster />
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await screen.findByRole("button", { name: "Upload" });
  return { onClose, onUploaded, user };
}

describe("TakePhotoModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    toast.remove();
    vi.stubGlobal("fetch", fetchMock);
    createUploadUrl.mockImplementation(async ({ fileName }) => ({
      key: `patients/${PATIENT_ID}/${fileName}`,
      url: "https://bucket.s3.example.com",
      fields: { "Content-Type": "image/jpeg", Policy: "p" },
    }));
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    confirmUpload.mockResolvedValue({ id: 1 });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("disables upload until a photo is taken", async () => {
    await renderModal();
    expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  });

  it("uploads the captured photo as a JPEG with its description", async () => {
    const { onClose, user } = await renderModal();

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.type(
      screen.getByRole("textbox", { name: "Photo description" }),
      "Referral letter",
    );
    await user.click(screen.getByRole("button", { name: "Upload" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createUploadUrl).toHaveBeenCalledWith({
      patientId: PATIENT_ID,
      fileName: expect.stringMatching(/^photo-\d{8}-\d{6}\.jpg$/),
      contentType: "image/jpeg",
      size: 5,
    });
    const body = fetchMock.mock.calls[0][1].body as FormData;
    expect((body.get("file") as File).type).toBe("image/jpeg");
    expect(confirmUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: PATIENT_ID,
        description: "Referral letter",
      }),
    );
    expect(listInvalidate).toHaveBeenCalledWith({ patientId: PATIENT_ID });
  });

  it("passes the new file id and captured image to onUploaded", async () => {
    confirmUpload.mockResolvedValue({ id: 42 });
    const { onUploaded, user } = await renderModal("Mouth photo");

    await user.click(screen.getByRole("button", { name: "Capture" }));
    expect(
      screen.getByRole("textbox", { name: "Photo description" }),
    ).toHaveValue("Mouth photo");
    await user.click(screen.getByRole("button", { name: "Upload" }));

    await waitFor(() =>
      expect(onUploaded).toHaveBeenCalledWith({
        fileId: 42,
        dataUrl: CAPTURE,
      }),
    );
    expect(confirmUpload).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Mouth photo" }),
    );
  });

  it("stays open and shows the error when the upload fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    const { onClose, onUploaded, user } = await renderModal();

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(screen.getByRole("button", { name: "Upload" }));

    expect(await screen.findByText(/S3 responded 403/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(confirmUpload).not.toHaveBeenCalled();
  });
});
