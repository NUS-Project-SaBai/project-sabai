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

describe("SidebarLayout mobile menu", () => {
  const getMobileMenu = () => screen.findByTestId("mobile-sidebar-menu");

  it("starts collapsed", () => {
    render(<SidebarLayout>content</SidebarLayout>);
    expect(screen.queryByTestId("mobile-sidebar-menu")).not.toBeInTheDocument();
  });

  it("opens when the hamburger button is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(screen.getAllByRole("button")[0]);

    const menu = await getMobileMenu();
    expect(menu).toBeInTheDocument();
    expect(menu).toHaveAttribute("data-state", "open");
  });

  it("collapses after a nav item is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(screen.getAllByRole("button")[0]);
    const menu = await getMobileMenu();
    await user.click(within(menu).getByRole("link", { name: /vitals/i }));

    await waitFor(() =>
      expect(
        screen.queryByTestId("mobile-sidebar-menu"),
      ).not.toBeInTheDocument(),
    );
  });
});
