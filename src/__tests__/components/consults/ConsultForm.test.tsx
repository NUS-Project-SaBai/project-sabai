import { ConsultForm } from "@/components/consults/ConsultForm";
import { trpc } from "@/utils/trpc";
import { Toaster, toast } from "react-hot-toast";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(),
    consultsRouter: {
      create: { useMutation: vi.fn() },
      update: { useMutation: vi.fn() },
    },
    medicationStockRouter: {
      listGroupByActiveIngredient: { useQuery: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

// Radix Select observes layout and captures pointers; jsdom lacks the APIs.
beforeAll(() => {
  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    value: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

/** Picks an option from a Radix Select by its field label. */
async function selectFromDropdown(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  optionName: string,
) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: optionName }));
}

const VISIT_ID = 10;
const CONSULT_ID = 99;

const INGREDIENTS = [
  {
    id: 3,
    activeIngredientName: "Paracetamol",
    unitOfMeasurement: "tablets",
    quantity: "50",
  },
];

let createConsult: ReturnType<typeof vi.fn>;
let invalidate: ReturnType<typeof vi.fn>;
let invalidateStock: ReturnType<typeof vi.fn>;

function renderForm() {
  return render(
    <>
      <Toaster />
      <ConsultForm visitId={VISIT_ID} drugAllergy="NKDA" />
    </>,
  );
}

/** Fills required fields and the single diagnosis with valid values. */
async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Past Medical History/), "No history");
  await user.type(screen.getByLabelText(/Consultation/), "Patient is well");
  await selectFromDropdown(user, /Category/, "Cardiovascular");
  await user.type(screen.getByLabelText(/Details/), "Hypertension");
}

/** Selects a referral category from the dropdown. */
async function selectReferralCategory(
  user: ReturnType<typeof userEvent.setup>,
  category: string,
) {
  await selectFromDropdown(user, /Referred for/, category);
}

/** Opens the order modal and saves one order for the seeded ingredient. */
async function addOrder(
  user: ReturnType<typeof userEvent.setup>,
  quantity: number,
  dosageInstructions = "Twice daily",
) {
  await user.click(screen.getByRole("button", { name: "Add Order" }));
  // Modal opens the <dialog> inside a requestAnimationFrame, so wait for it —
  // until it is open, its contents are hidden from role queries.
  const medicineSelect = await screen.findByRole("combobox", {
    name: /Medicine/,
  });
  await user.click(medicineSelect);
  await user.click(
    await screen.findByRole("option", { name: /^Paracetamol,/ }),
  );
  await user.type(screen.getByLabelText(/Quantity to Order/), `${quantity}`);
  await user.type(
    screen.getByLabelText(/Dosage Instructions/),
    dosageInstructions,
  );
  await user.click(screen.getByRole("button", { name: "Save Order" }));
}

