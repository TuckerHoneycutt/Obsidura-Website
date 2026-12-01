import type { Metadata } from "next";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { PointerHighlight } from "@/components/ui/pointer-highlight";

export const metadata: Metadata = {
  title: "FAQ - Obsidura",
  description:
    "Common questions about Obsidura: what a unified software lifecycle means, what Pantheon does, what it can run, how access is controlled, and how to get started.",
  alternates: {
    canonical: "/faq",
  },
};

// Rendered on the page and serialized as FAQPage structured data below -
// one source of truth so the markup never drifts from the visible copy.
// Deliberately high-level: the engine's internals stay off the public
// site, so every answer describes what Pantheon does, never how.
const QUESTIONS = [
  {
    q: "What is Obsidura?",
    a: "Obsidura unifies the entire software lifecycle: businesses create, deploy, customize, secure, and maintain their applications in one place, across cloud, on-premises, and air-gapped environments. Pantheon, our agent-native infrastructure, gives every application a common backend with enforced permissions, automated maintenance, and a record of everything that happens.",
  },
  {
    q: "What does a unified lifecycle mean?",
    a: "Building, deploying, securing, and maintaining software are usually separate jobs on separate tools, and most of the cost comes after the software is written. Obsidura puts them on one foundation. The same backend connects your applications, data, and AI models, so every application starts with permissions, security, and auditability built in instead of each team rebuilding them.",
  },
  {
    q: "What is Pantheon?",
    a: "Pantheon is the engine underneath Obsidura. It runs your applications in a secure, governed environment: access is scoped to each person's role, work can pause for a human decision where you say it must, and everything that happens is recorded. We keep its internals off the marketing site on purpose - book a demo if you want the deep dive.",
  },
  {
    q: "What kinds of work can it run?",
    a: "Anything software and data can touch. A month-end performance pack, a nightly reconciliation, an application shaped to how your team works, or a question asked in plain English and answered from your data - on a schedule, at the press of a button, or when another system calls in.",
  },
  {
    q: "Who maintains the software once it is running?",
    a: "We do. Applications on Obsidura are kept patched, secure, backed up, and able to talk to the services they depend on, so nothing quietly falls behind after launch.",
  },
  {
    q: "How is access controlled?",
    a: "Access follows the person. What an application or agent may reach is scoped to the role of whoever it is working for, checked every time rather than once at the start, and recorded. Two people can use the same application and each only ever touches what they are allowed to touch.",
  },
  {
    q: "Is every action logged?",
    a: "Yes. Every run is recorded end to end - what ran, for whom, what it touched, and what it produced - so there is always an answer to what happened.",
  },
  {
    q: "Where can it run?",
    a: "In our managed cloud, in a private VPC inside your own cloud account, on-premises, or fully air-gapped. The security model is the same everywhere.",
  },
  {
    q: "How do we get started?",
    a: "Book a demo with the link at the top of any page, or email contact@obsidura.com. We map one of your use cases on a 30-minute call and show you what it looks like running by the end of it.",
  },
];

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: QUESTIONS.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      <main id="content" tabIndex={-1} className="flex-1">
        <section className="relative">
          <div className="relative mx-auto max-w-3xl px-5 pt-16 pb-20 lg:pt-24 lg:pb-28">
            {/* On wide screens the appendix label hangs in the left margin
                as true marginalia - the gutter annotating the text, the way
                a printed appendix would - so the column's offset reads as
                set on purpose rather than left over. */}
            <p className="kicker mb-6 text-accent xl:absolute xl:top-[6.6rem] xl:right-full xl:mr-14 xl:mb-0 xl:w-36 xl:text-right">
              appendix i &mdash; questions
            </p>
            <h1 className="font-display text-[clamp(2.2rem,4.8vw,3.5rem)] leading-[1.04] font-light tracking-tight">
              Frequently asked{" "}
              <PointerHighlight pointerClassName="text-ink-mute">
                <span className="headline-emph">questions.</span>
              </PointerHighlight>
            </h1>
            <p className="lede-copy mt-6 max-w-xl">
              What Obsidura is, what Pantheon runs, and how access is
              controlled. Something missing? Send word through the contact
              page.
            </p>

            {/* The full answers stay in the FAQPage JSON-LD above, so
                collapsing the visible copy costs nothing to search. */}
            <Accordion
              type="single"
              collapsible
              className="mt-14 divide-y divide-rule border-y border-rule"
            >
              {QUESTIONS.map(({ q, a }) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent>{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      </main>
    </>
  );
}
