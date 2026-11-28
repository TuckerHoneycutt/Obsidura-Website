"use client";

import { useRef, useState } from "react";
import type { TurnstileHandle } from "@/components/turnstile-widget";

/**
 * Holds the Turnstile token for a form and attaches it on submit. Tokens are
 * single-use, so the widget is reset as soon as one is sent; whatever the
 * server answers, the next attempt gets a fresh one.
 */
export function useTurnstileToken() {
  const ref = useRef<TurnstileHandle>(null);
  const [token, setToken] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [waiting, setWaiting] = useState(false);

  /** For useAuthAction's `prepare`. False while the check hasn't finished. */
  function attach(data: FormData): boolean {
    // If the widget can't load at all, send anyway and let the server decide.
    if (!token && !unavailable) {
      setWaiting(true);
      return false;
    }
    setWaiting(false);
    data.set("turnstileToken", token);
    ref.current?.reset();
    return true;
  }

  const widgetProps = {
    ref,
    onToken: (value: string) => {
      setToken(value);
      if (value) setWaiting(false);
    },
    onUnavailable: () => setUnavailable(true),
  };

  return {
    attach,
    widgetProps,
    waitingMessage: waiting
      ? "Wait for the security check below to finish, then try again."
      : undefined,
  };
}
