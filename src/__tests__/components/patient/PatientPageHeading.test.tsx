import { render, screen } from "@testing-library/react";
import { PatientPageHeading } from "@/components/patient/PatientPageHeading";

describe("PatientPageHeading", () => {
  it("shows the patient photo beside the title", () => {
    render(
      <PatientPageHeading
        pictureUrl="https://example.com/patient-photo.jpg"
        patientName="John Doe"
        title="Patient Vitals — John Doe (0001)"
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Patient Vitals — John Doe (0001)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "John Doe" })).toHaveAttribute(
      "src",
      "https://example.com/patient-photo.jpg",
    );
  });

  it("falls back to the default avatar when there is no photo", () => {
    render(
      <PatientPageHeading
        pictureUrl={null}
        patientName="Jane Doe"
        title="Consult — Jane Doe (0002)"
      />,
    );

    expect(screen.getByRole("img", { name: "Jane Doe" })).toHaveAttribute(
      "src",
      "/default-profile.svg",
    );
  });

  it("renders subtitle and actions when provided", () => {
    render(
      <PatientPageHeading
        pictureUrl={null}
        patientName="John Doe"
        title="Consult — John Doe (0001)"
        subtitle={<p>30 yrs • Male</p>}
        actions={<button type="button">Documents</button>}
      />,
    );

    expect(screen.getByText("30 yrs • Male")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Documents" }),
    ).toBeInTheDocument();
  });
});
