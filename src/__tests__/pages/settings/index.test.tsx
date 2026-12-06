import { render, screen } from "@testing-library/react";
import SettingsPage from "@/pages/settings";
import { assertBreadcrumbs } from "@/__tests__/utils/helper-functions";

describe("SettingsPage", () => {
  it("links to referral partners", () => {
    render(<SettingsPage />);

    expect(
      screen.getByRole("link", { name: "Referral Partners" }),
    ).toHaveAttribute("href", "/settings/referral-partners");
    expect(
      screen.getByText("Clinics and hospitals patients are referred to."),
    ).toBeInTheDocument();
  });

  it("links to referral runs", () => {
    render(<SettingsPage />);

    expect(screen.getByRole("link", { name: "Referral Runs" })).toHaveAttribute(
      "href",
      "/settings/referral-runs",
    );
    expect(
      screen.getByText("Manage bus run dates and times."),
    ).toBeInTheDocument();
  });

  it("renders header and links to village codes", () => {
    render(<SettingsPage />);

    expect(
      screen.getByRole("heading", { name: "Settings" }),
    ).toBeInTheDocument();
    assertBreadcrumbs(["Home", "Settings"]);
    expect(screen.getByRole("link", { name: "Village Codes" })).toHaveAttribute(
      "href",
      "/settings/village-codes",
    );
    expect(
      screen.getByText("The code and colour that start each patient's ID."),
    ).toBeInTheDocument();
  });
});
