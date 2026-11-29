"use client";

import { useActionState } from "react";
import { unsubscribeAction } from "@/lib/archive/actions";

/** One button, so opening the link alone (as mail scanners do) never unsubscribes anyone. */
export function UnsubscribeForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(unsubscribeAction, {});
  if (state.done) {
    return <p className="text-[18px] leading-[1.5] text-[#999]">You won&rsquo;t receive new entries anymore.</p>;
  }
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <p className="text-[18px] leading-[1.5] text-[#999]">Stop receiving an email for each new entry?</p>
      <button
        type="submit"
        disabled={pending}
        className="mt-[24px] cursor-pointer text-[17px] text-white underline-offset-[5px] decoration-1 hover:underline disabled:cursor-wait disabled:text-[#999]"
      >
        {pending ? "Unsubscribing…" : "Unsubscribe"}
      </button>
    </form>
  );
}
