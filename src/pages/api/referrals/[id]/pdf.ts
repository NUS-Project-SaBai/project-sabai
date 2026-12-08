import type { NextApiRequest, NextApiResponse } from "next";
import { getTRPCErrorFromUnknown } from "@trpc/server";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";
import { createContext } from "@/server/context";
import { appRouter } from "@/server/routers/_app";
import {
  referralPdfFilename,
  renderReferralPdf,
  dentalReferralPdfFilename,
  renderDentalReferralPdf,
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

  const ctx = await createContext({ req, res });
  const caller = appRouter.createCaller(ctx);

  const source = req.query.source;
  if (source !== undefined && source !== "dental") {
    return res.status(400).json({ error: "Invalid referral source" });
  }

  let report: { filename: string; pdf: Buffer };
  try {
    if (source === "dental") {
      const data = await caller.referralRouter.getDentalPdfData({ id });
      report = {
        filename: dentalReferralPdfFilename(data),
        pdf: await renderDentalReferralPdf(data),
      };
    } else {
      const data = await caller.referralRouter.getPdfData({ id });
      report = {
        filename: referralPdfFilename(data),
        pdf: await renderReferralPdf(data),
      };
    }
  } catch (err) {
    // The caller hands back every failure as a TRPCError; a database error
    // arrives as INTERNAL_SERVER_ERROR carrying the database's own message.
    const error = getTRPCErrorFromUnknown(err);
    const status = getHTTPStatusCodeFromError(error);
    if (status >= 500) {
      // Keep the details in the server log rather than the response.
      console.error("referral pdf: getPdfData failed", {
        referralId: id,
        error,
      });
      return res.status(status).json({ error: "Internal server error" });
    }
    return res.status(status).json({ error: error.message });
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${report.filename}"`);
  // Patient data: never let a shared cache keep a copy.
  res.setHeader("Cache-Control", "private, no-store");
  res.status(200).send(report.pdf);
}
