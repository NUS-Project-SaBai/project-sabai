import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import VillageSelector from "@/components/VillageSelector";

const mocks = vi.hoisted(() => ({
  state: {
    selectedVillageCodeId: 1 as number | null,
    setSelectedVillageCodeId: vi.fn(),
    villageCodes: [
      { id: 1, name: "Phnom Chi", code: "PC", colorHex: "#ff0000" },
      { id: 2, name: "Ta Kev", code: "TK", colorHex: "#00ff00" },
    ] as { id: number; name: string; code: string; colorHex: string }[] | null,
    isLoading: false,
    isError: false,
    error: undefined as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock("@/lib/context/VillageCodeContext", () => ({
  useVillageCode: () => mocks.state,
}));

describe("VillageSelector", () => {
  beforeEach(() => {
    mocks.state.selectedVillageCodeId = 1;
    mocks.state.villageCodes = [
      { id: 1, name: "Phnom Chi", code: "PC", colorHex: "#ff0000" },
      { id: 2, name: "Ta Kev", code: "TK", colorHex: "#00ff00" },
    ];
    mocks.state.setSelectedVillageCodeId.mockReset();
    mocks.state.isError = false;
  });

  it("shows the village name, or just its code when compact", () => {
    const { rerender } = render(<VillageSelector />);
    expect(screen.getByText("Phnom Chi")).toBeInTheDocument();
    rerender(<VillageSelector compact />);
    expect(screen.getByText("PC")).toBeInTheDocument();
    expect(screen.queryByText("Phnom Chi")).not.toBeInTheDocument();
  });

  it("asks for a village when none is selected", () => {
    mocks.state.selectedVillageCodeId = null;
    render(<VillageSelector />);
    expect(screen.getByText("Select village")).toBeInTheDocument();
  });

  it("selects a village and links to the village codes", async () => {
    const user = userEvent.setup();
    render(<VillageSelector />);
    await user.click(
      screen.getByRole("button", {
        name: "Village for new patients and visits",
      }),
    );
    expect(
      screen.getByRole("menuitem", { name: /Manage village codes/ }),
    ).toHaveAttribute("href", "/settings/village-codes");
    await user.click(screen.getByRole("menuitemradio", { name: /Ta Kev/ }));
    expect(mocks.state.setSelectedVillageCodeId).toHaveBeenCalledWith(2);
  });

  it("links to the village codes when there are none", () => {
    mocks.state.villageCodes = [];
    render(<VillageSelector />);
    expect(
      screen.getByRole("link", { name: "No villages available" }),
    ).toHaveAttribute("href", "/settings/village-codes");
  });

  it("offers a retry, not 'no villages', when the list fails to load", async () => {
    mocks.state.villageCodes = null;
    mocks.state.isError = true;
    render(<VillageSelector />);
    expect(screen.queryByText("No villages available")).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Villages could not be loaded. Retry",
      }),
    );
    expect(mocks.state.refetch).toHaveBeenCalled();
  });

  it("keeps the villages when a refresh fails", () => {
    mocks.state.isError = true;
    render(<VillageSelector />);
    expect(screen.getByText("Phnom Chi")).toBeInTheDocument();
  });
});
