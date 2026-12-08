import EditPatientForm from "@/components/patient/EditPatientForm";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mutate = vi.fn();
vi.mock("@/components/interactive/inputs/WebcamInput", () => ({
  WebcamInput: () => null,
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      patientsRouter: {
        getById: { invalidate: vi.fn() },
        listWithLatestVisit: { invalidate: vi.fn() },
      },
      visitsRouter: { getByPatientId: { invalidate: vi.fn() } },
    }),
    patientsRouter: {
      update: { useMutation: () => ({ mutate, isPending: false }) },
    },
  },
}));

const adultPatient = {
  id: 1,
  name: "John",
  identificationNumber: "ID",
  contactNo: " +65 123-456 ",
  gender: "male",
  drugAllergy: "None",
  dateOfBirth: new Date("1985-03-15T00:00:00Z"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImageUrl: null,
  registrationRemarks: "Arrived with guardian",
  scoliosis: null,
  pallor: null,
  voiceChange: null,
  voiceChangeAge: null,
  pubarche: null,
  pubarcheAge: null,
  menarche: null,
  menarcheAge: null,
  thelarche: null,
  thelarcheAge: null,
} as Parameters<typeof EditPatientForm>[0]["patient"];

/** Returns a YYYY-MM-DD string for a patient who turns `years` old today. */
function dobYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

const pediatricPatient = {
  ...adultPatient,
  name: "Child",
  dateOfBirth: new Date(`${dobYearsAgo(10)}T00:00:00Z`),
  registrationRemarks: "School screening",
  scoliosis: "abnormal",
  pallor: true,
  voiceChange: true,
  voiceChangeAge: 9,
  pubarche: false,
} as Parameters<typeof EditPatientForm>[0]["patient"];

const dobInput = () => screen.getByLabelText(/Date of Birth/);
const PALLOR = /^Pallor/;
const VOICE_CHANGE = /^Voice Change/;

beforeEach(() => mutate.mockClear());

it("prefills and submits unchanged DOB as ISO while preserving the contact", async () => {
  const user = userEvent.setup();
  render(<EditPatientForm patient={adultPatient} />);
  expect(dobInput()).toHaveAttribute("type", "date");
  expect(dobInput()).toHaveValue("1985-03-15");
  expect(screen.getByLabelText(/Registration Remarks/)).toHaveValue(
    "Arrived with guardian",
  );
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({
      dateOfBirth: "1985-03-15",
      contactNo: " +65 123-456 ",
      registrationRemarks: "Arrived with guardian",
    }),
    expect.anything(),
  );
  expect(mutate.mock.calls[0][0]).not.toHaveProperty("scoliosis");
  expect(mutate.mock.calls[0][0]).not.toHaveProperty("pallor");
});

it("allows saving without an identification number", async () => {
  const user = userEvent.setup();
  render(
    <EditPatientForm
      patient={{ ...adultPatient, identificationNumber: null }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({ identificationNumber: "" }),
    expect.anything(),
  );
});

it("requires DOB and contact before submitting a changed ISO DOB", async () => {
  const user = userEvent.setup();
  render(<EditPatientForm patient={adultPatient} />);
  const contact = screen.getByLabelText(/Contact Number/);
  await user.clear(dobInput());
  await user.clear(contact);
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(await screen.findByText("Missing Date of Birth!")).toBeInTheDocument();
  expect(
    await screen.findByText("Missing Contact Number!"),
  ).toBeInTheDocument();
  expect(mutate).not.toHaveBeenCalled();
  await user.type(dobInput(), "2024-02-29");
  await user.type(contact, "0123");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({ dateOfBirth: "2024-02-29", contactNo: "0123" }),
    expect.anything(),
  );
});

it("rejects a future date of birth", async () => {
  const user = userEvent.setup();
  render(<EditPatientForm patient={adultPatient} />);
  const nextYear = new Date().getFullYear() + 1;
  await user.clear(dobInput());
  await user.type(dobInput(), `${nextYear}-01-01`);
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(
    await screen.findByText("Date of Birth cannot be in the future"),
  ).toBeInTheDocument();
  expect(mutate).not.toHaveBeenCalled();
});

it.each([null, new Date(NaN)])(
  "keeps absent or invalid DOB and contact empty and blocks save",
  async (dob) => {
    const user = userEvent.setup();
    const missing = {
      ...adultPatient,
      dateOfBirth: dob,
      contactNo: null,
    } as unknown as typeof adultPatient;
    render(<EditPatientForm patient={missing} />);
    expect(dobInput()).toHaveValue("");
    expect(screen.getByLabelText(/Contact Number/)).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(
      await screen.findByText("Missing Date of Birth!"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Missing Contact Number!"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  },
);

it("preserves the UTC day of an offset DOB and omits an unchanged remote photo", async () => {
  const user = userEvent.setup();
  const offsetPatient = {
    ...adultPatient,
    dateOfBirth: "1985-03-15T23:30:00-02:00",
    patientImageUrl: "https://example.com/photo.jpg",
  } as unknown as typeof adultPatient;
  render(<EditPatientForm patient={offsetPatient} />);
  expect(dobInput()).toHaveValue("1985-03-16");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(mutate.mock.calls[0][0]).toMatchObject({ dateOfBirth: "1985-03-16" });
  expect(mutate.mock.calls[0][0]).not.toHaveProperty("patientImage");
});

it("shows the same registration remarks and child vitals fields as registration", async () => {
  render(<EditPatientForm patient={pediatricPatient} />);

  expect(screen.getByLabelText(/Registration Remarks/)).toHaveValue(
    "School screening",
  );
  expect(screen.getByLabelText(/^Scoliosis/)).toHaveValue("abnormal");
  expect(screen.getByRole("radiogroup", { name: PALLOR })).toBeInTheDocument();
  expect(
    within(screen.getByRole("radiogroup", { name: PALLOR })).getByRole(
      "radio",
      { name: "Yes" },
    ),
  ).toBeChecked();
  expect(
    screen.getByRole("radiogroup", { name: VOICE_CHANGE }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/Voice Change Age/)).toHaveValue(9);
  expect(
    screen.getByRole("radiogroup", { name: /^Pubarche/ }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("radiogroup", { name: /^Menarche/ })).toBeNull();
});

it("submits prefilled pediatric screening on save", async () => {
  const user = userEvent.setup();
  render(<EditPatientForm patient={pediatricPatient} />);
  await user.click(screen.getByRole("button", { name: "Save Changes" }));

  await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
  expect(mutate.mock.calls[0][0]).toMatchObject({
    registrationRemarks: "School screening",
    scoliosis: "abnormal",
    pallor: true,
    voiceChange: true,
    voiceChangeAge: 9,
    pubarche: false,
  });
  expect(mutate.mock.calls[0][0]).not.toHaveProperty("menarche");
});

it("hides child vitals for adults and still saves registration remarks", async () => {
  const user = userEvent.setup();
  render(<EditPatientForm patient={adultPatient} />);
  expect(screen.queryByLabelText(/^Scoliosis/)).not.toBeInTheDocument();
  expect(screen.queryByRole("radiogroup", { name: PALLOR })).toBeNull();

  await user.clear(screen.getByLabelText(/Registration Remarks/));
  await user.type(
    screen.getByLabelText(/Registration Remarks/),
    "Updated note",
  );
  await user.click(screen.getByRole("button", { name: "Save Changes" }));

  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({ registrationRemarks: "Updated note" }),
    expect.anything(),
  );
});