describe("ConsultForm", () => {
  beforeEach(() => {
    toast.remove();

    invalidate = vi.fn();
    invalidateStock = vi.fn();
    createConsult = vi.fn();
    createConsult.mockImplementation((_input, { onSuccess }) =>
      onSuccess({ id: CONSULT_ID, failedOrders: [] }),
    );

    mockTrpc.useUtils.mockReturnValue({
      consultsRouter: { getByVisitId: { invalidate } },
      medicationStockRouter: { invalidate: invalidateStock },
      referralRouter: { list: { invalidate: vi.fn() } },
    });
    mockTrpc.consultsRouter.create.useMutation.mockReturnValue({
      mutate: createConsult,
    });
    mockTrpc.medicationStockRouter.listGroupByActiveIngredient.useQuery.mockReturnValue(
      { data: INGREDIENTS, isLoading: false, isError: false },
    );
    mockTrpc.consultsRouter.update.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  test("renders all fields and the save button", () => {
    renderForm();

    expect(screen.getByLabelText(/Past Medical History/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Consultation/)).toHaveProperty("rows", 8);
    expect(screen.getByText("Diagnosis 1")).toBeInTheDocument();
    expect(screen.getByLabelText(/Plan/)).toBeInTheDocument();
    expect(screen.getByText(/Referred for/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Remarks/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save Consult" }),
    ).toBeInTheDocument();
  });

  test("blocks submit and shows an error toast when required fields are empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => {
      const status = screen.getByRole("status");
      expect(status.textContent).toBe(
        "Please fill in all required fields before saving.",
      );
    });
    expect(createConsult).not.toHaveBeenCalled();
  });

  test("submits the mapped payload when the form fields are valid", async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
    expect(createConsult).toHaveBeenCalledWith(
      expect.objectContaining({
        visitId: VISIT_ID,
        pastMedicalHistory: "No history",
        consultation: "Patient is well",
        // blank fields are sent as-is; the server stores them as NULL
        treatmentPlan: "",
        remarks: "",
        diagnoses: [{ details: "Hypertension", category: "Cardiovascular" }],
        referral: undefined,
        orders: [],
      }),
      expect.any(Object),
    );
    expect(invalidateStock).not.toHaveBeenCalled();
  });

  test("does not allow submit when diagnosis fields are empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByLabelText(/Past Medical History/),
      "No history",
    );
    await user.type(screen.getByLabelText(/Consultation/), "Patient is well");

    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => {
      const status = screen.getByRole("status");
      expect(status.textContent).toBe(
        "Please fill in all required fields before saving.",
      );
    });
    expect(createConsult).not.toHaveBeenCalled();
  });

  test("adds and removes diagnosis fields", async () => {
    const user = userEvent.setup();
    renderForm();

    // only one diagnosis: Remove button is hidden
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add Diagnosis" }));
    expect(screen.getByText("Diagnosis 2")).toBeInTheDocument();

    // with two, both Remove buttons are visible; removing one hides the button again
    const removeButtons = screen.getAllByRole("button", { name: "Remove" });
    expect(removeButtons).toHaveLength(2);
    await user.click(removeButtons[0]);

    expect(screen.queryByText("Diagnosis 2")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
  });

  test("shows the save button in a loading state while saving", async () => {
    const user = userEvent.setup();
    let completeConsult: (consult: {
      id: number;
      failedOrders: { index: number; message: string }[];
    }) => void = () => {};
    createConsult.mockImplementation(
      (_input, { onSuccess }) => (completeConsult = onSuccess),
    );

    renderForm();
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Save Consult" }),
      ).toBeDisabled(),
    );

    act(() => completeConsult({ id: CONSULT_ID, failedOrders: [] }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Save Consult" }),
      ).toBeEnabled(),
    );
  });

  test("submits staged orders with the consult", async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await addOrder(user, 30);

    // the staged order is listed on the consult form
    expect(screen.getByText("Paracetamol")).toBeInTheDocument();
    expect(screen.getByText("Quantity: 30")).toBeInTheDocument();
    expect(screen.getByText("Twice daily")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
    expect(createConsult).toHaveBeenCalledWith(
      expect.objectContaining({
        orders: [
          {
            activeIngredientId: 3,
            quantity: 30,
            dosageInstructions: "Twice daily",
          },
        ],
      }),
      expect.any(Object),
    );
    expect(invalidateStock).toHaveBeenCalled();
  });

  test("removes a staged order before saving", async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await addOrder(user, 30);

    // the single diagnosis has no Remove button, so this is the order's
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByText("Paracetamol")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
    expect(createConsult).toHaveBeenCalledWith(
      expect.objectContaining({ orders: [] }),
      expect.any(Object),
    );
  });

  test("rejects an order larger than the available stock", async () => {
    const user = userEvent.setup();
    renderForm();

    await addOrder(user, 500);

    await waitFor(() =>
      expect(
        screen.getByText("Only 50 tablets available."),
      ).toBeInTheDocument(),
    );
    // the modal stays open and nothing is staged
    expect(
      screen.getByRole("button", { name: "Save Order" }),
    ).toBeInTheDocument();
  });

  test("rejects whitespace-only dosage instructions", async () => {
    const user = userEvent.setup();
    renderForm();

    await addOrder(user, 10, "   ");

    await waitFor(() =>
      expect(
        screen.getByText("Missing Dosage Instructions!"),
      ).toBeInTheDocument(),
    );
    // the modal stays open and nothing is staged
    expect(
      screen.getByRole("button", { name: "Save Order" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Quantity: /)).not.toBeInTheDocument();
  });

  test("counts staged orders against the available stock", async () => {
    const user = userEvent.setup();
    renderForm();

    await addOrder(user, 30);
    await addOrder(user, 30);

    await waitFor(() =>
      expect(
        screen.getByText("Only 20 tablets available."),
      ).toBeInTheDocument(),
    );
    // the dropdown shows what is left after the staged order
    await user.click(screen.getByRole("combobox", { name: /Medicine/ }));
    expect(
      await screen.findByRole("option", {
        name: "Paracetamol, (tablets) (Qty: 20)",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Quantity: /)).toHaveLength(1);
  });

  test("keeps the consult and warns when an order cannot be filled", async () => {
    const user = userEvent.setup();
    createConsult.mockImplementation((_input, { onSuccess }) =>
      onSuccess({
        id: CONSULT_ID,
        failedOrders: [
          { index: 0, message: "Insufficient stock: 10 of 30 available." },
        ],
      }),
    );
    renderForm();

    await fillValidForm(user);
    await addOrder(user, 30);
    await user.click(screen.getByRole("button", { name: "Save Consult" }));

    await waitFor(() => {
      const status = screen.getByRole("status");
      expect(status.textContent).toContain(
        "Consult saved, but 1 order(s) could not be filled",
      );
      expect(status.textContent).toContain("Paracetamol");
    });
    expect(createConsult).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ visitId: VISIT_ID });
  });

  describe("referral section", () => {
    test("renders the referral dropdown and hides Referral Notes by default", () => {
      // Given - form is rendered with default values
      renderForm();
      // Then - dropdown shows "Not Referred" and notes textarea is hidden
      expect(
        screen.getByRole("combobox", { name: /Referred for/ }),
      ).toHaveTextContent("Not Referred");
      expect(screen.queryByLabelText(/Referral Notes/)).not.toBeInTheDocument();
    });

    test("shows Referral Notes when a referral category is selected", async () => {
      // Given - form is rendered
      const user = userEvent.setup();
      renderForm();
      // When - user picks a referral category
      await selectReferralCategory(user, "Diagnostic");
      // Then - referral notes textarea appears
      expect(screen.getByLabelText(/Referral Notes/)).toBeInTheDocument();
    });

    test("hides Referral Notes when Not Referred is re-selected", async () => {
      // Given - notes are visible after selecting a category
      const user = userEvent.setup();
      renderForm();
      await selectReferralCategory(user, "Diagnostic");
      expect(screen.getByLabelText(/Referral Notes/)).toBeInTheDocument();
      // When - user selects "Not Referred" again
      await selectReferralCategory(user, "Not Referred");
      // Then - referral notes field is hidden
      expect(screen.queryByLabelText(/Referral Notes/)).not.toBeInTheDocument();
    });

    test("omits a referral when Not Referred is selected", async () => {
      // Given - form is filled with no referral selected (default)
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      // When - form is submitted
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      // Then - consult creation receives no referral
      await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
      expect(createConsult).toHaveBeenCalledWith(
        expect.objectContaining({ referral: undefined }),
        expect.any(Object),
      );
    });

    test("submits referral details with the consult", async () => {
      // Given - form is filled with a referral category and notes
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await selectReferralCategory(user, "Diagnostic");
      await user.type(
        screen.getByLabelText("Referral Summary"),
        "  Chest X-ray  ",
      );
      await user.type(
        screen.getByLabelText(/Referral Notes/),
        "Check blood work",
      );
      // When - form is submitted
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
      expect(createConsult).toHaveBeenCalledWith(
        expect.objectContaining({
          referral: {
            referredFor: "Diagnostic",
            referralSummary: "Chest X-ray",
            referralNotes: "Check blood work",
          },
        }),
        expect.any(Object),
      );
    });

    test("omits referralNotes from the payload when notes are left empty", async () => {
      // Given - form is filled with a referral category but no notes
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await selectReferralCategory(user, "Acute");
      // When - form is submitted without filling in referral notes
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
      expect(createConsult).toHaveBeenCalledWith(
        expect.objectContaining({
          referral: { referredFor: "Acute", referralNotes: undefined },
        }),
        expect.any(Object),
      );
    });

    test("trims whitespace-only referral notes to undefined", async () => {
      // Given - referral notes filled with only spaces
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await selectReferralCategory(user, "Diagnostic");
      await user.type(screen.getByLabelText(/Referral Notes/), "   ");
      // When
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
      expect(createConsult).toHaveBeenCalledWith(
        expect.objectContaining({
          referral: { referredFor: "Diagnostic", referralNotes: undefined },
        }),
        expect.any(Object),
      );
    });

    test("shows a referral success toast after the referral is submitted", async () => {
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await selectReferralCategory(user, "Diagnostic");
      // When - form is submitted
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      // Then - a referral success toast is shown
      await waitFor(() => {
        const toasts = screen.getAllByRole("status");
        expect(
          toasts.some((el) => el.textContent === "Referral submitted!"),
        ).toBe(true);
      });
    });

    test("shows an error toast when the combined submission fails", async () => {
      createConsult.mockImplementation((_input, { onError }) =>
        onError(new Error("Request failed")),
      );
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      await waitFor(() => {
        const toasts = screen.getAllByRole("status");
        expect(
          toasts.some((el) => el.textContent === "Failed to save consult."),
        ).toBe(true);
      });
    });

    test("resets referral fields to defaults after successful submission", async () => {
      // Given - form is filled with a referral category
      const user = userEvent.setup();
      renderForm();
      await fillValidForm(user);
      await selectReferralCategory(user, "Diagnostic");
      expect(screen.getByLabelText(/Referral Notes/)).toBeInTheDocument();
      // When - form is submitted successfully
      await user.click(screen.getByRole("button", { name: "Save Consult" }));
      // Then - referral notes are hidden and dropdown resets to "Not Referred"
      await waitFor(() => expect(createConsult).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(
          screen.queryByLabelText(/Referral Notes/),
        ).not.toBeInTheDocument(),
      );
      expect(
        screen.getByRole("combobox", { name: /Referred for/ }),
      ).toHaveTextContent("Not Referred");
    });
  });
});
