import type { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/login";

const mocks = vi.hoisted(() => ({ signInWithPassword: vi.fn() }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { signInWithPassword: mocks.signInWithPassword },
  }),
  serializeCookieHeader: () => "",
}));

function call(method: string, body?: unknown) {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    appendHeader() {
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(value: unknown) {
      this.body = value;
      return this;
    },
  };
  return handler(
    { method, body } as NextApiRequest,
    res as unknown as NextApiResponse,
  ).then(() => res);
}

describe("POST /api/login", () => {
  it("rejects other methods instead of failing", async () => {
    const res = await call("GET");
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("POST");
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("asks for an email and password", async () => {
    const res = await call("POST", {});
    expect(res.statusCode).toBe(400);
  });

  it("signs in", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const res = await call("POST", { email: "a@b.co", password: "x" });
    expect(res.statusCode).toBe(200);
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "x",
    });
  });
});
