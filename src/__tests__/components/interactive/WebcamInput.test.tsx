import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Webcam from "react-webcam";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";

const OLD = "https://example.com/old.jpg";
const CAPTURE = "data:image/jpeg;base64,new";

function Field({
  initial = null,
  autoStart,
}: {
  initial?: string | null;
  autoStart?: boolean;
}) {
  const [photo, setPhoto] = useState<string | null>(initial);
  return (
    <>
      <WebcamInput
        imageDetails={photo}
        setImageDetails={setPhoto}
        autoStart={autoStart}
      />
      <output aria-label="Photo">{photo ?? "none"}</output>
    </>
  );
}

function stubCamera(getUserMedia?: () => Promise<MediaStream>) {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: getUserMedia ? { getUserMedia } : undefined,
  });
}

describe("WebcamInput", () => {
  beforeEach(() => {
    // A camera that never answers keeps the field live.
    stubCamera(() => new Promise(() => {}));
    Webcam.prototype.getScreenshot = () => CAPTURE;
  });

  it("shows an existing photo without starting the camera", () => {
    render(<Field initial={OLD} />);
    expect(document.getElementById("webcam")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Retake Photo" }),
    ).toBeInTheDocument();
  });

  it("waits for Take Photo when the photo is optional", async () => {
    const user = userEvent.setup();
    render(<Field autoStart={false} />);
    expect(document.getElementById("webcam")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Take Photo" }));

    expect(document.getElementById("webcam")).toBeInTheDocument();
  });

  it("can undo a retake and get the stored photo back", async () => {
    const user = userEvent.setup();
    render(<Field initial={OLD} />);

    await user.click(screen.getByRole("button", { name: "Retake Photo" }));
    expect(screen.getByLabelText("Photo")).toHaveTextContent("none");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByLabelText("Photo")).toHaveTextContent(OLD);
    expect(
      screen.getByRole("button", { name: "Retake Photo" }),
    ).toBeInTheDocument();
  });

  it("captures a photo and shows it", async () => {
    const user = userEvent.setup();
    render(<Field />);

    await user.click(screen.getByRole("button", { name: "Capture" }));

    expect(screen.getByLabelText("Photo")).toHaveTextContent(CAPTURE);
    expect(document.getElementById("webcam")).not.toBeInTheDocument();
  });

  it("says when the camera has no frame yet instead of doing nothing", async () => {
    const user = userEvent.setup();
    Webcam.prototype.getScreenshot = () => null;
    render(<Field />);

    await user.click(screen.getByRole("button", { name: "Capture" }));

    expect(screen.getByText(/The camera isn't ready yet/)).toBeInTheDocument();
    expect(screen.getByLabelText("Photo")).toHaveTextContent("none");
  });

  it("explains when the camera cannot start and offers a retry", async () => {
    stubCamera(undefined);
    render(<Field />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Camera unavailable",
    );
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Capture" }),
    ).not.toBeInTheDocument();
  });

  it("blocks capturing and retaking while locked", () => {
    const { rerender } = render(
      <WebcamInput imageDetails={OLD} setImageDetails={vi.fn()} locked />,
    );
    expect(screen.getByRole("button", { name: "Retake Photo" })).toBeDisabled();
    rerender(
      <WebcamInput imageDetails={null} setImageDetails={vi.fn()} locked />,
    );
    expect(screen.getByRole("button", { name: "Capture" })).toBeDisabled();
  });
});
