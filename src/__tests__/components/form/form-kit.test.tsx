import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useAppForm } from "@/components/form/app-form";

/**
 * End-to-end wiring test for the TanStack Form kit: fields render bound to
 * form state, zod validation errors land under the right control, and the
 * SubmitButton submits the typed values. This file is also the reference
 * example for migrating forms off react-hook-form.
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
        <form.SubmitButton label="Save" colour="indigo" />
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
