import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import NotificationsPage from "@/pages/notifications";
import {
  assertLoadingSpinner,
  assertTableContents,
} from "@/__tests__/utils/helper-functions";
import { formatShortVisitDate, formatVisitDate } from "@/lib/utils/visit";
import { renderWithTrpc } from "@/__tests__/utils/trpc-harness";

// As returned by broadcasts.list: newest first.
const MOCK_BROADCASTS = [
  {
    id: 3,
    title: "Clinic closing",
    body: "Pack up by 5pm",
    severity: "critical",
    createdBy: null,
    createdAt: new Date("2026-06-22T14:30:00"),
    publishedAt: new Date("2026-06-22T14:30:01"),
    attempts: 0,
    senderName: "Alice",
  },
  {
    id: 2,
    title: "Low stock",
    body: "Paracetamol is running low",
    severity: "warning",
    createdBy: null,
    createdAt: new Date("2026-06-21T09:05:00"),
    publishedAt: new Date("2026-06-21T09:05:01"),
    attempts: 0,
    senderName: null,
  },
  {
    id: 1,
    title: "Welcome",
    body: "Have a good trip",
    severity: "info",
    createdBy: null,
    createdAt: new Date("2026-06-20T08:00:00"),
    publishedAt: new Date("2026-06-20T08:00:01"),
    attempts: 0,
    senderName: "Bob",
  },
];

let sent: unknown[] = [];

/**
 * Renders the notifications page against a recording tRPC link. `list` may be
 * data or a function (throw to fail, return a pending promise to stay loading)
 * and `sendResult` decides how the send mutation settles.
 */
function renderNotifications({
  list = MOCK_BROADCASTS,
  sendResult = "success",
}: {
  list?: unknown | (() => unknown);
  sendResult?: "success" | "error" | "pending";
} = {}) {
  return renderWithTrpc(
    <>
      <NotificationsPage />
      <Toaster />
    </>,
    {
      handlers: (path, input) => {
        if (path === "broadcastsRouter.list") {
          return typeof list === "function" ? list() : list;
        }
        if (path === "broadcastsRouter.send") {
          sent.push(input);
          if (sendResult === "error") throw new Error("Network error");
          if (sendResult === "pending") return new Promise(() => {});
          return { ...MOCK_BROADCASTS[0], ...(input as object) };
        }
        throw new Error(`Unexpected tRPC path: ${path}`);
      },
    },
  );
}

async function fillForm({
  title,
  body,
  severity,
}: {
  title: string;
  body: string;
  severity?: string;
}) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Title/), title);
  await user.type(screen.getByLabelText(/Message/), body);
  if (severity) await user.click(screen.getByText(severity));
  return user;
}

