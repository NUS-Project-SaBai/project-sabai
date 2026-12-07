"use client";

import { createFormHookContexts } from "@tanstack/react-form";

/**
 * The form context pair every Sa'bai form shares. `useAppForm` (see
 * `app-form.tsx`) binds the app's field components to these contexts, which
 * replaces the old react-hook-form `FormProvider`/`useFormContext` seam:
 *
 * - Field components read their field via `useFieldContext`.
 * - Form components (like `SubmitButton`) read the form via `useFormContext`.
 */
export const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts();
