import { act, renderHook, screen } from "@testing-library/react";
import { createElement, Fragment, type ReactNode } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import {
  useFormMutation,
  type FormMutationHook,
  type FormMutationOptions,
} from "@/hooks/useFormMutation";

type Variables = { name: string };

let mutationOptions: Parameters<FormMutationHook<Variables>>[0];
const mutate = vi.fn();

const useMutation: FormMutationHook<Variables> = (options) => {
  mutationOptions = options;
  return { mutate, isPending: false };
};

function wrapper({ children }: { children: ReactNode }) {
  return createElement(
    Fragment,
    null,
    children,
    createElement(Toaster),
    createElement(Toaster, { id: "modal" }),
  );
}

function renderFormMutation(options: Partial<FormMutationOptions> = {}) {
  return renderHook(
    () =>
      useFormMutation(useMutation, {
        successMessage: "Saved!",
        errorMessage: "Could not save.",
        ...options,
      }),
    { wrapper },
  );
}

function triggerError(error: unknown) {
  act(() => mutationOptions.onError?.(error));
}

describe("useFormMutation", () => {
  beforeEach(() => {
    toast.dismiss();
  });

  it("shows the fallback for an uncoded error", async () => {
    renderFormMutation();

    triggerError(new Error("network boom"));

    expect(await screen.findByText("Could not save.")).toBeInTheDocument();
    expect(screen.queryByText("network boom")).not.toBeInTheDocument();
  });

  it("shows the server-authored message for a CONFLICT error", async () => {
    renderFormMutation();

    triggerError({
      message: "Another village already has this code.",
      data: { code: "CONFLICT" },
    });

    expect(
      await screen.findByText("Another village already has this code."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Could not save.")).not.toBeInTheDocument();
  });

  it("always shows the fallback for an INTERNAL_SERVER_ERROR", async () => {
    renderFormMutation();

    triggerError({
      message: "Prisma exploded in prod",
      data: { code: "INTERNAL_SERVER_ERROR" },
    });

    expect(await screen.findByText("Could not save.")).toBeInTheDocument();
    expect(
      screen.queryByText("Prisma exploded in prod"),
    ).not.toBeInTheDocument();
  });

  it("routes the error toast to the modal toaster when configured", () => {
    const errorSpy = vi.spyOn(toast, "error");
    renderFormMutation({ errorToast: { toasterId: "modal" } });

    triggerError(new Error("network boom"));

    expect(errorSpy).toHaveBeenCalledWith("Could not save.", {
      toasterId: "modal",
    });
  });
});
