"use client";

import { useState, type FormEvent } from "react";
import { resendCodeAction, verifyEmailAction } from "@/lib/auth/actions";
import { AuthCard } from "./auth-card";
import { CodeField } from "./code-field";
import { FormMessage, SubmitButton } from "./form-parts";
import { fieldError, formError, useAuthAction } from "./use-auth-action";

/**
 * Second step of sign up (and of logging in before the email is verified):
 * enter the 6-digit code we emailed. Verifying signs you in and redirects.
 */
export function CodeStep({
  email,
  next,
  onBack,
}: {
  email: string;
  next: string;
  onBack: () => void;
}) {
  const verify = useAuthAction(verifyEmailAction, { email, next });
  const resend = useAuthAction(resendCodeAction, { email, next });
  // Show whichever of the two forms answered last.
  const [latest, setLatest] = useState<"verify" | "resend">("verify");

  const verifyError = formError(verify.state, ["code"]);
  const resendMessage = resend.state.error ?? resend.state.notice;

  return (
    <AuthCard
      kicker="Verify email"
      title="Check your email"
      description={
        <p>
          We sent a 6-digit code to{" "}
          <span className="break-all text-ink">{email}</span>. It may take a
          minute to arrive.
        </p>
      }
      footer={
        <>
          Wrong email?{" "}
          <button
            type="button"
            onClick={onBack}
            className="link-sweep cursor-pointer text-ink transition-colors hover:text-ink-soft"
          >
            Go back
          </button>
        </>
      }
    >
      <form
        action={verify.formAction}
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          setLatest("verify");
          verify.onSubmit(e);
        }}
        className="flex flex-col gap-6"
      >
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        {latest === "verify" && verifyError ? (
          <FormMessage tone="error">{verifyError}</FormMessage>
        ) : null}
        <CodeField error={fieldError(verify.state, "code")} />
        <SubmitButton pending={verify.pending} pendingLabel="Verifying...">
          Verify email
        </SubmitButton>
      </form>

      <form
        action={resend.formAction}
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          setLatest("resend");
          resend.onSubmit(e);
        }}
        className="mt-6 flex flex-col items-center gap-3 border-t border-rule pt-6"
      >
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <p className="font-mono text-[12px] text-ink-mute">
          No code?{" "}
          <button
            type="submit"
            disabled={resend.pending}
            className="link-sweep cursor-pointer text-ink transition-colors hover:text-ink-soft disabled:cursor-wait disabled:opacity-60"
          >
            {resend.pending ? "Sending..." : "Resend code"}
          </button>
        </p>
        {latest === "resend" && resendMessage ? (
          <FormMessage tone={resend.state.error ? "error" : "notice"}>
            {resendMessage}
          </FormMessage>
        ) : null}
      </form>
    </AuthCard>
  );
}
