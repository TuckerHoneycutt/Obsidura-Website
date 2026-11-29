import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Emails are stored lowercased and trimmed (see lib/db/email.ts); the check keeps it that way.
const email = (name: string) => text(name).notNull();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/**
 * Where the account's password is authoritative.
 * - `local`: the portal's own bcrypt hash. New customers start here; the hash is later imported into their
 *   deployment's Kratos so the same email and password work there.
 * - `deployment`: the account is linked to a live deployment, whose Kratos is the source of truth. The local
 *   hash is a cache refreshed on every successful check, used only when the deployment can't be reached.
 */
export const passwordSource = pgEnum("password_source", ["local", "deployment"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: email("email"),
    name: text("name"),
    // bcrypt (`$2a$`/`$2b$`), the format Kratos imports as `hashed_password`. Never plaintext.
    passwordHash: text("password_hash"),
    passwordSource: passwordSource("password_source").notNull().default("local"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("users_email_key").on(t.email),
    check("users_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // SHA-256 of the cookie token; the token itself is never stored.
    tokenHash: text("token_hash").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("sessions_token_hash_key").on(t.tokenHash), index("sessions_user_id_idx").on(t.userId)],
);

export const emailCodePurpose = pgEnum("email_code_purpose", ["verify_email", "reset_password"]);

export const emailCodes = pgTable(
  "email_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: email("email"),
    purpose: emailCodePurpose("purpose").notNull(),
    // SHA-256 of the 6-digit code.
    codeHash: text("code_hash").notNull(),
    // SHA-256 of a random nonce in an httpOnly cookie on the browser that asked for the code. A signup code only
    // works from that browser, so someone else signing up with the same email can't swap in their password.
    browserHash: text("browser_hash"),
    // What a signup sets once the code proves the inbox: { passwordHash, passwordSource, name, company }.
    // Nulled when the code is used.
    payload: jsonb("payload"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("email_codes_email_purpose_idx").on(t.email, t.purpose)],
);

/** Rate limiting for login, signup, code sends and resets. One row per attempt; old rows are pruned. */
export const authAttempts = pgTable(
  "auth_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // e.g. `login:email:jane@acme.com`, `login:ip:203.0.113.4`, `code:email:jane@acme.com`
    bucket: text("bucket").notNull(),
    succeeded: boolean("succeeded").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("auth_attempts_bucket_created_idx").on(t.bucket, t.createdAt)],
);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    stripeCustomerId: text("stripe_customer_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("organizations_owner_user_id_key").on(t.ownerUserId),
    uniqueIndex("organizations_stripe_customer_id_key").on(t.stripeCustomerId),
  ],
);

// Mirrors Stripe's subscription statuses.
export const subscriptionStatus = pgEnum("subscription_status", [
  "incomplete",
  "incomplete_expired",
  "trialing",
  "active",
  "past_due",
  "canceled",
  "unpaid",
  "paused",
]);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    stripeSubscriptionId: text("stripe_subscription_id").notNull(),
    stripePriceId: text("stripe_price_id").notNull(),
    status: subscriptionStatus("status").notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    // Set on a failed payment to now + 3 days; cleared when an invoice is paid.
    // Past it, the daily job queues a `suspend` for the organization's deployments.
    graceUntil: timestamp("grace_until", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("subscriptions_stripe_subscription_id_key").on(t.stripeSubscriptionId),
    index("subscriptions_organization_id_idx").on(t.organizationId),
    index("subscriptions_grace_until_idx").on(t.graceUntil),
  ],
);

export const deploymentStatus = pgEnum("deployment_status", [
  "planned",
  "provisioning",
  "active",
  "suspended",
  "failed",
  "deprovisioned",
]);

export const deployments = pgTable(
  "deployments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Null for a deployment that exists before its customer has a portal account (e.g. Cellular Solutions);
    // it's attached when a member signs up with a matching email and the deployment confirms the password.
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    // Pantheon's `company:` slug, e.g. `cellular-solutions`.
    company: text("company").notNull(),
    // The manifest's `hosts.<name>`, e.g. `dense-prod`.
    hostName: text("host_name"),
    // The public origin, e.g. `https://cellular.obsidura.com`. Kratos is at `${siteUrl}/id/`.
    // Only these stored URLs are ever contacted for password checks, never one a user supplies.
    siteUrl: text("site_url").notNull(),
    provider: text("provider").notNull().default("netcup"),
    status: deploymentStatus("status").notNull().default("planned"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("deployments_company_key").on(t.company),
    index("deployments_organization_id_idx").on(t.organizationId),
    check("deployments_site_url_https", sql`${t.siteUrl} ~ '^https://[^/]+$'`),
  ],
);

/** People who sign in to a deployment. An email here is what ties a portal account to the deployment. */
export const deploymentMembers = pgTable(
  "deployment_members",
  {
    deploymentId: uuid("deployment_id")
      .notNull()
      .references(() => deployments.id, { onDelete: "cascade" }),
    email: email("email"),
    // Kratos `operators` group = the first operator / owner.
    role: text("role").notNull().default("operator"),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.deploymentId, t.email] }),
    index("deployment_members_email_idx").on(t.email),
    check("deployment_members_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  ],
);

export const jobType = pgEnum("deployment_job_type", ["provision", "suspend", "resume", "deprovision"]);
export const jobStatus = pgEnum("deployment_job_status", ["queued", "claimed", "succeeded", "failed"]);

/** The contract a future provisioner (or a person, for now) works through `/api/provisioning/*`. */
export const deploymentJobs = pgTable(
  "deployment_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deploymentId: uuid("deployment_id")
      .notNull()
      .references(() => deployments.id, { onDelete: "cascade" }),
    type: jobType("type").notNull(),
    status: jobStatus("status").notNull().default("queued"),
    payload: jsonb("payload").notNull().default({}),
    claimedBy: text("claimed_by"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("deployment_jobs_status_created_idx").on(t.status, t.createdAt)],
);

/** Stripe event IDs already handled, so webhook retries are no-ops. */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Archive entries (archive.obsidura.com). Each belongs to one of the fixed authors in lib/archive/authors.ts
 * (`author` is that slug); only the signed-in owner mapped to the author may write or edit it. Everyone else reads.
 */
export const archiveEntries = pgTable(
  "archive_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // A fixed id, given on publishing and never reused. Not what readers see: the shown number (001, 002…) is the
    // entry's place among the current entries, counted in lib/archive/data.ts.
    number: integer("number").notNull().generatedAlwaysAsIdentity(),
    author: text("author").notNull(),
    title: text("title").notNull(),
    // Plain text; blank lines separate paragraphs.
    body: text("body").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("archive_entries_number_key").on(t.number),
    index("archive_entries_author_idx").on(t.author),
    check("archive_entries_number_positive", sql`${t.number} > 0`),
  ],
);

/** People who asked to receive new archive entries by email ("Receive new entries." in the sidebar). */
export const archiveSubscribers = pgTable(
  "archive_subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Normalized (lib/db/email.ts), so one address can't subscribe twice in different cases.
    email: email("email"),
    // The private part of this subscriber's unsubscribe link, so nobody can unsubscribe someone else.
    token: text("token")
      .notNull()
      .default(sql`replace(gen_random_uuid()::text, '-', '')`),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("archive_subscribers_email_key").on(t.email),
    uniqueIndex("archive_subscribers_token_key").on(t.token),
    check("archive_subscribers_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  ],
);
