import { act, fireEvent, render, screen, within } from "@testing-library/react";
import UniversalSearch from "@/components/layouts/UniversalSearch";
import {
  clearRecentPatients,
  rememberPatient,
} from "@/hooks/useRecentPatients";
import type { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: "/patient",
  listQuery: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ push: mocks.push, pathname: mocks.pathname }),
}));

vi.mock("@/hooks/useSignOut", () => ({ useSignOut: () => mocks.signOut }));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    patientsRouter: { listWithLatestVisit: { useQuery: mocks.listQuery } },
    referralRouter: {
      latestByPatient: { useQuery: () => ({ data: undefined }) },
    },
  },
}));

const patient: PatientsRouterListWithLatestVisitItem = {
  id: 1,
  name: "Somchai Phuket",
  identificationNumber: "AB123456",
  contactNo: "081 234 5678",
  gender: "male",
  dateOfBirth: new Date("1990-01-01"),
  drugAllergy: "Penicillin",
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "",
  patientImageUrl: null,
  rekognitionFaceId: null,
  villageCode: "PC",
  villageColorHex: "#ff0000",
  lastVisitDate: null,
};
const nok = {
  ...patient,
  id: 2,
  name: "Nok",
  contactNo: null,
  drugAllergy: "",
};

function mockPatients(
  overrides: Partial<{
    data: unknown;
    isLoading: boolean;
    isError: boolean;
  }> = {},
) {
  mocks.listQuery.mockReturnValue({
    data: [patient, nok],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  });
}

const input = () =>
  screen.getByRole("combobox", {
    name: "Search patients, sections and actions",
  });

function searchFor(query: string) {
  fireEvent.change(input(), { target: { value: query } });
  act(() => vi.advanceTimersByTime(150));
}

const patientIds = () =>
  screen
    .queryAllByRole("option")
    .flatMap((option) =>
      option.dataset.patientId ? [Number(option.dataset.patientId)] : [],
    );

function renderSearch(onOpenChange = vi.fn()) {
  render(<UniversalSearch open onOpenChange={onOpenChange} />);
  return onOpenChange;
}

const highlightedOption = () =>
  screen
    .getAllByRole("option")
    .find((option) => option.getAttribute("aria-selected") === "true");

