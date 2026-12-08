// @vitest-environment node
//
// The route's own behaviour: method and id checks, mapping tRPC errors to
// HTTP statuses, and the PDF response headers. The data query and the PDF
// layout have their own tests (referral_router.test.ts, ReferralPdf.test.ts).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import { TRPCError } from "@trpc/server";
import handler from "@/pages/api/referrals/[id]/pdf";

const mocks = vi.hoisted(() => ({
  getPdfData: vi.fn(),
  getDentalPdfData: vi.fn(),
  renderDentalReferralPdf: vi.fn(),
  renderReferralPdf: vi.fn(),
}));

vi.mock("@/server/context", () => ({
  createContext: vi.fn(async () => ({})),
}));

vi.mock("@/server/routers/_app", () => ({
  appRouter: {
    createCaller: () => ({
      referralRouter: {
        getPdfData: mocks.getPdfData,
        getDentalPdfData: mocks.getDentalPdfData,
      },
    }),
  },
}));

// Keep the real referralPdfFilename; skip the slow real render.
vi.mock("@/server/pdf/ReferralPdf", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/pdf/ReferralPdf")>()),
  renderReferralPdf: mocks.renderReferralPdf,
  renderDentalReferralPdf: mocks.renderDentalReferralPdf,
}));

// Only the fields the route reads itself (for the filename).
const MOCK_PDF_DATA = {
  referral: { id: 11 },
  village: { code: "PC" },
  patient: { id: 12 },
};
const MOCK_PDF_BYTES = Buffer.from("%PDF-1.3 mock");

function createResponse() {
  const res = {
    statusCode: 0,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
    send(body: unknown) {
      res.body = body;
      return res;
    },
  };
  return res;
}

async function callRoute({
  method = "GET",
  id = "11",
  source = undefined as string | undefined,
} = {}) {
  const req = { method, query: { id, source }, headers: {} };
  const res = createResponse();
  await handler(
    req as unknown as NextApiRequest,
    res as unknown as NextApiResponse,
  );
  return res;
}

describe("GET /api/referrals/[id]/pdf", () => {
  beforeEach(() => {
    mocks.getPdfData.mockReset().mockResolvedValue(MOCK_PDF_DATA);
    mocks.renderReferralPdf.mockReset().mockResolvedValue(MOCK_PDF_BYTES);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("serves the referral's PDF inline, never cached", async () => {
    // When
    const res = await callRoute();
    // Then
    expect(mocks.getPdfData).toHaveBeenCalledWith({ id: 11 });
    expect(res.statusCode).toBe(200);
    expect(res.headers).toStrictEqual({
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="referral11_PC0012.pdf"',
      "Cache-Control": "private, no-store",
    });
    expect(res.body).toBe(MOCK_PDF_BYTES);
  });

  it("rejects methods other than GET", async () => {
    // When
    const res = await callRoute({ method: "POST" });
    // Then
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("GET");
    expect(mocks.getPdfData).not.toHaveBeenCalled();
  });

  it("rejects an id that is not an integer", async () => {
    // When
    const res = await callRoute({ id: "abc" });
    // Then
    expect(res.statusCode).toBe(400);
    expect(mocks.getPdfData).not.toHaveBeenCalled();
  });

  it.each([
    { code: "BAD_REQUEST", status: 400 },
    { code: "UNAUTHORIZED", status: 401 },
    { code: "FORBIDDEN", status: 403 },
    { code: "NOT_FOUND", status: 404 },
  ] as const)(
    "answers $status when the query fails with $code",
    async ({ code, status }) => {
      // Given
      mocks.getPdfData.mockRejectedValue(
        new TRPCError({ code, message: "No access" }),
      );
      // When
      const res = await callRoute();
      // Then - the status and message come back, and nothing is rendered
      expect(res.statusCode).toBe(status);
      expect(res.body).toStrictEqual({ error: "No access" });
      expect(mocks.renderReferralPdf).not.toHaveBeenCalled();
    },
  );

  it("logs a server error and answers 500 without its details", async () => {
    // Given - a database failure, wrapped the way the tRPC caller wraps it
    const error = new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: 'relation "referrals" does not exist',
    });
    mocks.getPdfData.mockRejectedValue(error);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    // When
    const res = await callRoute();
    // Then - the client gets a generic message; the details go to the log
    expect(res.statusCode).toBe(500);
    expect(res.body).toStrictEqual({ error: "Internal server error" });
    expect(consoleError).toHaveBeenCalledWith(
      "referral pdf: getPdfData failed",
      { referralId: 11, error },
    );
    expect(mocks.renderReferralPdf).not.toHaveBeenCalled();
  });
});

it("uses the dental referral ID namespace for the dental PDF", async () => {
  mocks.getDentalPdfData.mockResolvedValueOnce(MOCK_PDF_DATA);
  mocks.renderDentalReferralPdf.mockResolvedValueOnce(MOCK_PDF_BYTES);
  const res = await callRoute({ source: "dental" });
  expect(mocks.getDentalPdfData).toHaveBeenCalledWith({ id: 11 });
  expect(mocks.getPdfData).not.toHaveBeenCalled();
  expect(res.statusCode).toBe(200);
  expect(res.headers["Content-Disposition"]).toBe(
    'inline; filename="dental-referral11_PC0012.pdf"',
  );
  expect(res.headers["Cache-Control"]).toBe("private, no-store");
});

it.each([
  ["UNAUTHORIZED", 401],
  ["NOT_FOUND", 404],
] as const)(
  "returns %s for a denied or missing dental referral",
  async (code, status) => {
    mocks.getDentalPdfData.mockRejectedValueOnce(new TRPCError({ code }));
    expect((await callRoute({ source: "dental" })).statusCode).toBe(status);
    expect(mocks.renderDentalReferralPdf).not.toHaveBeenCalled();
  },
);
