import { render, screen } from "@testing-library/react";
import { AllergyFlag } from "@/components/patient/AllergyFlag";

describe("AllergyFlag", () => {
  describe("compact", () => {
    it("shows the first allergy, a count of the rest, and the full list to screen readers", () => {
      render(<AllergyFlag allergy="Penicillin, sulfa, latex" />);
      expect(screen.getByText("Penicillin")).toBeInTheDocument();
      expect(screen.getByText("+2")).toBeInTheDocument();
      expect(
        screen.getByText("3 drug allergies: Penicillin, sulfa, latex"),
      ).toHaveClass("sr-only");
    });

    it.each(["", "None", "nkda", null])("renders nothing for %j", (allergy) => {
      const { container } = render(<AllergyFlag allergy={allergy} />);
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe("full", () => {
    it("lists every allergy in a labelled band", () => {
      render(<AllergyFlag allergy="Penicillin; aspirin" variant="full" />);
      const band = screen.getByRole("group", { name: "2 drug allergies" });
      expect(band).toHaveTextContent("Penicillin, aspirin");
    });

    it("says there are no known allergies for a 'none' answer", () => {
      render(<AllergyFlag allergy="None" variant="full" />);
      expect(screen.getByText("No known drug allergies")).toBeInTheDocument();
    });

    it("asks staff to record allergies when the answer is empty", () => {
      render(<AllergyFlag allergy="" variant="full" />);
      expect(
        screen.getByText(/Drug allergies not recorded/),
      ).toBeInTheDocument();
    });
  });
});
