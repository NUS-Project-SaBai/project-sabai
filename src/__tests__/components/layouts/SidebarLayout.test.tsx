import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import SidebarLayout from "@/components/layouts/SidebarLayout";
import { paths } from "@/utils/paths";

const { router, signOut } = vi.hoisted(() => ({
  router: { pathname: "/patient", push: vi.fn() },
  signOut: vi.fn(),
}));

vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { signOut } },
}));
vi.mock("@/lib/context/VillageCodeContext", () => ({
  useVillageCode: () => ({
    selectedVillageCodeId: 1,
    setSelectedVillageCodeId: vi.fn(),
    villageCodes: [{ id: 1, name: "Test village", colorHex: "#123456" }],
    isLoading: false,
  }),
}));

const navigation = [
  ["Scan Face", paths.scanFace()],
  ["Patient", paths.patient()],
  ["Vitals", paths.vitals()],
  ["Vision", paths.vision()],
  ["Consults", paths.consults()],
  ["Medication Stock", paths.medicationStock()],
  ["Settings", paths.settings()],
];

function renderLayout() {
  return render(
    <SidebarLayout>
      <p>Page content</p>
    </SidebarLayout>,
  );
}

function desktopSidebar() {
  return screen.getByRole("complementary", { name: "Desktop sidebar" });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  router.pathname = paths.patient();
  signOut.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SidebarLayout", () => {
  it("renders page content and expanded desktop navigation by default", () => {
    renderLayout();

    expect(screen.getByRole("main")).toHaveTextContent("Page content");
    const sidebar = desktopSidebar();
    expect(sidebar).toHaveClass("w-64");
    expect(within(sidebar).getByText("Project Sa'bai")).not.toHaveClass(
      "sr-only",
    );
    expect(
      within(sidebar).getByRole("button", { name: "Test village" }),
    ).toBeVisible();
    for (const [name, href] of navigation) {
      expect(within(sidebar).getByRole("link", { name })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  it("collapses and expands while preserving accessible names and hover titles", async () => {
    const user = userEvent.setup();
    renderLayout();
    const sidebar = desktopSidebar();

    await user.click(
      within(sidebar).getByRole("button", { name: "Collapse sidebar" }),
    );

    expect(sidebar).toHaveClass("w-20");
    expect(within(sidebar).getByText("Project Sa'bai")).toHaveClass("sr-only");
    expect(
      within(sidebar).queryByRole("button", { name: "Test village" }),
    ).not.toBeInTheDocument();
    for (const [name, href] of navigation) {
      const link = within(sidebar).getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("title", name);
      expect(within(link).getByText(name)).toHaveClass("sr-only");
    }
    const signOutButton = within(sidebar).getByRole("button", {
      name: "Sign out",
    });
    expect(signOutButton).toHaveAttribute("title", "Sign out");
    expect(within(signOutButton).getByText("Sign out")).toHaveClass("sr-only");

    await user.click(
      within(sidebar).getByRole("button", { name: "Expand sidebar" }),
    );

    expect(sidebar).toHaveClass("w-64");
    expect(
      within(sidebar).getByRole("button", { name: "Test village" }),
    ).toBeVisible();
    for (const [name] of navigation) {
      const link = within(sidebar).getByRole("link", { name });
      expect(link).not.toHaveAttribute("title");
      expect(within(link).getByText(name)).not.toHaveClass("sr-only");
    }
    expect(within(signOutButton).getByText("Sign out")).not.toHaveClass(
      "sr-only",
    );
  });

  it("keeps the persisted preference in sync when toggles are batched", () => {
    renderLayout();
    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });

    act(() => {
      fireEvent.click(toggle);
      fireEvent.click(toggle);
    });

    expect(desktopSidebar()).toHaveClass("w-64");
    expect(localStorage.getItem("sidebarCollapsed")).toBe("false");
  });

  it("persists both collapsed and expanded preferences across remounts", async () => {
    const user = userEvent.setup();
    const first = renderLayout();
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(localStorage.getItem("sidebarCollapsed")).toBe("true");
    first.unmount();

    const second = renderLayout();
    expect(desktopSidebar()).toHaveClass("w-20");
    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(localStorage.getItem("sidebarCollapsed")).toBe("false");
    second.unmount();

    renderLayout();
    expect(desktopSidebar()).toHaveClass("w-64");
  });

  it("hydrates server markup before restoring a collapsed preference", async () => {
    localStorage.setItem("sidebarCollapsed", "true");
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <SidebarLayout>Content</SidebarLayout>,
    );
    expect(getItem).not.toHaveBeenCalled();
    expect(within(container).getByRole("complementary")).toHaveClass("w-64");
    const onRecoverableError = vi.fn();

    let root: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, <SidebarLayout>Content</SidebarLayout>, {
        onRecoverableError,
      });
    });
    try {
      expect(within(container).getByRole("complementary")).toHaveClass("w-20");
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("falls back to expanded navigation for an invalid stored value", () => {
    localStorage.setItem("sidebarCollapsed", "invalid");
    renderLayout();
    expect(desktopSidebar()).toHaveClass("w-64");
  });

  it("keeps the toggle working when browser storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    const user = userEvent.setup();
    renderLayout();
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(desktopSidebar()).toHaveClass("w-20");
    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(desktopSidebar()).toHaveClass("w-64");
  });

  it.each([paths.patient(), paths.patientDetail(42)])(
    "highlights the patient link at %s in either desktop state",
    async (pathname) => {
      router.pathname = pathname;
      const user = userEvent.setup();
      renderLayout();
      const sidebar = within(desktopSidebar());
      expect(sidebar.getByRole("link", { name: "Patient" })).toHaveClass(
        "bg-secondary-50",
      );
      expect(sidebar.getByRole("link", { name: "Vitals" })).not.toHaveClass(
        "bg-secondary-50",
      );
      await user.click(
        sidebar.getByRole("button", { name: "Collapse sidebar" }),
      );
      expect(sidebar.getByRole("link", { name: "Patient" })).toHaveClass(
        "bg-secondary-50",
      );
    },
  );

  it("signs out before redirecting to login from the collapsed sidebar", async () => {
    let finishSignOut!: () => void;
    signOut.mockReturnValue(
      new Promise<void>((resolve) => {
        finishSignOut = resolve;
      }),
    );
    const user = userEvent.setup();
    renderLayout();
    const sidebar = within(desktopSidebar());
    await user.click(sidebar.getByRole("button", { name: "Collapse sidebar" }));
    await user.click(sidebar.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.push).not.toHaveBeenCalled();
    await act(async () => finishSignOut());
    expect(router.push).toHaveBeenCalledWith(paths.login());
  });

  it("keeps mobile labels expanded and supports menu toggling and outside clicks", async () => {
    localStorage.setItem("sidebarCollapsed", "true");
    const user = userEvent.setup();
    renderLayout();
    const menuButton = screen.getByRole("button", {
      name: "Toggle navigation menu",
    });
    const mobileNav = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(mobileNav).toHaveClass("hidden");

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    expect(mobileNav).toHaveClass("flex");
    for (const [name] of navigation) {
      expect(within(mobileNav).getByText(name)).not.toHaveClass("sr-only");
    }
    fireEvent.mouseDown(
      within(mobileNav).getByRole("link", { name: "Patient" }),
    );
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await user.click(menuButton);
    expect(mobileNav).toHaveClass("hidden");
    await user.click(menuButton);
    fireEvent.mouseDown(screen.getByRole("main"));
    expect(mobileNav).toHaveClass("hidden");
    expect(desktopSidebar()).toHaveClass("w-20");
  });
});
