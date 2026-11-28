import "server-only";

/** Sends a plain-text email through Resend (same raw-fetch approach as the contact form). */
export async function sendEmail({
  to,
  subject,
  text,
}: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.PORTAL_FROM_EMAIL ?? process.env.CONTACT_FROM_EMAIL ?? "Obsidura <onboarding@resend.dev>";
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set");
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error("Resend error:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("Email send failed:", err);
    return false;
  }
}
