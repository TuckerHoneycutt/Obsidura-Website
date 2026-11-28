"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { AuthFormState } from "@/lib/auth/actions";

type AuthAction = (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;

/**
 * useActionState for the auth forms, with one change: submitting from
 * onSubmit instead of letting React run the form action, so React doesn't
 * reset the form afterwards. A wrong password shouldn't also wipe the name,
 * company and email someone just typed. `action` stays on the <form> for
 * the no-JavaScript fallback.
 *
 * `prepare` runs first and can add to the form data or cancel the submit
 * (return false), e.g. to attach a Turnstile token.
 */
export function useAuthAction(
  action: AuthAction,
  initial: AuthFormState = {},
  prepare?: (data: FormData) => boolean
) {
  const [state, formAction, pending] = useActionState(action, initial);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    if (prepare && !prepare(data)) return;
    startTransition(() => formAction(data));
  }

  return { state, formAction, pending, onSubmit };
}

/** The error for one field, if the server pinned it there. */
export function fieldError(state: AuthFormState, name: string): string | undefined {
  return state.field === name ? state.error : undefined;
}

/** The error to show above the form: anything not pinned to a field on screen. */
export function formError(state: AuthFormState, fields: string[]): string | undefined {
  return state.error && !(state.field && fields.includes(state.field))
    ? state.error
    : undefined;
}
