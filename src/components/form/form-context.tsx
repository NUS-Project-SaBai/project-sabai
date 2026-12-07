"use client";

import { createFormHookContexts } from "@tanstack/react-form";

/**
 * Contexts `useAppForm` binds its components to: field components read their
 * field via `useFieldContext`, form components via `useFormContext`.
 */
export const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts();
