import { VisitSummaryPanel } from "@/components/consults/VisitSummaryPanel";
import { EyesightForm } from "@/components/vision/EyesightForm";
import { trpc } from "@/utils/trpc";
import { Toaster, toast } from "react-hot-toast";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { ReactNode } from "react";

vi.mock("@/components/consults/ClinicalFlagsPanel", () => ({
  ClinicalFlagsPanel: () => null,
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(),
    vitalsRouter: {
      getByVisitId: { useQuery: () => ({ data: null, isLoading: false }) },
    },
    eyesightRouter: {
      getByVisitId: { useQuery: vi.fn() },
      create: { useMutation: vi.fn() },
      updateByVisitId: { useMutation: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

const VISIT_ID = 1;

function Wrapper({ children }: { children: ReactNode }) {
  const methods = useForm();
  return <FormProvider {...methods}>{children}</FormProvider>;
}

function renderForm() {
  return render(
    <Wrapper>
      <Toaster />
      <EyesightForm visitId={VISIT_ID} />
    </Wrapper>,
  );
}

let createMutate: ReturnType<typeof vi.fn>;
let updateMutate: ReturnType<typeof vi.fn>;
let invalidate: ReturnType<typeof vi.fn>;

describe("EyesightForm", () => {
  beforeEach(() => {
    toast.remove();

    invalidate = vi.fn();
    createMutate = vi.fn(
      (
        _input: unknown,
        opts?: { onSuccess?: () => void; onError?: () => void },
      ) => opts?.onSuccess?.(),
    );
    updateMutate = vi.fn(
      (
        _input: unknown,
        opts?: { onSuccess?: () => void; onError?: () => void },
      ) => opts?.onSuccess?.(),
    );

    mockTrpc.useUtils.mockReturnValue({
      eyesightRouter: {
        getByVisitId: { invalidate, setData: vi.fn() },
      },
    });
    mockTrpc.eyesightRouter.create.useMutation.mockReturnValue({
      mutate: createMutate,
      isPending: false,
    });
    mockTrpc.eyesightRouter.updateByVisitId.useMutation.mockReturnValue({
      mutate: updateMutate,
      isPending: false,
    });
  });

  test("shows a loading spinner while the query is pending", () => {
    // Given: the eyesight query is still loading
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    // When: the form renders
    renderForm();

    // Then: a loading message is shown and the save button is not rendered
    expect(screen.getByText(/loading vision data/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /save records/i }),
    ).not.toBeInTheDocument();
  });

  test("renders all sections and save button when loaded", () => {
    // Given: the eyesight query has completed with no existing record
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });

    // When: the form renders
    renderForm();

    // Then: all eye fields and the save button are present
    expect(screen.getByLabelText(/left eye degree/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/right eye degree/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/left eye pinhole/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/right eye pinhole/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /save records/i }),
    ).toBeInTheDocument();
  });

  test("shows an error toast when nothing has changed", async () => {
    // Given: the form is loaded with no existing record and no fields have been edited
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user clicks save without touching any field
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: an error toast is shown and no mutation is called
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "No form field changed!",
      );
    });
    expect(createMutate).not.toHaveBeenCalled();
    expect(updateMutate).not.toHaveBeenCalled();
  });

  test("calls create when no existing record and form is dirty", async () => {
    // Given: no existing eyesight record for this visit
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user enters a valid acuity value and saves
    await user.type(screen.getByLabelText(/left eye degree/i), "6/6");
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: create is called with the correct payload and update is not called
    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));

    expect(createMutate).toHaveBeenCalledWith(
      expect.objectContaining({ visitId: VISIT_ID, leftEyeDegree: "6/6" }),
    );
    expect(updateMutate).not.toHaveBeenCalled();
  });

  test("calls update when an existing record is present and form is dirty", async () => {
    // Given: an existing eyesight record already exists for this visit
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: { leftEyeDegree: "6/9", visitId: VISIT_ID },
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user changes a field and saves
    const leftDegreeInput = screen.getByLabelText(/left eye degree/i);
    await user.clear(leftDegreeInput);
    await user.type(leftDegreeInput, "6/6");
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: update is called with the new value and create is not called
    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1));
    expect(updateMutate).toHaveBeenCalledWith(
      expect.objectContaining({ visitId: VISIT_ID, leftEyeDegree: "6/6" }),
    );
    expect(createMutate).not.toHaveBeenCalled();
  });

  test("shows inline validation error for an invalid visual acuity value", async () => {
    // Given: the form is loaded with no existing record
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user enters an invalid acuity string and submits
    await user.type(screen.getByLabelText(/left eye degree/i), "abcd");
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: the Zod validation message appears inline and no mutation is called
    await waitFor(() => {
      expect(screen.getByText(/must be VA notation/i)).toBeInTheDocument();
    });
    expect(createMutate).not.toHaveBeenCalled();
  });

  test.each([
    { label: /left eye pinhole/i, field: "leftEyePinhole" },
    { label: /right eye pinhole/i, field: "rightEyePinhole" },
  ])("accepts NI in the $field field", async ({ label, field }) => {
    // Given: the form is loaded with no existing record
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user enters NI (no improvement) in a pinhole field and submits
    await user.type(screen.getByLabelText(label), "NI");
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: create is called with NI and no validation error is shown
    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    expect(createMutate).toHaveBeenCalledWith(
      expect.objectContaining({ [field]: "NI" }),
    );
    expect(screen.queryByText(/must be VA notation/i)).not.toBeInTheDocument();
  });

  test.each([
    { label: /left eye degree/i, field: "leftEyeDegree" },
    { label: /right eye degree/i, field: "rightEyeDegree" },
  ])("rejects NI in the $field field", async ({ label }) => {
    // Given: the form is loaded with no existing record
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();

    // When: the user enters NI in a degree field, where it is pinhole-only, and submits
    await user.type(screen.getByLabelText(label), "NI");
    await user.click(screen.getByRole("button", { name: /save records/i }));

    // Then: the degree validation message appears and no mutation is called
    await waitFor(() => {
      expect(screen.getByText(/must be VA notation/i)).toBeInTheDocument();
    });
    expect(createMutate).not.toHaveBeenCalled();
  });

  test("disables save button while a mutation is pending", () => {
    // Given: the form is loaded and a mutation is in flight
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    mockTrpc.eyesightRouter.create.useMutation.mockReturnValue({
      mutate: createMutate,
      isPending: true,
    });

    // When: the form renders
    renderForm();

    // Then: the save button is disabled
    expect(
      screen.getByRole("button", { name: /save records/i }),
    ).toBeDisabled();
  });

  describe("guided vision test", () => {
    async function openGuide(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole("button", { name: "Guided test" }));
      return screen.findByRole("dialog", { name: "Guided vision test" });
    }

    test("renders the clinic's ten chart lines with the specified E directions", async () => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await openGuide(user);
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );

      // The E path points right at 0 degrees; CSS rotates clockwise.
      const expectedRows: [number, number[]][] = [
        [120, [90]],
        [60, [180, 0, 90]],
        [36, [0, 180, 90, 270]],
        [24, [180, 90, 0, 270, 0]],
        [18, [90, 0, 180, 90, 180]],
        [15, [270, 0, 90, 270, 0]],
        [12, [180, 270, 90, 180, 270]],
        [9, [270, 180, 0, 270, 0, 90]],
        [7.5, [180, 270, 0, 90, 180, 90, 270]],
        [6, [90, 0, 270, 180, 0, 90, 180]],
      ];
      const chart = screen.getByRole("group", { name: /Tap the lowest line/ });
      expect(
        within(chart)
          .getAllByRole("button", { name: /^Line 6\// })
          .map((row) => row.getAttribute("aria-label")),
      ).toEqual(expectedRows.map(([denominator]) => `Line 6/${denominator}`));
      for (const [denominator, rotations] of expectedRows) {
        const lineButton = within(chart).getByRole("button", {
          name: `Line 6/${denominator}`,
        });
        const row = lineButton.parentElement;
        expect(row).not.toBeNull();
        const symbols = row!.querySelectorAll<SVGElement>(
          'svg[viewBox="0 0 5 5"]',
        );
        expect([...symbols].map((symbol) => symbol.style.transform)).toEqual(
          rotations.map((angle) => `rotate(${angle}deg)`),
        );
        expect(
          [...symbols].every(
            (symbol) => Number(symbol.getAttribute("width")) > 0,
          ),
        ).toBe(true);
      }
    });

    test("selects a line by tapping the row and records just-passing 6/9-3", async () => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await openGuide(user);
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );

      // Click the row (not an E) to pick the line without marking misses.
      fireEvent.click(
        screen.getByRole("button", { name: "Line 6/9" }).parentElement!,
      );
      expect(screen.getByRole("status")).toHaveTextContent(/6\/9/);
      expect(screen.getByRole("status")).toHaveTextContent(/whole line/);

      await user.click(
        screen.getByRole("button", { name: "Missed E 1 on line 6/9" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Missed E 2 on line 6/9" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Missed E 3 on line 6/9" }),
      );
      expect(screen.getByRole("status")).toHaveTextContent("6/9-3");
      await user.click(screen.getByRole("button", { name: "Record 6/9-3" }));
      await user.click(screen.getByRole("button", { name: "Skip this eye" }));
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );

      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue("6/9-3");
    });

    test("records just-passing 6/7.5-4 from four missed E's", async () => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await openGuide(user);
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );

      await user.click(screen.getByRole("button", { name: "Line 6/7.5" }));
      for (const n of [1, 2, 3, 4]) {
        await user.click(
          screen.getByRole("button", {
            name: `Missed E ${n} on line 6/7.5`,
          }),
        );
      }
      expect(screen.getByRole("status")).toHaveTextContent("6/7.5-4");
      await user.click(screen.getByRole("button", { name: "Record 6/7.5-4" }));
      await user.click(screen.getByRole("button", { name: "Skip this eye" }));
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );

      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue("6/7.5-4");
    });

    test("records the new 6/15 acuity line and 6/7.5 pinhole line without saving", async () => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await openGuide(user);
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );
      await user.click(screen.getByRole("button", { name: "Line 6/15" }));
      await user.click(
        screen.getByRole("button", { name: "Missed E 1 on line 6/15" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Missed E 2 on line 6/15" }),
      );
      expect(screen.getByRole("status")).toHaveTextContent("6/15-2");
      await user.click(
        screen.getByRole("button", {
          name: "Extra E 1 on next line 6/12",
        }),
      );
      expect(screen.getByRole("status")).toHaveTextContent("6/15+1");
      await user.click(
        screen.getByRole("button", { name: "Missed E 1 on line 6/15" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Missed E 2 on line 6/15" }),
      );
      await user.click(screen.getByRole("button", { name: "Record 6/15-2" }));
      await user.click(screen.getByRole("button", { name: "Line 6/7.5" }));
      await user.click(screen.getByRole("button", { name: "Record 6/7.5" }));
      await user.click(screen.getByRole("button", { name: "Skip this eye" }));
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );

      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue("6/15-2");
      expect(screen.getByLabelText(/right eye pinhole/i)).toHaveValue("6/7.5");
      expect(createMutate).not.toHaveBeenCalled();
      expect(updateMutate).not.toHaveBeenCalled();
    });

    test("walks both eyes and fills the acuity and pinhole fields", async () => {
      // Given: a visit with no eyesight record yet
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      const dialog = await openGuide(user);
      expect(dialog).toHaveTextContent("Step 1 of 4: Set up");

      // When: the right eye passes 6/18 and gets one on the failed next line,
      // then 6/9 through the pinhole
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );
      await user.click(screen.getByRole("button", { name: "Line 6/18" }));
      await user.click(
        screen.getByRole("button", {
          name: "Extra E 1 on next line 6/15",
        }),
      );
      await user.click(screen.getByRole("button", { name: "Record 6/18+1" }));
      expect(screen.getByText(/right eye: pinhole/i)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Line 6/9" }));
      await user.click(screen.getByRole("button", { name: /Record 6\/9/ }));

      // And: the left eye cannot read the chart but counts fingers at 1 metre
      await user.click(
        screen.getByRole("button", { name: "Cannot read the top line" }),
      );
      expect(screen.getByText(/hold up fingers 1 metre/i)).toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: "Yes, check hand movement" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Yes, check light perception" }),
      );
      await user.click(
        screen.getByRole("button", { name: "Yes, light perceived" }),
      );

      // Then: the review lists both eyes, and filling the form copies them in
      expect(screen.getByText("Check the readings")).toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );
      expect(
        screen.queryByRole("dialog", { name: "Guided vision test" }),
      ).not.toBeInTheDocument();
      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue("6/18+1");
      expect(screen.getByLabelText(/right eye pinhole/i)).toHaveValue("6/9");
      expect(screen.getByLabelText(/left eye degree/i)).toHaveValue("CF");
      expect(screen.getByLabelText(/left eye pinhole/i)).toHaveValue("");
    });

    test("leaves a skipped eye as it was and can go back a step", async () => {
      // Given: a saved record for the left eye
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: { visitId: VISIT_ID, leftEyeDegree: "6/6" },
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await openGuide(user);
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );

      // When: the right eye reads 6/6, Back is used, then 6/6 is recorded again
      await user.click(screen.getByRole("button", { name: "Line 6/6" }));
      await user.click(screen.getByRole("button", { name: /Record 6\/6/ }));
      await user.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText(/right eye: visual acuity/i)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Line 6/6" }));
      await user.click(screen.getByRole("button", { name: /Record 6\/6/ }));
      // And: the left eye is skipped
      await user.click(screen.getByRole("button", { name: "Skip this eye" }));

      // Then: the review keeps the saved left eye, and only the right eye is filled
      expect(
        screen.getByText("Skipped, form left as it is"),
      ).toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );
      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue("6/6");
      expect(screen.getByLabelText(/left eye degree/i)).toHaveValue("6/6");
    });
  });

  test("after-glasses guide records both corrected scores without changing original readings or prescription", async () => {
    const saved = {
      id: 7,
      visitId: VISIT_ID,
      rightEyeDegree: "6/60",
      leftEyeDegree: "6/36",
      rightEyePinhole: "6/18",
      leftEyePinhole: "6/24",
      rightPrescribedGlassesDegree: "+1.00",
      leftPrescribedGlassesDegree: "-0.50",
    };
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: saved,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    await user.click(
      screen.getByRole("button", { name: "Guided test after glasses" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Guided vision test after glasses" }),
    ).toHaveTextContent("wear the fitted glasses");
    expect(screen.getByText("3 metres", { exact: true })).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Start with the right eye/ }),
    );
    await user.click(screen.getByRole("button", { name: "Line 6/15" }));
    await user.click(
      screen.getByRole("button", { name: "Missed E 1 on line 6/15" }),
    );
    await user.click(screen.getByRole("button", { name: "Record 6/15-1" }));
    expect(
      screen.getByRole("heading", { name: /Left eye: visual acuity/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Line 6/6" }));
    await user.click(screen.getByRole("button", { name: "Record 6/6" }));
    await user.click(screen.getByRole("button", { name: "Fill in the form" }));
    expect(screen.getByLabelText("Right Eye After Glasses")).toHaveValue(
      "6/15-1",
    );
    expect(screen.getByLabelText("Left Eye After Glasses")).toHaveValue("6/6");
    expect(screen.getByLabelText("Right Eye Degree")).toHaveValue("6/60");
    expect(screen.getByLabelText("Left Eye Degree")).toHaveValue("6/36");
    expect(screen.getByLabelText("Right Eye Pinhole")).toHaveValue("6/18");
    expect(screen.getByLabelText("Left Eye Pinhole")).toHaveValue("6/24");
    expect(updateMutate).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(updateMutate.mock.calls[0][0]).toMatchObject({
      visitId: VISIT_ID,
      rightEyeDegree: "6/60",
      leftEyeDegree: "6/36",
      rightEyePinhole: "6/18",
      leftEyePinhole: "6/24",
      rightPrescribedGlassesDegree: "+1.00",
      leftPrescribedGlassesDegree: "-0.50",
      rightEyeDegreeAfterGlasses: "6/15-1",
      leftEyeDegreeAfterGlasses: "6/6",
    });
  });

  test("after-glasses skip preserves the other corrected score and cancellation makes no changes", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: {
        id: 7,
        visitId: VISIT_ID,
        rightEyeDegreeAfterGlasses: "6/9",
        leftEyeDegreeAfterGlasses: "6/12",
      },
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    await user.click(
      screen.getByRole("button", { name: "Guided test after glasses" }),
    );
    await user.click(
      screen.getByRole("button", { name: /Start with the right eye/ }),
    );
    await user.click(screen.getByRole("button", { name: "Line 6/6" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByLabelText("Right Eye After Glasses")).toHaveValue("6/9");
    await user.click(
      screen.getByRole("button", { name: "Guided test after glasses" }),
    );
    await user.click(
      screen.getByRole("button", { name: /Start with the right eye/ }),
    );
    await user.click(screen.getByRole("button", { name: "Line 6/6" }));
    await user.click(screen.getByRole("button", { name: "Record 6/6" }));
    await user.click(screen.getByRole("button", { name: "Skip this eye" }));
    expect(screen.getByText("Replaces", { exact: false })).toHaveTextContent(
      "6/9",
    );
    await user.click(screen.getByRole("button", { name: "Fill in the form" }));
    expect(screen.getByLabelText("Right Eye After Glasses")).toHaveValue("6/6");
    expect(screen.getByLabelText("Left Eye After Glasses")).toHaveValue("6/12");
    expect(updateMutate).not.toHaveBeenCalled();
  });

  test("creates a visit record from corrected readings and rejects invalid corrected acuity", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    const right = screen.getByLabelText("Right Eye After Glasses");
    await user.type(right, "not valid");
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(createMutate).not.toHaveBeenCalled();
    await user.clear(right);
    await user.type(right, "6/9");
    await user.type(screen.getByLabelText("Left Eye After Glasses"), "6/6");
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(createMutate.mock.calls[0][0]).toMatchObject({
      visitId: VISIT_ID,
      rightEyeDegreeAfterGlasses: "6/9",
      leftEyeDegreeAfterGlasses: "6/6",
    });
  });

  test.each(["HM", "LP", "NLP"])(
    "records %s independently for each eye after failing the biggest letter",
    async (outcome) => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await user.click(screen.getByRole("button", { name: "Guided test" }));
      await user.click(
        screen.getByRole("button", { name: /start with the right eye/i }),
      );
      for (const eye of ["Right", "Left"]) {
        await user.click(
          screen.getByRole("button", { name: "Cannot read the top line" }),
        );
        expect(
          screen.getByRole("heading", { name: `${eye} eye: Counting fingers` }),
        ).toBeInTheDocument();
        expect(
          screen.getByText(/hold up fingers 1 metre/i),
        ).toBeInTheDocument();
        await user.click(
          screen.getByRole("button", { name: "No, check hand movement" }),
        );
        expect(
          screen.getByRole("heading", { name: `${eye} eye: Hand movement` }),
        ).toBeInTheDocument();
        await user.click(
          screen.getByRole("button", {
            name:
              outcome === "HM"
                ? "Yes, check light perception"
                : "No, check light perception",
          }),
        );
        expect(
          screen.getByRole("heading", { name: `${eye} eye: Light perception` }),
        ).toBeInTheDocument();
        await user.click(
          screen.getByRole("button", {
            name:
              outcome === "NLP"
                ? "No, light not perceived"
                : "Yes, light perceived",
          }),
        );
      }
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );
      expect(screen.getByLabelText(/right eye degree/i)).toHaveValue(outcome);
      expect(screen.getByLabelText(/left eye degree/i)).toHaveValue(outcome);
      expect(createMutate).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: /save records/i }));
      expect(createMutate.mock.calls[0][0]).toMatchObject({
        visitId: VISIT_ID,
        rightEyeDegree: outcome,
        leftEyeDegree: outcome,
      });
    },
  );

  test.each(["HM", "NLP"])(
    "clears an old %s pinhole on reassessment, including save and reload into consults",
    async (oldCode) => {
      let saved = {
        id: 10,
        visitId: VISIT_ID,
        rightEyeDegree: oldCode,
        rightEyePinhole: oldCode,
        leftEyeDegree: "6/6",
      };
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockImplementation(() => ({
        data: saved,
        isLoading: false,
      }));
      updateMutate.mockImplementation((payload) => {
        saved = { ...saved, ...JSON.parse(JSON.stringify(payload)) };
      });
      const user = userEvent.setup();
      const { unmount } = renderForm();
      await user.click(screen.getByRole("button", { name: "Guided test" }));
      await user.click(
        screen.getByRole("button", { name: /Start with the right eye/ }),
      );
      await user.click(screen.getByRole("button", { name: "Line 6/6" }));
      await user.click(screen.getByRole("button", { name: "Record 6/6" }));
      await user.click(screen.getByRole("button", { name: "Skip this eye" }));
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );
      await user.click(screen.getByRole("button", { name: /Save Records/ }));
      expect(updateMutate.mock.calls[0][0]).toMatchObject({
        rightEyeDegree: "6/6",
        rightEyePinhole: "",
      });
      unmount();
      render(
        <VisitSummaryPanel
          visitId={VISIT_ID}
          visitDate="2026-12-08"
          patient={{ dateOfBirth: new Date("2010-01-01"), gender: "female" }}
        />,
      );
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
  );

  test("instructs the tester to use a 3 metre distance", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("button", { name: "Guided test" }));
    expect(screen.getByText("3 metres", { exact: true })).toBeInTheDocument();
    expect(
      screen.queryByText("6 metres", { exact: true }),
    ).not.toBeInTheDocument();
  });
  test("edits a recorded HM result through light perception and saves NLP", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: {
        id: 7,
        visitId: VISIT_ID,
        rightEyeDegree: "HM",
        leftEyeDegree: "6/6",
      },
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    const eye = within(
      screen.getByRole("group", { name: "Right Eye Degree: low vision" }),
    );
    const hand = within(eye.getByRole("group", { name: "Hand movement" }));
    const light = within(eye.getByRole("group", { name: "Light perception" }));
    expect(hand.getByRole("button", { name: "Yes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(light.getByRole("button", { name: "Yes" })).toBeEnabled();
    await user.click(hand.getByRole("button", { name: "No" }));
    await user.click(light.getByRole("button", { name: "No" }));
    expect(screen.getByLabelText("Right Eye Degree")).toHaveValue("NLP");
    expect(screen.getByLabelText("Left Eye Degree")).toHaveValue("6/6");
    expect(updateMutate).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(updateMutate.mock.calls[0][0]).toMatchObject({
      rightEyeDegree: "NLP",
      leftEyeDegree: "6/6",
    });
  });
  test("edits all three checks independently and retains the answers after reload", async () => {
    let saved = {
      id: 7,
      visitId: VISIT_ID,
      rightEyeDegree: "CF",
      leftEyeDegree: "6/6",
      lowVisionResults: {
        rightEyeDegree: { fingers: true, hand: true, light: true },
        leftEyeDegreeAfterGlasses: { fingers: false, hand: false, light: true },
      },
    };
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockImplementation(() => ({
      data: saved,
      isLoading: false,
    }));
    updateMutate.mockImplementation((payload) => {
      saved = { ...saved, ...payload };
    });
    const user = userEvent.setup();
    const view = renderForm();
    const eye = within(
      screen.getByRole("group", { name: "Right Eye Degree: low vision" }),
    );
    await user.click(
      within(eye.getByRole("group", { name: "Light perception" })).getByRole(
        "button",
        { name: "No" },
      ),
    );
    await user.click(
      within(eye.getByRole("group", { name: "Hand movement" })).getByRole(
        "button",
        { name: "No" },
      ),
    );
    expect(screen.getByLabelText("Right Eye Degree")).toHaveValue("CF");
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(updateMutate.mock.calls[0][0].lowVisionResults).toEqual({
      rightEyeDegree: { fingers: true, hand: false, light: false },
      leftEyeDegreeAfterGlasses: { fingers: false, hand: false, light: true },
    });
    view.unmount();
    renderForm();
    const reloaded = within(
      screen.getByRole("group", { name: "Right Eye Degree: low vision" }),
    );
    expect(
      within(
        reloaded.getByRole("group", { name: "Counting fingers" }),
      ).getByRole("button", { name: "Yes" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(
        reloaded.getByRole("group", { name: "Light perception" }),
      ).getByRole("button", { name: "No" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
  test.each([
    ["6/60", false],
    ["6/120", false],
    ["6/60", true],
    ["6/120", true],
  ])(
    "collects all checks at %s with after-glasses=%s and saves the Snellen reading",
    async (reading, afterGlasses) => {
      mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
      const user = userEvent.setup();
      renderForm();
      await user.click(
        screen.getByRole("button", {
          name: afterGlasses ? "Guided test after glasses" : "Guided test",
        }),
      );
      await user.click(
        screen.getByRole("button", { name: "Start with the right eye" }),
      );
      for (const eye of ["Right", "Left"]) {
        await user.click(
          screen.getByRole("button", { name: `Line ${reading}` }),
        );
        await user.click(
          screen.getByRole("button", {
            name: `Record ${reading}`,
          }),
        );
        expect(
          screen.getByRole("heading", { name: `${eye} eye: Counting fingers` }),
        ).toBeInTheDocument();
        await user.click(
          screen.getByRole("button", { name: "Yes, check hand movement" }),
        );
        expect(
          screen.getByRole("heading", { name: `${eye} eye: Hand movement` }),
        ).toBeInTheDocument();
        await user.click(
          screen.getByRole("button", { name: "No, check light perception" }),
        );
        await user.click(
          screen.getByRole("button", { name: "Yes, light perceived" }),
        );
        if (!afterGlasses)
          await user.click(
            screen.getByRole("button", { name: "Skip pinhole" }),
          );
      }
      await user.click(
        screen.getByRole("button", { name: "Fill in the form" }),
      );
      const field = afterGlasses
        ? "Right Eye After Glasses"
        : "Right Eye Degree";
      expect(screen.getByLabelText(field, { exact: true })).toHaveValue(
        reading,
      );
      const group = within(
        screen.getByRole("group", { name: `${field}: low vision` }),
      );
      expect(
        within(
          group.getByRole("group", { name: "Counting fingers" }),
        ).getByRole("button", { name: "Yes" }),
      ).toBeEnabled();
      await user.click(screen.getByRole("button", { name: "Save Records" }));
      const name = afterGlasses
        ? "rightEyeDegreeAfterGlasses"
        : "rightEyeDegree";
      expect(createMutate.mock.calls[0][0]).toMatchObject({
        [name]: reading,
        lowVisionResults: {
          [name]: { fingers: true, hand: false, light: true },
        },
      });
    },
  );
  test("requires all three checks for a newly entered poor Snellen reading", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    await user.type(
      screen.getByLabelText("Right Eye Degree", { exact: true }),
      "6/60",
    );
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(createMutate).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Complete counting fingers, hand movement, and light perception",
    );
    const eye = within(
      screen.getByRole("group", { name: "Right Eye Degree: low vision" }),
    );
    for (const check of [
      "Counting fingers",
      "Hand movement",
      "Light perception",
    ]) {
      await user.click(
        within(eye.getByRole("group", { name: check })).getByRole("button", {
          name: "Yes",
        }),
      );
    }
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(createMutate).toHaveBeenCalledOnce();
  });

  test("allows comments on an unchanged legacy poor Snellen record", async () => {
    mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue({
      data: { id: 7, visitId: VISIT_ID, rightEyeDegree: "6/120" },
      isLoading: false,
    });
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText("Comments"), "Reviewed");
    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(updateMutate).toHaveBeenCalledOnce();
  });
});
