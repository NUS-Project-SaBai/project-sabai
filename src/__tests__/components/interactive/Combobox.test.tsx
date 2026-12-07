import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Combobox,
  type ComboboxOption,
} from "@/components/interactive/Combobox";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

const MEDICINES: ComboboxOption[] = [
  "Amoxicillin",
  "Atorvastatin",
  "Ibuprofen",
  "Metformin",
  "Omeprazole",
  "Paracetamol",
  "Salbutamol",
  "Cetirizine",
].map((name) => ({
  value: name.toLowerCase(),
  label: name,
  keywords: name === "Paracetamol" ? ["Panadol", "Tylenol"] : undefined,
}));

function Harness({
  options = MEDICINES,
  onChange = vi.fn(),
  initial = "",
  busy = false,
}: {
  options?: ComboboxOption[];
  onChange?: (value: string) => void;
  initial?: string;
  busy?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="medicine">Medicine</label>
      <Combobox
        id="medicine"
        options={options}
        value={value}
        busy={busy}
        searchPlaceholder="Search medicines…"
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    </>
  );
}

const trigger = () => screen.getByRole("combobox", { name: "Medicine" });

describe("Combobox", () => {
  it("shows the placeholder, then the chosen label", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(trigger()).toHaveTextContent("Select an option");

    await user.click(trigger());
    await user.click(await screen.findByRole("option", { name: "Ibuprofen" }));

    expect(trigger()).toHaveTextContent("Ibuprofen");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("filters a long list as you type, by label and keywords", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(trigger());
    const search = await screen.findByPlaceholderText("Search medicines…");

    await user.type(search, "metf");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Metformin",
    ]);

    await user.clear(search);
    await user.type(search, "panadol");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Paracetamol",
    ]);

    await user.clear(search);
    await user.type(search, "zzz");
    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });

  it("does not match on the underlying ids", async () => {
    const user = userEvent.setup();
    render(
      <Harness
        options={MEDICINES.map((option, index) => ({
          ...option,
          value: `id-${index}`,
        }))}
      />,
    );
    await user.click(trigger());
    await user.type(
      await screen.findByPlaceholderText("Search medicines…"),
      "id-",
    );
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("picks with the keyboard", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await user.click(trigger());
    await user.type(
      await screen.findByPlaceholderText("Search medicines…"),
      "omep",
    );
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("omeprazole");
    expect(trigger()).toHaveTextContent("Omeprazole");
  });

  it("keeps short lists as a plain list without a search box", async () => {
    const user = userEvent.setup();
    render(
      <Harness
        options={[
          { value: "male", label: "Male" },
          { value: "female", label: "Female" },
        ]}
      />,
    );
    await user.click(trigger());
    expect(await screen.findAllByRole("option")).toHaveLength(2);
    expect(
      screen.queryByPlaceholderText("Search medicines…"),
    ).not.toBeInTheDocument();
  });

  it("marks the chosen option", async () => {
    const user = userEvent.setup();
    render(<Harness initial="ibuprofen" />);
    await user.click(trigger());
    expect(
      await screen.findByRole("option", { name: "Ibuprofen" }),
    ).toHaveAttribute("data-checked", "true");
  });

  it("can't be opened while busy", () => {
    render(<Harness busy />);
    expect(trigger()).toBeDisabled();
    expect(trigger()).toHaveAttribute("aria-busy", "true");
  });
});
