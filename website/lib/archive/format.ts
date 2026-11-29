/** Entry numbers are shown three digits wide: 1 → "001". */
export const formatNumber = (n: number) => String(n).padStart(3, "0");

/** The authors' time zone: what the server shows, and what emails state. */
export const ARCHIVE_TIME_ZONE = "America/Chicago";

/**
 * "September 3, 2026 at 6:00 pm", in the given time zone (the reader's own when left out). With `zone`,
 * the zone's short name follows: "… at 6:00 pm CST".
 */
export function formatWhen(d: Date, timeZone?: string, zone = false): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone,
      timeZoneName: zone ? "short" : undefined,
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const when = `${p.month} ${p.day}, ${p.year} at ${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase()}`;
  return zone && p.timeZoneName ? `${when} ${p.timeZoneName}` : when;
}

const ROMAN: [number, string][] = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

/** 2026 → "MMXXVI", for the footer. */
export function roman(n: number): string {
  let out = "";
  for (const [value, numeral] of ROMAN) for (; n >= value; n -= value) out += numeral;
  return out;
}
