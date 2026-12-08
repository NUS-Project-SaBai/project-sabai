import { render, screen } from "@testing-library/react";
import { VisitSummaryPanel } from "@/components/consults/VisitSummaryPanel";

const { visionQuery } = vi.hoisted(() => ({ visionQuery: vi.fn() }));
vi.mock("@/components/consults/ClinicalFlagsPanel", () => ({
  ClinicalFlagsPanel: () => null,
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    vitalsRouter: {
      getByVisitId: { useQuery: () => ({ data: null, isLoading: false }) },
    },
    eyesightRouter: { getByVisitId: { useQuery: visionQuery } },
  },
}));

it.each([
  [{ rightEyeDegree: "NLP", leftEyeDegree: "6/6" }, "Right eye"],
  [{ rightEyeDegree: "6/6", leftEyeDegree: "NLP" }, "Left eye"],
  [{ rightEyeDegree: "NLP", leftEyeDegree: "NLP" }, "Right eye and Left eye"],
  [{ rightEyeDegree: " nlp ", leftEyeDegree: "LP" }, "Right eye"],
  [{ rightEyePinhole: "NLP" }, "Right eye"],
  [{ rightEyeDegreeAfterGlasses: "NLP" }, "Right eye"],
  [{ leftEyePinhole: "NLP" }, "Left eye"],
])("flags NLP and identifies the affected eye for %j", (data, eyes) => {
  visionQuery.mockReturnValue({ data, isLoading: false });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    `No light perception (NLP): ${eyes}.`,
  );
});

it.each([
  null,
  {},
  { rightEyeDegree: "LP", leftEyeDegree: "CF" },
  { rightEyeDegree: "CF", leftEyeDegree: "6/6" },
])("does not flag other or unrecorded vision values: %j", (data) => {
  visionQuery.mockReturnValue({ data, isLoading: false });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("removes the alert when a different visit has no NLP finding", () => {
  visionQuery.mockReturnValue({
    data: { rightEyeDegree: "NLP" },
    isLoading: false,
  });
  const { rerender } = render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toBeInTheDocument();
  visionQuery.mockReturnValue({
    data: { rightEyeDegree: "6/6" },
    isLoading: false,
  });
  rerender(
    <VisitSummaryPanel
      visitId={2}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it.each([
  [{ rightEyeDegree: "HM", leftEyeDegree: "CF" }, "Right eye"],
  [{ rightEyeDegree: "CF", leftEyeDegree: "HM" }, "Left eye"],
  [{ rightEyeDegree: "HM", leftEyeDegree: "HM" }, "Right eye and Left eye"],
  [{ rightEyeDegree: " hm " }, "Right eye"],
  [{ leftEyePinhole: "HM" }, "Left eye"],
  [{ leftEyeDegreeAfterGlasses: "HM" }, "Left eye"],
])("flags HM and identifies the affected eye for %j", (data, eyes) => {
  visionQuery.mockReturnValue({ data, isLoading: false });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    `Hand movement only (HM): ${eyes}.`,
  );
});

it("shows HM and NLP findings together for different eyes", () => {
  visionQuery.mockReturnValue({
    data: { rightEyeDegree: "HM", leftEyeDegree: "NLP" },
    isLoading: false,
  });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Hand movement only (HM): Right eye.",
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No light perception (NLP): Left eye.",
  );
});

it("shows an explicit warning when vision records cannot be loaded", () => {
  visionQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
  });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Unable to load vision records. HM/NLP findings could not be checked.",
  );
});

it("flags independent No HM and NLP answers even when the acuity is CF", () => {
  visionQuery.mockReturnValue({
    data: {
      rightEyeDegree: "CF",
      lowVisionResults: {
        rightEyeDegree: { fingers: true, hand: false, light: false },
      },
    },
    isLoading: false,
  });
  render(
    <VisitSummaryPanel
      visitId={1}
      visitDate="2026-12-08"
      patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No light perception (NLP): Right eye.",
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No hand movement detected: Right eye.",
  );
});
