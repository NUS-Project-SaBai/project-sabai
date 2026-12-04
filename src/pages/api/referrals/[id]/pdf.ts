import type { NextApiRequest, NextApiResponse } from "next";
import type { CreateNextContextOptions } from "@trpc/server/adapters/next";
import { TRPCError } from "@trpc/server";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";
import { createContext } from "@/server/context";
import { appRouter } from "@/server/routers/_app";
import {
  referralPdfFilename,
  renderReferralPdf,
  type ReferralPdfData,
} from "@/server/pdf/ReferralPdf";

/**
 * GET /api/referrals/:id/pdf — the referral report as an inline PDF.
 *
 * Data comes from referralRouter.getPdfData through a server-side caller, so
 * this route gets the same login and account-link checks as every tRPC call.
 * It is a plain route rather than a procedure because tRPC responses are JSON;
 * opening this URL in a new tab lets the browser show the PDF directly.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const id = Number(req.query.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "Invalid referral id" });
  }

  // createContext only reads req and res; the tRPC `info` field is unused.
  const ctx = await createContext({ req, res } as CreateNextContextOptions);
  const caller = appRouter.createCaller(ctx);

  let data: ReferralPdfData;
  try {
    data = await caller.referralRouter.getPdfData({ id });
  } catch (err) {
    if (!(err instanceof TRPCError)) throw err;
    return res
      .status(getHTTPStatusCodeFromError(err))
      .json({ error: err.message });
  }

  const pdf = await renderReferralPdf(data);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${referralPdfFilename(data)}"`,
  );
  // Patient data: never let a shared cache keep a copy.
  res.setHeader("Cache-Control", "private, no-store");
  res.status(200).send(pdf);
}
