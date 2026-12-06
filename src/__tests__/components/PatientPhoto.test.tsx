import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PatientPhoto } from "@/components/PatientPhoto";

const src = (container: HTMLElement) =>
  container.querySelector("img")?.getAttribute("src");

describe("PatientPhoto", () => {
  it.each([null, undefined, "", "  "])(
    "shows the default avatar for %j",
    (pictureUrl) => {
      const { container } = render(<PatientPhoto pictureUrl={pictureUrl} />);
      expect(src(container)).toMatch(/\/default-profile\.svg$/);
    },
  );

  it("shows the patient's photo", () => {
    const { container } = render(
      <PatientPhoto pictureUrl="https://example.com/p.jpg" />,
    );
    expect(src(container)).toBe("https://example.com/p.jpg");
  });

  describe("zoomable", () => {
    const CLOUDINARY =
      "https://res.cloudinary.com/demo/image/upload/v1/patients/p.jpg";

    it("enlarges the photo in a dialog named after the patient", async () => {
      const user = userEvent.setup();
      render(<PatientPhoto pictureUrl={CLOUDINARY} zoomable name="Nok" />);

      await user.click(
        screen.getByRole("button", { name: "Enlarge photo of Nok" }),
      );

      const dialog = await screen.findByRole("dialog", { name: "Nok" });
      const large = screen.getByRole("img", { name: "Photo of Nok" });
      expect(dialog).toContainElement(large);
      // A sharper copy than the 40px thumbnail.
      expect(large.getAttribute("src")).toContain("w_800");
    });

    it("does not open the link or row it sits in", async () => {
      const user = userEvent.setup();
      const onRowClick = vi.fn();
      render(
        <div onClick={onRowClick}>
          <PatientPhoto pictureUrl={CLOUDINARY} zoomable name="Nok" />
        </div>,
      );
      await user.click(
        screen.getByRole("button", { name: "Enlarge photo of Nok" }),
      );
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("is not a button without a photo", () => {
      render(<PatientPhoto pictureUrl={null} zoomable name="Nok" />);
      expect(
        screen.queryByRole("button", { name: /Enlarge photo/ }),
      ).not.toBeInTheDocument();
    });

    it("is not a button unless asked", () => {
      render(<PatientPhoto pictureUrl={CLOUDINARY} name="Nok" />);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
  });
});
