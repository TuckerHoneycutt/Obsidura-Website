"use client";

import Link from "next/link";
import { useState } from "react";
import { logInAction, type AuthFormState } from "@/lib/auth/actions";
import { AuthCard, cardLinkClass } from "./auth-card";
import { CodeStep } from "./code-step";
import { Field } from "./field";
import { FormMessage, SubmitButton } from "./form-parts";
import { withNext } from "./next-path";
import { useAuthAction } from "./use-auth-action";

export function LoginForm({ next }: { next: string }) {
  const { state, formAction, pending, onSubmit } = useAuthAction(logInAction, {
    next,
  });
  // "Go back" from the code step returns here without a new server round trip.
  const [leftStep, setLeftStep] = useState<AuthFormState | null>(null);

  if (state.step === "verify" && state.email && leftStep !== state) {
    return (
      <CodeStep
        email={state.email}
        next={state.next ?? next}
        onBack={() => setLeftStep(state)}
      />
    );
  }

  return (
    <AuthCard
      kicker="Customer portal"
      title="Log in"
      footer={
        <>
          New to Obsidura?{" "}
          <Link href={withNext("/signup", next)} className={cardLinkClass}>
            Create an account
          </Link>
        </>
      }
    >
      <form
        action={formAction}
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <input type="hidden" name="next" value={next} />
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          defaultValue={state.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aside={
            <Link
              href={withNext("/reset-password", next)}
              className="text-[13px] text-ink-mute transition-colors hover:text-ink"
            >
              Forgot password?
            </Link>
          }
        />
        <SubmitButton pending={pending} pendingLabel="Logging in...">
          Log in
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
