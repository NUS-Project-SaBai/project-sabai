import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useSelector } from "@tanstack/react-form";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
import {
  TypedRadioField,
  yesNoRadioOptions,
} from "@/components/form/typed-radio-field";

/**
 * End-to-end wiring test for the form kit: fields bind to form state, zod
 * errors land under the right control, and SubmitButton submits typed values.
 */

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

const schema = z.object({
  username: z.string().min(2, "Username must be at least 2 characters"),
  age: z.number().min(1, "Age must be positive"),
  choice: z.string(),
  radio: z.string(),
  subscribed: z.boolean(),
});

type FormValues = {
  username: string;
  age: number;
  choice: string;
  radio: string;
  subscribed: boolean;
};

function FormHarness({ onSubmit }: { onSubmit: (values: FormValues) => void }) {
  const form = useAppForm({
    defaultValues: {
      username: "",
      age: 0,
      choice: "",
      radio: "",
      subscribed: false,
    },
    validators: { onChange: schema },
    onSubmit: ({ value }) => onSubmit(value as FormValues),
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
    >
      <form.AppField name="username">
        {(field) => <field.TextField label="Username" />}
      </form.AppField>
      <form.AppField name="age">
        {(field) => <field.NumberField label="Age" />}
      </form.AppField>
      <form.AppField name="choice">
        {(field) => (
          <field.SelectField
            label="Choice"
            placeholder="Pick one"
            dropdownOptions={[
              { label: "First", value: "first" },
              { label: "Second", value: "second" },
            ]}
          />
        )}
      </form.AppField>
      <form.AppField name="radio">
        {(field) => (
          <field.RadioGroupField
            label="Pace"
            options={[
              { label: "Walk", value: "walk" },
              { label: "Run", value: "run" },
            ]}
          />
        )}
      </form.AppField>
      <form.AppField name="subscribed">
        {(field) => <field.CheckboxField label="Subscribe" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton label="Save" />
      </form.AppForm>
    </form>
  );
}

describe("TanStack form kit", () => {
  it("binds fields to form state, validates with zod and submits typed values", async () => {
    const onSubmit = vi.fn();
    render(<FormHarness onSubmit={onSubmit} />);

    const username = screen.getByLabelText(/Username/);
    const age = screen.getByLabelText(/Age/);

    // Invalid input surfaces the zod message under the right field.
    fireEvent.change(username, { target: { value: "a" } });
    expect(
      await screen.findByText("Username must be at least 2 characters"),
    ).toBeInTheDocument();
    expect(username).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(username, { target: { value: "Ada" } });
    await waitFor(() =>
      expect(
        screen.queryByText("Username must be at least 2 characters"),
      ).not.toBeInTheDocument(),
    );

    // Number fields store numbers and block exponent characters.
    fireEvent.keyDown(age, { key: "e" });
    fireEvent.change(age, { target: { value: "36" } });
    expect(age).toHaveValue(36);

    // Radix select reports the chosen option's label on its trigger.
    const user = userEvent.setup();
    const selectTrigger = screen.getByLabelText(/Choice/);
    await user.click(selectTrigger);
    await user.click(await screen.findByRole("option", { name: "First" }));
    await waitFor(() => expect(selectTrigger).toHaveTextContent("First"));

    fireEvent.click(screen.getByLabelText(/Walk/));

    fireEvent.click(screen.getByLabelText(/Subscribe/));
    expect(screen.getByLabelText(/Subscribe/)).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      username: "Ada",
      age: 36,
      choice: "first",
      radio: "walk",
      subscribed: true,
    });
  });
});

