"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { destroyAllSessions, requireUser, SESSION_COOKIE } from "@/lib/auth/session";
import { isTestUser } from "@/lib/auth/test-account";
import { db, schema } from "@/lib/db";

import { portalReturn } from "./return-to";

const SETTINGS = "/account?tab=settings";
const back = (notice: string) => portalReturn(notice, { path: "/account", params: { tab: "settings" } });

/** Settings > Profile: the name we greet you by and put on emails. */
export async function updateNameAction(form: FormData): Promise<void> {
  const user = await requireUser(SETTINGS);
  const raw = form.get("name");
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, 100) : "";
  if (name.length < 2) redirect(await back("name-invalid"));
  if (isTestUser(user)) redirect(await back("test-account"));

  await db().update(schema.users).set({ name, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
  redirect(await back("name-saved"));
}

/** Settings > Sessions: ends every session for this account, including this one. */
export async function signOutEverywhereAction(): Promise<void> {
  const user = await requireUser(SETTINGS);
  if (!isTestUser(user)) await destroyAllSessions(user.id);
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login?notice=signed-out-everywhere");
}
