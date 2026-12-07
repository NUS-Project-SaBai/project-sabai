import { render } from "@testing-library/react";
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
});
