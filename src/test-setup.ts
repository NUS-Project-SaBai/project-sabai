import "@testing-library/jest-dom";
// Server/router integration tests read DATABASE_URL etc. from .env.
import "dotenv/config";
import { isDatabaseLocal } from "@/lib/environmentUtils";

// Never run integration tests against a non-local (dev/prod) database.
if (typeof window === "undefined" && !isDatabaseLocal()) {
  throw new Error(
    `Integration tests refused: DATABASE_URL does not point to localhost.\n` +
      `Run \`supabase start\` and ensure .env points to the local instance.`,
  );
}

// Browser APIs jsdom lacks. Skipped in `@vitest-environment node` tests.
beforeAll(() => {
  if (typeof window === "undefined") return;

  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });

  // Jsdom does not implement ResizeObserver (used by TruncatedText).
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // Jsdom does not implement window.matchMedia by default, see below website for explanation:
  // https://rebeccamdeprey.com/blog/mock-windowmatchmedia-in-vitest
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(), // deprecated
      removeListener: vi.fn(), // deprecated
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  // Radix (dialog/select/popper) observes layout.
  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    value: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });

  // Radix Select checks pointer capture and scrolls options into view.
  Object.defineProperty(Element.prototype, "hasPointerCapture", {
    writable: true,
    value: vi.fn(() => false),
  });
  Object.defineProperty(Element.prototype, "setPointerCapture", {
    writable: true,
    value: vi.fn(),
  });
  Object.defineProperty(Element.prototype, "releasePointerCapture", {
    writable: true,
    value: vi.fn(),
  });
  Element.prototype.scrollIntoView = vi.fn();
});