describe("NotificationsPage", () => {
  beforeEach(() => {
    sent = [];
    toast.dismiss();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("renders the page heading", () => {
    renderNotifications();

    expect(
      screen.getByRole("heading", { name: "Notifications" }),
    ).toBeInTheDocument();
  });

  describe("history", () => {
    it("renders broadcasts newest first with a label per severity", async () => {
      renderNotifications();

      assertTableContents(await screen.findByRole("table"), [
        ["Severity", "Broadcast", "Sent by", "Sent"],
        [
          "Critical",
          "Clinic closingPack up by 5pm",
          "Alice",
          formatShortVisitDate(MOCK_BROADCASTS[0].createdAt),
        ],
        [
          "Warning",
          "Low stockParacetamol is running low",
          "Unknown",
          formatShortVisitDate(MOCK_BROADCASTS[1].createdAt),
        ],
        [
          "Info",
          "WelcomeHave a good trip",
          "Bob",
          formatShortVisitDate(MOCK_BROADCASTS[2].createdAt),
        ],
      ]);
    });

    it("shows the full send date and time on hover", async () => {
      renderNotifications();

      const [firstRow] = within(await screen.findByRole("table"))
        .getAllByRole("row")
        .slice(1);
      expect(
        within(firstRow).getByText(
          formatShortVisitDate(MOCK_BROADCASTS[0].createdAt),
        ),
      ).toHaveAttribute("title", formatVisitDate(MOCK_BROADCASTS[0].createdAt));
    });

    it("renders every field of each broadcast as a card for mobile", async () => {
      renderNotifications();

      const cards = within(
        await screen.findByRole("list", { name: "Broadcast history" }),
      ).getAllByRole("listitem");

      expect(cards.map((card) => card.textContent)).toEqual([
        `Clinic closingCriticalPack up by 5pmAlice · ${formatShortVisitDate(MOCK_BROADCASTS[0].createdAt)}`,
        `Low stockWarningParacetamol is running lowUnknown · ${formatShortVisitDate(MOCK_BROADCASTS[1].createdAt)}`,
        `WelcomeInfoHave a good tripBob · ${formatShortVisitDate(MOCK_BROADCASTS[2].createdAt)}`,
      ]);
    });

    it("collapses long bodies behind a show more toggle", async () => {
      const user = userEvent.setup();
      const longBody = "Please dispense conservatively. ".repeat(10);
      renderNotifications({
        list: [{ ...MOCK_BROADCASTS[0], body: longBody }],
      });

      const list = await screen.findByRole("list", {
        name: "Broadcast history",
      });
      const toggle = within(list).getByRole("button", { name: "Show more" });
      expect(toggle).toHaveAttribute("aria-expanded", "false");

      await user.click(toggle);

      expect(toggle).toHaveTextContent("Show less");
      expect(toggle).toHaveAttribute("aria-expanded", "true");
    });

    it("does not offer show more for short bodies", async () => {
      renderNotifications();

      await screen.findByRole("table");
      expect(
        screen.queryByRole("button", { name: "Show more" }),
      ).not.toBeInTheDocument();
    });

    it("shows a loading state", () => {
      renderNotifications({ list: () => new Promise(() => {}) });

      assertLoadingSpinner("Loading broadcasts…");
    });

    it("shows an empty state", async () => {
      renderNotifications({ list: [] });

      expect(await screen.findByText("No broadcasts yet")).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("list", { name: "Broadcast history" }),
      ).not.toBeInTheDocument();
    });

    it("shows an error state", async () => {
      renderNotifications({
        list: () => {
          throw new Error("Test query failed");
        },
      });

      expect(
        await screen.findByText("Failed to load broadcasts."),
      ).toBeInTheDocument();
    });
  });

  describe("compose form", () => {
    it("shows validation errors and does not send when title and body are empty", async () => {
      const user = userEvent.setup();
      renderNotifications({ list: [] });

      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      expect(
        await screen.findByText("Please enter a title."),
      ).toBeInTheDocument();
      expect(screen.getByText("Please enter a message.")).toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it("treats whitespace-only fields as empty", async () => {
      renderNotifications({ list: [] });

      const user = await fillForm({ title: "   ", body: "   " });
      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      expect(
        await screen.findByText("Please enter a title."),
      ).toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it("sends the trimmed payload, then resets the form and toasts", async () => {
      const { requests } = renderNotifications({ list: [] });

      const user = await fillForm({
        title: "  Clinic closing ",
        body: "Pack up by 5pm",
        severity: "Critical",
      });
      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      await waitFor(() =>
        expect(sent).toEqual([
          {
            title: "Clinic closing",
            body: "Pack up by 5pm",
            severity: "critical",
          },
        ]),
      );
      expect(await screen.findByText("Broadcast sent!")).toBeInTheDocument();
      // The realtime listener owns the history refresh, so the form must not
      // trigger a second list fetch.
      expect(
        requests.filter(({ path }) => path === "broadcastsRouter.list"),
      ).toHaveLength(1);
      await waitFor(() => {
        expect(screen.getByLabelText(/Title/)).toHaveValue("");
      });
      expect(screen.getByLabelText(/Message/)).toHaveValue("");
    });

    it("defaults severity to info", async () => {
      renderNotifications({ list: [] });

      const user = await fillForm({ title: "Hi", body: "There" });
      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      await waitFor(() =>
        expect(sent).toEqual([
          { title: "Hi", body: "There", severity: "info" },
        ]),
      );
    });

    it("disables submit while sending", async () => {
      renderNotifications({ list: [], sendResult: "pending" });

      const user = await fillForm({ title: "Hi", body: "There" });
      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      expect(
        await screen.findByRole("button", { name: "Sending…" }),
      ).toBeDisabled();
    });

    it("keeps the form values and shows an error toast when sending fails", async () => {
      renderNotifications({ list: [], sendResult: "error" });

      const user = await fillForm({ title: "Clinic closing", body: "5pm" });
      await user.click(screen.getByRole("button", { name: "Send broadcast" }));

      expect(
        await screen.findByText("Failed to send broadcast."),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/Title/)).toHaveValue("Clinic closing");
      expect(screen.getByLabelText(/Message/)).toHaveValue("5pm");
    });
  });
});
