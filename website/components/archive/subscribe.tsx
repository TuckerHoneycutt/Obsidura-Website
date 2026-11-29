"use client";

import { useActionState } from "react";
import { subscribeAction, type SubscribeState } from "@/lib/archive/actions";

/** "Receive new entries.": one underlined email field and an arrow. */
export function Subscribe({ id }: { id: string }) {
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribeAction, {});

  if (state.ok) {
    return <p className="text-[14px] text-[#BBB] italic">You&rsquo;ll receive new entries.</p>;
  }

  return (
    <form action={action} className="max-w-[260px]">
      <label htmlFor={id} className="block text-[14px] text-[#BBB] italic">
        Receive new entries.
      </label>
      <div className="mt-[10px] flex items-center border-b border-[#555] focus-within:border-[#999]">
        <input
          id={id}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Email address"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 bg-transparent py-[8px] text-[14px] text-white outline-none placeholder:text-[#777]"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label="Subscribe"
          className="cursor-pointer py-[8px] pl-3 text-[15px] text-[#AAA] transition-colors hover:text-white disabled:cursor-wait"
        >
          →
        </button>
      </div>
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {state.error ? (
        <p id={`${id}-error`} aria-live="polite" className="mt-2 text-[12px] text-[#AAA]">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
