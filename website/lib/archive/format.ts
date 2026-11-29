/** Entry numbers are shown three digits wide: 1 → "001". */
export const formatNumber = (n: number) => String(n).padStart(3, "0");

const parts = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Chicago",
});

/** "29.11.2026 / 23:04", in Central time (where the authors are). */
export function formatStamp(d: Date): string {
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} / ${p.hour}:${p.minute}`;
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
