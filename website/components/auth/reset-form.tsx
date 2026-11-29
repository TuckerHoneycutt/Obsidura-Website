"use client";

import Link from "next/link";
import { useState } from "react";
import {
  completeResetAction,
  requestResetAction,
  type AuthFormState,
} from "@/lib/auth/actions";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { AuthCard, cardLinkClass } from "./auth-card";
import { CodeField } from "./code-field";
import { Field } from "./field";
import { FormMessage, SubmitButton } from "./form-parts";
import { withNext } from "./next-path";
import { fieldError, formError, useAuthAction } from "./use-auth-action";
import { useTurnstileToken } from "./use-turnstile-token";

const backToLogin = (next: string) => (
  <>
    Remembered it?{" "}
    <Link href={withNext("/login", next)} className={cardLinkClass}>
      Log in
    </Link>
  </>
);

export function ResetForm({ next }: { next: string }) {
  const turnstile = useTurnstileToken();
  const request = useAuthAction(requestResetAction, {}, turnstile.attach);
  const [leftStep, setLeftStep] = useState<AuthFormState | null>(null);
  const state = request.state;

  if (state.step === "reset" && state.email && leftStep !== state) {
    return (
      <NewPasswordStep
        email={state.email}
        next={next}
        notice={state.notice}
        onBack={() => setLeftStep(state)}
      />
    );
  }

  const topError = turnstile.waitingMessage ?? formError(state, ["email"]);

  return (
    <AuthCard
      kicker="Password reset"
      title="Reset your password"
      description={<p>Enter your account email and we&apos;ll send you a code.</p>}
      footer={backToLogin(next)}
    >
      <form
        action={request.formAction}
        onSubmit={request.onSubmit}
        className="flex flex-col gap-5"
      >
        {topError ? <FormMessage tone="error">{topError}</FormMessage> : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          defaultValue={state.email}
          error={fieldError(state, "email")}
        />
        <TurnstileWidget action="reset" {...turnstile.widgetProps} />
        <SubmitButton pending={request.pending} pendingLabel="Sending...">
          Send code
        </SubmitButton>
      </form>
    </AuthCard>
  );
}

function NewPasswordStep({
  email,
  next,
  notice,
  onBack,
}: {
  email: string;
  next: string;
  notice?: string;
  onBack: () => void;
}) {
  const { state, formAction, pending, onSubmit } = useAuthAction(
    completeResetAction,
    { email }
  );
  const topError = formError(state, ["code", "password"]);

  return (
    <AuthCard
      kicker="Password reset"
      title="Choose a new password"
      description={
        <p>
          Enter the code we emailed to{" "}
          <span className="break-all text-ink">{email}</span>, then pick a new
          password.
        </p>
      }
      footer={
        <>
          Didn&apos;t get a code?{" "}
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer text-ink underline-offset-4 hover:underline"
          >
            Start over
          </button>
        </>
      }
    >
      <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-5">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        {topError ? (
          <FormMessage tone="error">{topError}</FormMessage>
        ) : notice ? (
          <FormMessage tone="notice">{notice}</FormMessage>
        ) : null}
        {/* Lets password managers file the new password under the right account. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <CodeField error={fieldError(state, "code")} />
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          hint="At least 10 characters."
          error={fieldError(state, "password")}
        />
        <SubmitButton pending={pending} pendingLabel="Saving...">
          Save new password
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