describe("UniversalSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    mocks.pathname = "/patient";
    mocks.push.mockReset();
    clearRecentPatients();
    mockPatients();
  });

  afterEach(() => vi.useRealTimers());

  it("lists recent patients and the sections when the box is empty", () => {
    rememberPatient(2);
    renderSearch();
    expect(screen.getByText("Recent patients")).toBeInTheDocument();
    expect(patientIds()).toEqual([2]);
    expect(screen.getByRole("option", { name: "Vitals" })).toBeInTheDocument();
  });

  it("finds patients by name, any form of the ID, ID number and phone", () => {
    renderSearch();
    for (const query of [
      "Somchaj",
      "PC0001",
      "pc1",
      "0001",
      "AB123456",
      "0812345678",
      "234 5678",
    ]) {
      searchFor(query);
      // Exact matches come first; fuzzy neighbours ("PC0002") may follow.
      expect(patientIds()[0], query).toBe(1);
    }
  });

  it("shows an exact code before fuzzy alternatives without duplicates", () => {
    renderSearch();
    searchFor("PC0002");
    expect(patientIds()).toEqual([2, 1]);
  });

  it("flags each patient's drug allergy in the results", () => {
    renderSearch();
    searchFor("Somchai");
    const option = screen.getByRole("option", { name: /Somchai Phuket/ });
    expect(
      within(option).getByText("Drug allergy: Penicillin"),
    ).toBeInTheDocument();
  });

  it("finds sections by clinical keywords", () => {
    renderSearch();
    searchFor("bp");
    expect(screen.getByRole("option", { name: "Vitals" })).toBeInTheDocument();
    searchFor("glasses");
    expect(screen.getByRole("option", { name: "Vision" })).toBeInTheDocument();
    searchFor("ingredient");
    expect(
      screen.getByRole("option", { name: "Active ingredients" }),
    ).toBeInTheDocument();
  });

  it("opens the highlighted result with Enter and moves with the arrows", () => {
    const onOpenChange = renderSearch();
    searchFor("Nok");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(mocks.push).toHaveBeenCalledWith("/patient/2");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("opens the patient in the current station, or the record with Shift+Enter", () => {
    mocks.pathname = "/vitals";
    renderSearch();
    searchFor("Nok");
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(mocks.push).toHaveBeenLastCalledWith("/vitals/2");
    expect(screen.getByText(/open in Vitals/)).toBeInTheDocument();

    fireEvent.keyDown(input(), { key: "Enter", shiftKey: true });
    expect(mocks.push).toHaveBeenLastCalledWith("/patient/2");
  });

  it("has quick links to the record and every station", () => {
    renderSearch();
    searchFor("Nok");
    // Quick links are for mouse and touch; the keyboard uses Enter/Shift+Enter.
    const option = screen.getByRole("option", { name: /Nok/ });
    fireEvent.click(within(option).getByText("Dental"));
    expect(mocks.push).toHaveBeenCalledWith("/dental/2");
  });

  it("remembers an opened patient as recent", () => {
    renderSearch();
    searchFor("Somchai");
    fireEvent.keyDown(input(), { key: "Enter" });
    searchFor("");
    expect(patientIds()).toEqual([1]);
  });

  it("offers sign out as an action", () => {
    renderSearch();
    searchFor("sign");
    fireEvent.click(screen.getByRole("option", { name: "Sign out" }));
    expect(mocks.signOut).toHaveBeenCalled();
  });

  it("says when nothing matches, and while patients are still loading", () => {
    renderSearch();
    searchFor("zzzz");
    expect(screen.getByText("Nothing matches “zzzz”.")).toBeInTheDocument();

    mockPatients({ data: undefined, isLoading: true });
    searchFor("zzzzz");
    expect(screen.getByText("Loading patients…")).toBeInTheDocument();
  });

  it("tells a failed load apart from no matches", () => {
    mockPatients({ data: undefined, isError: true });
    renderSearch();
    searchFor("PC1");
    expect(
      screen.getByText("Patients could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nothing matches/)).not.toBeInTheDocument();
  });

  it("caps the patient results", () => {
    mockPatients({
      data: Array.from({ length: 40 }, (_, index) => ({
        ...patient,
        id: index + 1,
      })),
    });
    renderSearch();
    searchFor("Somchai");
    expect(patientIds()).toHaveLength(25);
  });

  describe("acts on what is typed, not on stale results", () => {
    it("opens the typed patient when Enter beats the debounce", () => {
      // An empty box lists the recent patient first.
      rememberPatient(1);
      renderSearch();
      fireEvent.change(input(), { target: { value: "Nok" } });
      // No timers advanced: the list on screen is still the recent patients.
      fireEvent.keyDown(input(), { key: "Enter" });
      expect(mocks.push).toHaveBeenCalledTimes(1);
      expect(mocks.push).toHaveBeenCalledWith("/patient/2");
    });

    it("moves through the typed query's results before the debounce", () => {
      renderSearch();
      searchFor("Somchai");
      fireEvent.change(input(), { target: { value: "PC0002" } });
      fireEvent.keyDown(input(), { key: "ArrowDown" });
      // "PC0002" lists Nok then Somchai; down from the first is Somchai.
      expect(patientIds()).toEqual([2, 1]);
      expect(highlightedOption()).toHaveAttribute("data-patient-id", "1");
    });

    it("keeps the highlighted patient when a refetch reorders the rows", () => {
      const somchaiTwo = { ...patient, id: 3, name: "Somchai Tw" };
      mockPatients({ data: [patient, somchaiTwo] });
      const onOpenChange = vi.fn();
      const { rerender } = render(
        <UniversalSearch open onOpenChange={onOpenChange} />,
      );
      searchFor("Somchai");
      const [first, second] = patientIds();
      fireEvent.keyDown(input(), { key: "ArrowDown" });
      expect(highlightedOption()).toHaveAttribute(
        "data-patient-id",
        String(second),
      );

      // A background refetch brings a new match that sorts first.
      const newcomer = { ...patient, id: 4, name: "Somchai" };
      mockPatients({ data: [newcomer, patient, somchaiTwo] });
      rerender(<UniversalSearch open onOpenChange={onOpenChange} />);
      expect(patientIds()).not.toEqual([first, second]);

      fireEvent.keyDown(input(), { key: "Enter" });
      expect(mocks.push).toHaveBeenCalledWith(`/patient/${second}`);
    });

    it("does not open a section while the recent patients are loading", () => {
      rememberPatient(1);
      mockPatients({ data: undefined, isLoading: true });
      renderSearch();
      expect(screen.getByText("Loading recent patients…")).toBeInTheDocument();
      expect(highlightedOption()).toBeUndefined();
      fireEvent.keyDown(input(), { key: "Enter" });
      expect(mocks.push).not.toHaveBeenCalled();
      // The arrows still reach the sections.
      fireEvent.keyDown(input(), { key: "ArrowDown" });
      expect(highlightedOption()).toBe(screen.getAllByRole("option")[0]);
    });

    it("keeps the last results with a notice when a refresh fails", () => {
      mockPatients({ isError: true });
      renderSearch();
      searchFor("Nok");
      expect(patientIds()).toEqual([2]);
      expect(screen.getByText(/Couldn.t refresh/)).toBeInTheDocument();
      expect(
        screen.queryByText("Patients could not be loaded."),
      ).not.toBeInTheDocument();
    });
  });
});
