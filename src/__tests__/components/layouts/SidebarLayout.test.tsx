import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SidebarLayout from "@/components/layouts/SidebarLayout";

vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/patient", push: vi.fn() }),
}));

vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { signOut: vi.fn() } },
}));

// Sign-out (and its session provider) has its own tests.
vi.mock("@/hooks/useSignOut", () => ({
  useSignOut: () => vi.fn(),
  useSigningOut: () => false,
}));

vi.mock("@/components/VillageSelector", () => ({
  default: () => <div />,
}));

// The shell loads the search with next/dynamic; stand in a marker for it.
vi.mock("next/dynamic", () => ({
  default: () =>
    function SearchStub({ open }: { open: boolean }) {
      return open ? <div role="dialog" aria-label="Search" /> : null;
    },
}));

vi.mock("@/hooks/usePatientSearchLink", () => ({
  usePatientSearchLink: () => ({
    getPatientLink: (id: number) => `/patient/${id}`,
    placeholder: "Search patients and sections…",
  }),
}));

describe("SidebarLayout mobile menu", () => {
  const getMobileMenu = () => screen.findByTestId("mobile-sidebar-menu");

  it("starts collapsed", () => {
    render(<SidebarLayout>content</SidebarLayout>);
    expect(screen.queryByTestId("mobile-sidebar-menu")).not.toBeInTheDocument();
  });

  it("opens when the hamburger button is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    const menu = await getMobileMenu();
    expect(menu).toBeInTheDocument();
    expect(menu).toHaveAttribute("data-state", "open");
  });

  it("collapses after a nav item is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    const menu = await getMobileMenu();
    await user.click(within(menu).getByRole("link", { name: /vitals/i }));

    await waitFor(() =>
      expect(
        screen.queryByTestId("mobile-sidebar-menu"),
      ).not.toBeInTheDocument(),
    );
  });
});

describe("SidebarLayout search", () => {
  it("opens the search from the app bar box and the phone search icon", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);
    // The box (tablets and up) and the icon (phones) both open it.
    const triggers = screen.getAllByRole("button", { name: /Search patients/ });
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      await user.click(trigger);
      expect(
        await screen.findByRole("dialog", { name: "Search" }),
      ).toBeInTheDocument();
      await user.keyboard("{Escape}");
    }
  });

  it("names the current section in the app bar for phones", () => {
    render(<SidebarLayout>content</SidebarLayout>);
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Patients")).toBeInTheDocument();
  });

  it("links to scan face from the app bar", () => {
    render(<SidebarLayout>content</SidebarLayout>);
    expect(
      screen.getByRole("link", { name: "Find patient by face" }),
    ).toHaveAttribute("href", "/scan-face");
  });

  it("opens the search with / outside a text field", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);
    await user.keyboard("/");
    expect(
      await screen.findByRole("dialog", { name: "Search" }),
    ).toBeInTheDocument();
  });

  it("does not open the search over the navigation sheet or a page dialog", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);
    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    await screen.findByTestId("mobile-sidebar-menu");
    await user.keyboard("{Control>}k{/Control}");
    expect(
      screen.queryByRole("dialog", { name: "Search" }),
    ).not.toBeInTheDocument();
  });

  it("does not open the search with Ctrl+K while a page dialog is open", async () => {
    const user = userEvent.setup();
    render(
      <SidebarLayout>
        <div role="dialog" aria-label="Edit patient" />
      </SidebarLayout>,
    );
    await user.keyboard("{Control>}k{/Control}");
    expect(
      screen.queryByRole("dialog", { name: "Search" }),
    ).not.toBeInTheDocument();
  });
});
