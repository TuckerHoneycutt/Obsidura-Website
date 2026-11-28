import type { Config } from "@netlify/functions";

// Hourly: asks the site to queue suspensions for subscriptions past their 3-day grace period.
// The logic lives in the Next app (app/api/cron/grace); this only triggers it.
export default async function graceCheck() {
  const base = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("grace-check: URL or CRON_SECRET is not set");
    return;
  }
  const response = await fetch(`${base}/api/cron/grace`, {
    method: "POST",
    headers: { authorization: `Bearer ${secret}` },
  });
  console.log("grace-check:", response.status, await response.text());
}

export const config: Config = { schedule: "@hourly" };
