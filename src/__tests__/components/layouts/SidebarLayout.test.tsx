import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SidebarLayout from "@/components/layouts/SidebarLayout";

vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/patient", push: vi.fn() }),
}));

vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { signOut: vi.fn() } },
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
  it("opens the search from the app bar", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);
    await user.click(screen.getByRole("button", { name: /Search patients/ }));
    expect(
      await screen.findByRole("dialog", { name: "Search" }),
    ).toBeInTheDocument();
  });

  it("opens the search with / outside a text field", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);
    await user.keyboard("/");
    expect(
      await screen.findByRole("dialog", { name: "Search" }),
    ).toBeInTheDocument();
  });
});
