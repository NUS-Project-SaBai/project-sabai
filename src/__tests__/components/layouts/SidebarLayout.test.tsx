import { render, screen, within } from "@testing-library/react";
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

vi.mock("@/lib/appVersion", () => ({
  getAppVersionLabel: () => "v1.2.3-4-gabcd123",
  getAppVersionTitle: () => "main · abcd123",
}));

describe("SidebarLayout mobile menu", () => {
  const getMobileMenu = () => screen.getByTestId("mobile-sidebar-menu");

  it("starts collapsed", () => {
    render(<SidebarLayout>content</SidebarLayout>);
    expect(getMobileMenu()).toHaveClass("hidden");
  });

  it("opens when the hamburger button is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(screen.getAllByRole("button")[0]);

    expect(getMobileMenu()).toHaveClass("flex");
    expect(getMobileMenu()).not.toHaveClass("hidden");
  });

  it("collapses after a nav item is clicked", async () => {
    const user = userEvent.setup();
    render(<SidebarLayout>content</SidebarLayout>);

    await user.click(screen.getAllByRole("button")[0]);
    const menu = getMobileMenu();
    await user.click(within(menu).getByRole("link", { name: /vitals/i }));

    expect(menu).toHaveClass("hidden");
  });

  it("shows build version in the desktop sidebar", () => {
    render(<SidebarLayout>content</SidebarLayout>);

    const version = screen.getByTestId("app-version");
    expect(version).toHaveTextContent("v1.2.3-4-gabcd123");
    expect(version).toHaveAttribute("title", "main · abcd123");
  });
});
