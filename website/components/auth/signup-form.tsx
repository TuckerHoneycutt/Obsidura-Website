"use client";

import Link from "next/link";
import { useState } from "react";
import { signUpAction, type AuthFormState } from "@/lib/auth/actions";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { AuthCard, authLinkClass } from "./auth-card";
import { CodeStep } from "./code-step";
import { Field } from "./field";
import { FormMessage, SubmitButton } from "./form-parts";
import { withNext } from "./next-path";
import { fieldError, formError, useAuthAction } from "./use-auth-action";
import { useTurnstileToken } from "./use-turnstile-token";

const FIELDS = ["name", "company", "email", "password"];

export function SignupForm({ next }: { next: string }) {
  const turnstile = useTurnstileToken();
  // What was last sent, so going back from the code step refills the form.
  const [values, setValues] = useState<Record<string, string>>({});
  const { state, formAction, pending, onSubmit } = useAuthAction(
    signUpAction,
    { next },
    (data) => {
      if (!turnstile.attach(data)) return false;
      setValues({
        name: String(data.get("name") ?? ""),
        company: String(data.get("company") ?? ""),
        email: String(data.get("email") ?? ""),
      });
      return true;
    }
  );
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

  const topError = turnstile.waitingMessage ?? formError(state, FIELDS);

  return (
    <AuthCard
      kicker="Customer portal"
      title="Create your account"
      description={<p>Manage your Obsidura deployments and billing in one place.</p>}
      footer={
        <>
          Already have an account?{" "}
          <Link href={withNext("/login", next)} className={authLinkClass}>
            Log in
          </Link>
        </>
      }
    >
      <form
        action={formAction}
        onSubmit={onSubmit}
        className="flex flex-col gap-6"
      >
        <input type="hidden" name="next" value={next} />
        {topError ? <FormMessage tone="error">{topError}</FormMessage> : null}
        <Field
          label="Name"
          name="name"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          defaultValue={values.name}
          error={fieldError(state, "name")}
        />
        <Field
          label="Company"
          name="company"
          type="text"
          autoComplete="organization"
          required
          minLength={2}
          maxLength={150}
          defaultValue={values.company}
          error={fieldError(state, "company")}
        />
        <Field
          label="Work email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          maxLength={254}
          defaultValue={values.email}
          error={fieldError(state, "email")}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          error={fieldError(state, "password")}
          hint={
            <>
              At least 10 characters. If you already sign in to an Obsidura
              deployment, use that same email and password.
            </>
          }
        />
        <TurnstileWidget action="signup" {...turnstile.widgetProps} />
        <SubmitButton pending={pending} pendingLabel="Creating account...">
          Create account
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
