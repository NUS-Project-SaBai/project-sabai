import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SidebarLayout from "@/components/layouts/SidebarLayout";
import { SessionProvider } from "@/lib/context/SessionContext";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
  onAuthStateChange: vi.fn(),
  authStateHandler: null as ((event: string, session: unknown) => void) | null,
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/patient", push: mocks.push }),
}));

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    auth: {
      signOut: mocks.signOut,
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    },
  },
}));

vi.mock("@/components/VillageSelector", () => ({
  default: () => <div />,
}));

vi.mock("@/components/layouts/PatientSearch", () => ({
  default: () => <div />,
}));

vi.mock("@/hooks/usePatientSearchLink", () => ({
  usePatientSearchLink: () => ({
    getPatientLink: (id: number) => `/patient/${id}`,
    placeholder: "Search patients…",
  }),
}));

function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderWithQueryClient(queryClient: QueryClient, ui: React.ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe("sign-out cache clearing", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.authStateHandler = null;
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.onAuthStateChange.mockImplementation(
      (handler: (event: string, session: unknown) => void) => {
        mocks.authStateHandler = handler;
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } };
      },
    );
  });

  it("clears the react-query cache before redirecting to login", async () => {
    const queryClient = createQueryClient();
    const cacheSizesAtNavigation: number[] = [];
    mocks.push.mockImplementation(() => {
      cacheSizesAtNavigation.push(queryClient.getQueryCache().getAll().length);
    });
    queryClient.setQueryData(
      ["patients", "listWithLatestVisit"],
      [{ id: 1, name: "Previous user's patient" }],
    );
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);

    renderWithQueryClient(queryClient, <SidebarLayout>content</SidebarLayout>);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /sign out/i }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    // The cache was already empty when navigation started.
    expect(cacheSizesAtNavigation).toEqual([0]);
  });

  it("clears the cache on a SIGNED_OUT auth event", async () => {
    const queryClient = createQueryClient();

    renderWithQueryClient(
      queryClient,
      <SessionProvider>
        <div>protected content</div>
      </SessionProvider>,
    );

    await waitFor(() => expect(mocks.authStateHandler).not.toBeNull());
    queryClient.setQueryData(["orders", "list"], [{ id: 1 }]);
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);

    act(() => {
      mocks.authStateHandler?.("SIGNED_OUT", null);
    });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("keeps cached data on other auth events", async () => {
    const queryClient = createQueryClient();

    renderWithQueryClient(
      queryClient,
      <SessionProvider>
        <div>protected content</div>
      </SessionProvider>,
    );

    await waitFor(() => expect(mocks.authStateHandler).not.toBeNull());
    queryClient.setQueryData(["patients", "listWithLatestVisit"], [{ id: 1 }]);

    act(() => {
      mocks.authStateHandler?.("TOKEN_REFRESHED", null);
    });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
  });
});
