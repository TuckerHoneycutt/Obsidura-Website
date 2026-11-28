import { logOutAction } from "@/lib/auth/actions";

/** A plain form, so logging out works before (or without) JavaScript. */
export function LogOutButton() {
  return (
    <form action={logOutAction}>
      <button
        type="submit"
        className="kicker w-full cursor-pointer border border-rule px-6 py-3.5 text-ink transition-colors hover:border-accent-deep"
      >
        Log out
      </button>
    </form>
  );
}
