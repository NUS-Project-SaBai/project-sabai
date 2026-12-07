import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SidebarLayout from "@/components/layouts/SidebarLayout";
import { SessionProvider, useSession } from "@/lib/context/SessionContext";
import { reportUnauthorized } from "@/lib/context/authEvents";
import { rememberPatient } from "@/hooks/useRecentPatients";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: "/patient",
  asPath: "/patient",
  signOut: vi.fn(),
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
  onAuthStateChange: vi.fn(),
  authStateHandler: null as ((event: string, session: unknown) => void) | null,
}));

vi.mock("next/router", () => ({
  useRouter: () => ({
    pathname: mocks.pathname,
    asPath: mocks.asPath,
    push: mocks.push,
  }),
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

const SESSION = { access_token: "token-1", user: { id: "user-1" } };

/** The shell inside the app-level session provider, as in `_app`. */
async function renderSignedInShell(queryClient = createQueryClient()) {
  mocks.getSession.mockResolvedValue({ data: { session: SESSION } });
  const view = renderWithQueryClient(
    queryClient,
    <SessionProvider>
      <SidebarLayout>
        <SessionProbe />
      </SidebarLayout>
    </SessionProvider>,
  );
  await screen.findByText("session: signedIn");
  return { ...view, queryClient };
}

function SessionProbe() {
  const { state } = useSession();
  return <p>session: {state.kind}</p>;
}

const signOutButton = () =>
  screen.getByRole("button", { name: /^sign(ing)? out/i });

describe("sign-out cache clearing", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.signOut.mockReset();
    mocks.pathname = "/patient";
    mocks.asPath = "/patient";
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

    await renderSignedInShell(queryClient);

    await userEvent.setup().click(signOutButton());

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
    // Signed out elsewhere (another tab, a revoked token): leave the page.
    expect(mocks.push).toHaveBeenCalledWith("/login");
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

  it("forgets the recent patients on sign-out", async () => {
    rememberPatient(7);
    expect(localStorage.getItem("sabai.recent-patients.v1")).toBe("[7]");

    await renderSignedInShell();
    await userEvent.setup().click(signOutButton());

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(localStorage.getItem("sabai.recent-patients.v1")).toBeNull();
  });

  it("signs out once on a double click, showing it is busy", async () => {
    let finish: (value: { error: null }) => void = () => {};
    mocks.signOut.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await renderSignedInShell();
    const user = userEvent.setup();

    await user.click(signOutButton());
    expect(await screen.findByText("Signing out…")).toBeInTheDocument();
    expect(signOutButton()).toBeDisabled();
    await user.dblClick(signOutButton());
    expect(mocks.signOut).toHaveBeenCalledTimes(1);

    await act(async () => finish({ error: null }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
  });

  it("drops the session on this device when the server can't be reached", async () => {
    mocks.signOut
      .mockResolvedValueOnce({ error: new Error("Failed to fetch") })
      .mockResolvedValueOnce({ error: null });
    await renderSignedInShell();

    await userEvent.setup().click(signOutButton());

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(mocks.signOut.mock.calls).toEqual([[], [{ scope: "local" }]]);
  });

  it("stays signed in when the sign-out fails entirely", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.signOut.mockResolvedValue({ error: new Error("storage") });
    await renderSignedInShell();

    await userEvent.setup().click(signOutButton());

    expect(await screen.findByText("session: signedIn")).toBeInTheDocument();
    expect(signOutButton()).toBeEnabled();
    expect(mocks.push).not.toHaveBeenCalled();
    vi.mocked(console.error).mockRestore();
  });

  it("forgets the selected village on sign-out", async () => {
    localStorage.setItem(
      "villageCodeState",
      JSON.stringify({ selectedVillageCodeId: 2 }),
    );
    await renderSignedInShell();

    await userEvent.setup().click(signOutButton());

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(localStorage.getItem("villageCodeState")).toBeNull();
  });

  it("does not let a late getSession() undo a sign-out", async () => {
    let answer: (value: unknown) => void = () => {};
    mocks.getSession.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderWithQueryClient(
      createQueryClient(),
      <SessionProvider>
        <SessionProbe />
      </SessionProvider>,
    );
    await waitFor(() => expect(mocks.authStateHandler).not.toBeNull());

    act(() => mocks.authStateHandler?.("SIGNED_IN", SESSION));
    act(() => mocks.authStateHandler?.("SIGNED_OUT", null));
    await act(async () => answer({ data: { session: SESSION } }));

    expect(screen.getByText("session: signedOut")).toBeInTheDocument();
  });

  it("sends an expired session to login, coming back to the same page", async () => {
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.asPath = "/patient/12?tab=visits";
    const queryClient = createQueryClient();
    queryClient.setQueryData(["patients", "getById"], { id: 12 });
    await renderSignedInShell(queryClient);

    // Any tRPC request answered UNAUTHORIZED reports it.
    act(() => reportUnauthorized());

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        "/login?redirectTo=%2Fpatient%2F12%3Ftab%3Dvisits",
      ),
    );
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(screen.getByText("session: expired")).toBeInTheDocument();
    // The dead session's cookies go too, so the proxy lets /login load.
    await waitFor(() =>
      expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" }),
    );
  });

  it("does not navigate away from the login page itself", async () => {
    mocks.pathname = "/login";
    renderWithQueryClient(
      createQueryClient(),
      <SessionProvider>
        <SessionProbe />
      </SessionProvider>,
    );
    await waitFor(() => expect(mocks.authStateHandler).not.toBeNull());
    act(() => mocks.authStateHandler?.("SIGNED_OUT", null));
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
