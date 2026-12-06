import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "@/pages/login";

const mocks = vi.hoisted(() => ({
  query: {} as Record<string, string | string[] | undefined>,
  replace: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ query: mocks.query, replace: mocks.replace }),
}));

vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { signInWithPassword: mocks.signInWithPassword } },
}));

async function logIn() {
  const user = userEvent.setup();
  render(<Login />);
  await user.type(screen.getByLabelText(/Email address/), "a@b.co");
  await user.type(screen.getByLabelText(/Password/), "secret");
  await user.click(screen.getByRole("button", { name: /Continue/ }));
}

describe("Login", () => {
  beforeEach(() => {
    mocks.query = {};
    mocks.replace.mockReset().mockResolvedValue(true);
    mocks.signInWithPassword.mockResolvedValue({ error: null });
  });

  it("goes to the patient list by default", async () => {
    await logIn();
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/patient"));
  });

  it("goes back to the page that sent the user to log in", async () => {
    mocks.query = { redirectTo: "/vitals/3?tab=history" };
    await logIn();
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/vitals/3?tab=history"),
    );
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example"])(
    "ignores a redirect off the site (%s)",
    async (redirectTo) => {
      mocks.query = { redirectTo };
      await logIn();
      await waitFor(() =>
        expect(mocks.replace).toHaveBeenCalledWith("/patient"),
      );
    },
  );

  it("stays on the page and says why when sign-in fails", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    await logIn();
    expect(
      await screen.findByText("Invalid login credentials"),
    ).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