function StationHarness({ onSubmit }: { onSubmit: (values: unknown) => void }) {
  const form = useAppForm({
    defaultValues: {
      height: "" as string | number,
      note: "",
      answer: null as boolean | null,
    },
    onSubmit: ({ value }) => onSubmit(value),
  });
  const isDirty = useSelector(form.store, (state) => state.isDirty);

  return (
    <KeyboardForm onSubmit={form.handleSubmit} aria-label="Station">
      <form.AppField name="height">
        {(field) => <field.DecimalField label="Height" unit="cm" />}
      </form.AppField>
      <form.AppField name="note">
        {(field) => <field.TextField label="Note" hint="Optional" />}
      </form.AppField>
      <form.AppField name="answer">
        {(field) => (
          <TypedRadioField
            field={field}
            label="Answer"
            options={yesNoRadioOptions}
            clearable
          />
        )}
      </form.AppField>
      <SaveBar dirty={isDirty}>
        <SaveButton label="Save" />
      </SaveBar>
    </KeyboardForm>
  );
}

describe("station form pieces", () => {
  it("reads the unit as part of the label and keeps a cleared decimal as text", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<StationHarness onSubmit={onSubmit} />);

    const height = screen.getByLabelText("Height (cm)");
    expect(height).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByText("cm")).toHaveAttribute("aria-hidden");
    expect(screen.getByLabelText("Note")).toHaveAccessibleDescription(
      "Optional",
    );

    await user.type(height, "12.5");
    await user.clear(height);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ height: "" });
  });

  it("moves to the next field on Enter instead of submitting", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<StationHarness onSubmit={onSubmit} />);

    await user.click(screen.getByLabelText("Height (cm)"));
    await user.keyboard("170{Enter}");
    expect(screen.getByLabelText("Note")).toHaveFocus();
    await user.keyboard("{Enter}");
    // A radio group is one stop: its first option while unanswered.
    expect(screen.getByRole("radio", { name: "Yes" })).toHaveFocus();
    await user.click(screen.getByLabelText("Note"));
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(screen.getByLabelText("Height (cm)")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("saves on Ctrl+S or Cmd+S and flags unsaved changes", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<StationHarness onSubmit={onSubmit} />);

    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Note"), "hello");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.keyboard("{Control>}s{/Control}");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

    // Focus outside any form still saves the page's form.
    (document.activeElement as HTMLElement).blur();
    await user.keyboard("{Meta>}s{/Meta}");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
  });

  it("clears a clearable answer when its chosen option is picked again", async () => {
    const user = userEvent.setup();
    render(<StationHarness onSubmit={vi.fn()} />);

    const yes = screen.getByRole("radio", { name: "Yes" });
    await user.click(yes);
    expect(yes).toBeChecked();
    expect(yes.closest("label")).toHaveClass("bg-primary");
    await user.click(yes);
    expect(yes).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "No" })).not.toBeChecked();
  });

  it("keeps a clearable answer when Space is pressed on it", async () => {
    const user = userEvent.setup();
    render(<StationHarness onSubmit={vi.fn()} />);

    const yes = screen.getByRole("radio", { name: "Yes" });
    await user.click(yes);
    expect(yes).toHaveFocus();
    await user.keyboard(" ");
    expect(yes).toBeChecked();
  });

  it("ignores Ctrl+S while the form is busy saving", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<BusyHarness busy onSubmit={onSubmit} />);

    await user.click(screen.getByLabelText("Note"));
    await user.keyboard("{Control>}s{/Control}");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(<BusyHarness busy={false} onSubmit={onSubmit} />);
    await user.keyboard("{Control>}s{/Control}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("leaves Ctrl+S to any open dialog the form is not in", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        {/* The form's own dialog first, then another one on top. */}
        <div role="dialog" aria-label="Form dialog">
          <BusyHarness busy={false} onSubmit={onSubmit} />
        </div>
        <div role="dialog" aria-label="Other dialog">
          <button type="button">Inside</button>
        </div>
      </>,
    );

    screen.getByRole("button", { name: "Inside" }).focus();
    await user.keyboard("{Control>}s{/Control}");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

function BusyHarness({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: () => void;
}) {
  return (
    <KeyboardForm onSubmit={onSubmit} busy={busy} aria-label="Busy">
      <input aria-label="Note" />
      <button type="submit">Submit</button>
    </KeyboardForm>
  );
}
