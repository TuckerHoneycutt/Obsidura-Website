import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy - Obsidura",
  description:
    "What Obsidura collects through this website and the Archive, how it is used, who processes it, and how to have it deleted.",
  alternates: {
    canonical: "/privacy",
  },
};

// Written from what the site actually does (lib/auth, lib/archive, the contact and billing routes). Update it
// when a feature starts collecting something new, and move the effective date at the bottom.
const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "What we collect",
    body: [
      "Contact form: your name, email address, company (if you give one), and your message.",
      "Accounts: your name, email address, and company; your password, which we store only as a one-way hash and never in readable form; the short-lived codes we email to verify your address or reset your password; your sign-in sessions, with the browser each one came from; and a record of sign-in attempts by email address and IP address, which we use to slow down password guessing.",
      "Billing: payments are handled by Stripe. Your card details go directly to Stripe and never reach our servers. We keep the references Stripe gives us for your customer record and subscription, and whether the subscription is active.",
      "The Archive (archive.obsidura.com): if you sign up to receive new entries, your email address. Entries, and any pictures or files attached to them, are published by their authors for anyone to read.",
      "Booking a demo: calls are scheduled through Cal.com, which collects the details you enter when you book.",
      "Technical data: our hosting and network providers process standard request data, such as IP address, browser type, and pages requested, to serve the site and protect it from abuse. Our contact, sign-up, and password-reset forms use Cloudflare Turnstile to tell people from automated spam; Cloudflare processes your IP address and signals from your browser and device for that purpose.",
    ],
  },
  {
    heading: "Cookies and storage",
    body: [
      "If you sign in, we set one cookie to keep you signed in. It works across obsidura.com and archive.obsidura.com, so signing in on one signs you in on the other, and it expires after 30 days or when you sign out. While you create an account, a second short-lived cookie holds your place in sign-up.",
      "Your choice of light or dark appearance is saved in your browser. We do not use advertising or analytics cookies, and we do not run third-party trackers on this site.",
    ],
  },
  {
    heading: "How we use it",
    body: [
      "To reply to you and schedule demos; to run your account and your subscription; to send the emails an account needs, such as verification and password-reset codes; to email Archive subscribers when a new entry is published; and to keep the site and your account secure.",
      "We use your information only for these purposes, and we do not sell it.",
    ],
  },
  {
    heading: "Who we share it with",
    body: [
      "A small number of service providers run parts of the site for us: Netlify (hosting, database, and file storage), Cloudflare (network delivery and bot protection), Resend (sending email), Stripe (payments), and Cal.com (booking). They process data on our behalf and may not use it for their own purposes.",
      "We may disclose information if required to do so by law.",
    ],
  },
  {
    heading: "Retention",
    body: [
      "We keep contact inquiries for as long as we need them to handle the conversation and keep our business records. Account information is kept while your account exists. Sign-in sessions end after 30 days, and emailed codes expire after 10 minutes. Records of sign-in attempts are kept as part of our security records.",
      "An Archive subscription lasts until you unsubscribe. Every new-entry email has an Unsubscribe link, and unsubscribing deletes your address from the list.",
    ],
  },
  {
    heading: "Your choices",
    body: [
      "You can ask us to access, correct, or delete the personal information we hold about you at any time by emailing contact@obsidura.com. We will respond to every reasonable request.",
      "You can stop Archive emails at any time with the Unsubscribe link in any of them.",
    ],
  },
  {
    heading: "Changes",
    body: [
      "If this policy changes, we will update this page and revise the effective date below. Material changes will be noted plainly rather than buried.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main id="content" tabIndex={-1} className="flex-1">
        <section className="relative">
          <div className="mx-auto max-w-3xl px-5 pt-16 pb-20 lg:pt-24 lg:pb-28">
            <p className="kicker mb-6 text-accent">
              appendix ii &mdash; privacy
            </p>
            <h1 className="font-display text-[clamp(2.2rem,4.8vw,3.5rem)] leading-[1.04] font-light tracking-tight">
              Privacy <span className="headline-emph">policy.</span>
            </h1>
            <p className="lede-copy mt-6 max-w-xl">
              The short version: we collect what you give us, whether a
              message, an account, or an email address for new Archive
              entries. We use it only for that, and we do not sell it. The
              longer version follows.
            </p>

            <div className="mt-14 space-y-10">
              {SECTIONS.map(({ heading, body }) => (
                <div key={heading}>
                  <h2 className="font-display text-2xl font-medium tracking-tight">
                    {heading}
                  </h2>
                  <div className="mt-3 space-y-3">
                    {body.map((p) => (
                      <p
                        key={p}
                        className="body-copy"
                      >
                        {p}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p className="kicker mt-14 border-t border-rule pt-6 !text-[10px]">
              effective november 30, 2026 &mdash; questions: contact@obsidura.com
            </p>
          </div>
        </section>
    </main>
  );
}
