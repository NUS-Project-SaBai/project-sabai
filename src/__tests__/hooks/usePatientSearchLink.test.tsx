import { renderHook } from "@testing-library/react";
import { usePatientSearchLink } from "@/hooks/usePatientSearchLink";

const mocks = vi.hoisted(() => ({
  pathname: "/patient",
  latestByPatient: vi.fn(),
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: mocks.pathname }),
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    referralRouter: { latestByPatient: { useQuery: mocks.latestByPatient } },
  },
}));

function linkFor(pathname: string, patientId: number) {
  mocks.pathname = pathname;
  const { result } = renderHook(() => usePatientSearchLink());
  return result.current.getPatientLink(patientId);
}

describe("usePatientSearchLink", () => {
  beforeEach(() => {
    mocks.latestByPatient.mockReturnValue({
      data: [
        { referralId: 30, patientId: 12 },
        { referralId: 20, patientId: 34 },
      ],
    });
  });

  it("opens the patient record outside stations and referrals", () => {
    expect(linkFor("/patient", 7)).toBe("/patient/7");
    expect(linkFor("/orders", 7)).toBe("/patient/7");
  });

  it("opens the current station's form for the patient", () => {
    expect(linkFor("/vitals", 7)).toBe("/vitals/7");
    expect(linkFor("/vitals/[id]", 7)).toBe("/vitals/7");
    expect(linkFor("/vision/update-vision/[patientId]", 7)).toBe(
      "/vision/update-vision/7",
    );
    expect(linkFor("/consults", 7)).toBe("/consults/7");
    expect(linkFor("/dental/[id]", 7)).toBe("/dental/7");
  });

  it("says in the placeholder where a result opens", () => {
    mocks.pathname = "/vision";
    const { result, rerender } = renderHook(() => usePatientSearchLink());
    expect(result.current.placeholder).toBe("Find patient for Vision…");
    mocks.pathname = "/referrals";
    rerender();
    expect(result.current.placeholder).toBe("Find a patient's referral…");
    mocks.pathname = "/orders";
    rerender();
    expect(result.current.placeholder).toBe("Search patients and sections…");
  });

  it("links a searched patient to their latest referral on referral pages", () => {
    expect(linkFor("/referrals", 12)).toBe("/referrals/30");
    expect(linkFor("/referrals/[id]", 34)).toBe("/referrals/20");
  });

  it("links a patient with no referrals to their patient page", () => {
    expect(linkFor("/referrals", 99)).toBe("/patient/99");
  });

  it("only loads referrals on referral pages", () => {
    linkFor("/patient", 1);
    expect(mocks.latestByPatient).toHaveBeenLastCalledWith(undefined, {
      enabled: false,
    });
    linkFor("/referrals", 1);
    expect(mocks.latestByPatient).toHaveBeenLastCalledWith(undefined, {
      enabled: true,
    });
  });

  it("says it opens the record while the referrals are loading or failed", () => {
    mocks.pathname = "/referrals";
    mocks.latestByPatient.mockReturnValue({ data: undefined, isError: false });
    const { result, rerender } = renderHook(() => usePatientSearchLink());
    expect(result.current.getPatientLink(12)).toBe("/patient/12");
    expect(result.current.target).toBe("record");
    expect(result.current.openLabel).toBe("patient record (referrals loading)");

    mocks.latestByPatient.mockReturnValue({ data: undefined, isError: true });
    rerender();
    expect(result.current.getPatientLink(12)).toBe("/patient/12");
    expect(result.current.openLabel).toBe(
      "patient record (referrals unavailable)",
    );
  });

  it("keeps linking to referrals when a refresh fails", () => {
    mocks.pathname = "/referrals";
    mocks.latestByPatient.mockReturnValue({
      data: [{ referralId: 30, patientId: 12 }],
      isError: true,
    });
    const { result } = renderHook(() => usePatientSearchLink());
    expect(result.current.getPatientLink(12)).toBe("/referrals/30");
    expect(result.current.openLabel).toBe("latest referral");
  });
});
