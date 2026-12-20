export const DEMO_TITLE = 'feat(billing): idempotent webhook settlement & tiered seat pricing';
export const DEMO_SOURCE = 'demo/billing-webhook-refactor';

/**
 * Realistic full-stack unified diff spanning SQL migration, TypeScript types,
 * core pricing & settlement logic, API route, React UI, unit tests, CI workflow,
 * and README docs.
 *
 * Intentionally contains:
 *  - 1 missing companion test warning (`src/billing/pricing.ts`)
 *  - 1 breaking exported signature change (`calculateSeatPrice`)
 *  - 1 leftover debug log (`console.log` in `src/billing/settlement.ts`)
 */
export const DEMO_DIFF = `diff --git a/db/migrations/20261220_add_webhook_events.sql b/db/migrations/20261220_add_webhook_events.sql
new file mode 100644
index 0000000..8a41e2f
--- /dev/null
+++ b/db/migrations/20261220_add_webhook_events.sql
@@ -0,0 +1,19 @@
+-- Ensure billing webhooks are processed at most once per event_id
+CREATE TABLE IF NOT EXISTS webhook_events (
+  event_id TEXT PRIMARY KEY,
+  provider TEXT NOT NULL,
+  event_type TEXT NOT NULL,
+  payload_hash TEXT NOT NULL,
+  status TEXT NOT NULL DEFAULT 'received',
+  processed_at TIMESTAMPTZ,
+  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
+);
+
+CREATE INDEX idx_webhook_events_status ON webhook_events (status, created_at);
+
+-- Migrate subscriptions to explicit tiered seat pricing
+ALTER TABLE subscriptions
+  ADD COLUMN seat_tier TEXT NOT NULL DEFAULT 'starter';
+
+ALTER TABLE subscriptions
+  ADD COLUMN billing_cycle TEXT NOT NULL DEFAULT 'monthly';
diff --git a/src/types/billing.ts b/src/types/billing.ts
index 1c2a901..94f0b77 100644
--- a/src/types/billing.ts
+++ b/src/types/billing.ts
@@ -1,14 +1,34 @@
+export type SeatTier = 'starter' | 'growth' | 'scale';
+export type BillingCycle = 'monthly' | 'annual';
+
 export interface PlanQuote {
-  planId: string;
+  tier: SeatTier;
   seats: number;
+  billingCycle: BillingCycle;
   unitPriceCents: number;
   totalCents: number;
   currency: 'USD';
 }
 
 export interface SubscriptionRecord {
   id: string;
   workspaceId: string;
   seatCount: number;
+  seatTier: SeatTier;
+  billingCycle: BillingCycle;
   updatedAt: string;
 }
+
+export interface WebhookEventRecord {
+  eventId: string;
+  eventType: string;
+  payloadHash: string;
+  status: 'received' | 'settled' | 'ignored';
+}
+
+export interface SettlementResult {
+  settled: boolean;
+  duplicate: boolean;
+  eventId: string;
+  quote?: PlanQuote;
+}
diff --git a/src/billing/pricing.ts b/src/billing/pricing.ts
index 4b9d122..3e211c0 100644
--- a/src/billing/pricing.ts
+++ b/src/billing/pricing.ts
@@ -1,17 +1,29 @@
-import type { PlanQuote } from '../types/billing.js';
+import type { BillingCycle, PlanQuote, SeatTier } from '../types/billing.js';
 
-const PLAN_RATE_CENTS: Record<string, number> = {
-  starter: 1200,
-  pro: 2900,
+const TIER_RATE_CENTS: Record<SeatTier, number> = {
+  starter: 1400,
+  growth: 2900,
+  scale: 5400,
 };
 
-export function calculateSeatPrice(planId: string, seats: number): PlanQuote {
-  const unitPriceCents = PLAN_RATE_CENTS[planId] ?? PLAN_RATE_CENTS.starter;
+const ANNUAL_DISCOUNT = 0.8;
+
+export function calculateSeatPrice(tier: SeatTier, seats: number, billingCycle: BillingCycle = 'monthly'): PlanQuote {
+  if (seats < 1 || !Number.isInteger(seats)) {
+    throw new RangeError('seats must be a positive integer');
+  }
+  const baseRate = TIER_RATE_CENTS[tier];
+  const unitPriceCents = billingCycle === 'annual'
+    ? Math.round(baseRate * ANNUAL_DISCOUNT)
+    : baseRate;
+  const volumeFactor = seats >= 25 ? 0.9 : 1;
+  const totalCents = Math.round(unitPriceCents * seats * volumeFactor);
   return {
-    planId,
+    tier,
     seats,
+    billingCycle,
     unitPriceCents,
-    totalCents: unitPriceCents * seats,
+    totalCents,
     currency: 'USD',
   };
 }
diff --git a/src/billing/settlement.ts b/src/billing/settlement.ts
index 55f1e04..c174d92 100644
--- a/src/billing/settlement.ts
+++ b/src/billing/settlement.ts
@@ -1,18 +1,43 @@
-import type { SubscriptionRecord } from '../types/billing.js';
+import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
+import { calculateSeatPrice } from './pricing.js';
+import type { BillingCycle, SeatTier, SettlementResult, SubscriptionRecord } from '../types/billing.js';
 
 export interface SettlementStore {
   findById(id: string): Promise<SubscriptionRecord | null>;
   save(record: SubscriptionRecord): Promise<void>;
+  claimWebhookEvent(eventId: string, eventType: string, payloadHash: string): Promise<boolean>;
+  markWebhookSettled(eventId: string): Promise<void>;
 }
 
-export async function settleSubscriptionUpdate(
+export function verifyWebhookSignature(rawBody: string, headerSig: string, signingKey: string): boolean {
+  const expected = createHmac('sha256', signingKey).update(rawBody, 'utf8').digest('hex');
+  const a = Buffer.from(headerSig, 'utf8');
+  const b = Buffer.from(expected, 'utf8');
+  if (a.length !== b.length) return false;
+  return timingSafeEqual(a, b);
+}
+
+export async function settleSubscriptionUpdate(
   store: SettlementStore,
-  subscriptionId: string,
-  seats: number,
-): Promise<void> {
+  event: { id: string; type: string; rawBody: string },
+  input: { subscriptionId: string; tier: SeatTier; seats: number; billingCycle: BillingCycle },
+): Promise<SettlementResult> {
+  const payloadHash = createHash('sha256').update(event.rawBody, 'utf8').digest('hex');
+  const claimed = await store.claimWebhookEvent(event.id, event.type, payloadHash);
+  if (!claimed) {
+    return { settled: false, duplicate: true, eventId: event.id };
+  }
+  console.log('[debug] settling webhook event', event.id, input.tier);
   const record = await store.findById(input.subscriptionId);
-  if (!record) return;
-  record.seatCount = seats;
+  if (!record) {
+    return { settled: false, duplicate: false, eventId: event.id };
+  }
+  const quote = calculateSeatPrice(input.tier, input.seats, input.billingCycle);
+  record.seatCount = quote.seats;
+  record.seatTier = quote.tier;
+  record.billingCycle = quote.billingCycle;
   record.updatedAt = new Date().toISOString();
   await store.save(record);
+  await store.markWebhookSettled(event.id);
+  return { settled: true, duplicate: false, eventId: event.id, quote };
 }
diff --git a/src/routes/webhooks.ts b/src/routes/webhooks.ts
index 2c10ab3..d78e341 100644
--- a/src/routes/webhooks.ts
+++ b/src/routes/webhooks.ts
@@ -1,12 +1,29 @@
-import { settleSubscriptionUpdate, type SettlementStore } from '../billing/settlement.js';
+import {
+  settleSubscriptionUpdate,
+  verifyWebhookSignature,
+  type SettlementStore,
+} from '../billing/settlement.js';
+import type { BillingCycle, SeatTier } from '../types/billing.js';
 
 export interface WebhookRequest {
   headers: Record<string, string | undefined>;
   rawBody: string;
-  body: { subscriptionId: string; seats: number };
+  body: { eventId: string; type: string; subscriptionId: string; tier: SeatTier; seats: number; billingCycle: BillingCycle };
 }
 
 export async function handleBillingWebhook(store: SettlementStore, req: WebhookRequest) {
-  await settleSubscriptionUpdate(store, req.body.subscriptionId, req.body.seats);
-  return { status: 200, body: { ok: true } };
+  const signature = req.headers['x-billing-signature'] ?? '';
+  const signingKey = process.env.BILLING_WEBHOOK_SIGNING_KEY ?? '';
+  if (!signingKey || !verifyWebhookSignature(req.rawBody, signature, signingKey)) {
+    return { status: 401, body: { error: 'invalid_signature' } };
+  }
+  const result = await settleSubscriptionUpdate(
+    store,
+    { id: req.body.eventId, type: req.body.type, rawBody: req.rawBody },
+    req.body,
+  );
+  if (result.duplicate) {
+    return { status: 409, body: { error: 'duplicate_event', eventId: result.eventId } };
+  }
+  return { status: 200, body: { ok: true, quote: result.quote } };
 }
diff --git a/src/components/BillingSummaryCard.tsx b/src/components/BillingSummaryCard.tsx
index 8e77f12..4a55a21 100644
--- a/src/components/BillingSummaryCard.tsx
+++ b/src/components/BillingSummaryCard.tsx
@@ -1,14 +1,23 @@
 import type { PlanQuote } from '../types/billing.js';
 
 export interface BillingSummaryCardProps {
   quote: PlanQuote;
 }
 
 export function BillingSummaryCard({ quote }: BillingSummaryCardProps) {
+  const amount = (quote.totalCents / 100).toFixed(2);
+  const isAnnual = quote.billingCycle === 'annual';
   return (
     <section className="billing-card">
-      <h3>{quote.planId}</h3>
-      <p>{quote.seats} seats — \${quote.totalCents / 100}</p>
+      <header className="billing-card-head">
+        <span className="tier-pill">{quote.tier}</span>
+        <span className="cycle-tag">{quote.billingCycle}</span>
+      </header>
+      <h3>{quote.seats} active seats</h3>
+      <p className="billing-total">\${amount} / {isAnnual ? 'mo (annual)' : 'mo'}</p>
+      <footer className="billing-status">
+        {isAnnual ? '20% annual savings applied' : 'Switch to annual to save 20%'}
+      </footer>
     </section>
   );
 }
diff --git a/tests/settlement.test.ts b/tests/settlement.test.ts
index 7a11c33..6912e01 100644
--- a/tests/settlement.test.ts
+++ b/tests/settlement.test.ts
@@ -1,9 +1,32 @@
 import { describe, it } from 'node:test';
 import assert from 'node:assert/strict';
-import { settleSubscriptionUpdate } from '../src/billing/settlement.js';
+import { createHmac } from 'node:crypto';
+import { settleSubscriptionUpdate, verifyWebhookSignature } from '../src/billing/settlement.js';
 
 describe('settlement', () => {
-  it('updates seat count', async () => {
-    assert.equal(typeof settleSubscriptionUpdate, 'function');
+  it('verifies valid webhook HMAC signature', () => {
+    const body = JSON.stringify({ eventId: 'evt_1' });
+    const testKey = 'unit-test-signing-key';
+    const sig = createHmac('sha256', testKey).update(body).digest('hex');
+    assert.equal(verifyWebhookSignature(body, sig, testKey), true);
+    assert.equal(verifyWebhookSignature(body, 'deadbeef', testKey), false);
+  });
+
+  it('skips duplicate webhook events idempotently', async () => {
+    const seen = new Set<string>();
+    const store = {
+      async findById() { return null; },
+      async save() {},
+      async claimWebhookEvent(id: string) {
+        if (seen.has(id)) return false;
+        seen.add(id);
+        return true;
+      },
+      async markWebhookSettled() {},
+    };
+    const first = await settleSubscriptionUpdate(store, { id: 'evt_1', type: 'seat.updated', rawBody: '{}' }, { subscriptionId: 'sub_1', tier: 'growth', seats: 5, billingCycle: 'annual' });
+    const second = await settleSubscriptionUpdate(store, { id: 'evt_1', type: 'seat.updated', rawBody: '{}' }, { subscriptionId: 'sub_1', tier: 'growth', seats: 5, billingCycle: 'annual' });
+    assert.equal(first.duplicate, false);
+    assert.equal(second.duplicate, true);
   });
 });
diff --git a/.github/workflows/billing-check.yml b/.github/workflows/billing-check.yml
index 313b90c..99d800f 100644
--- a/.github/workflows/billing-check.yml
+++ b/.github/workflows/billing-check.yml
@@ -1,11 +1,17 @@
 name: Billing Check
 on: [push, pull_request]
+permissions:
+  contents: read
 jobs:
   test:
     runs-on: ubuntu-latest
+    env:
+      BILLING_WEBHOOK_TOLERANCE_SEC: '300'
     steps:
       - uses: actions/checkout@v4
       - uses: actions/setup-node@v4
         with:
           node-version: '20'
       - run: npm test
+      - name: Dry-run SQL migrations
+        run: node scripts/check-migrations.mjs
diff --git a/README.md b/README.md
index 0e2f11a..722f9aa 100644
--- a/README.md
+++ b/README.md
@@ -1,5 +1,10 @@
 # Billing Service
 
-Calculate seat pricing via \`calculateSeatPrice(planId, seats)\`.
+Calculate tiered seat pricing via \`calculateSeatPrice(tier, seats, billingCycle?)\`.
+
+## Webhook Idempotency
+
+All billing webhooks verify \`X-Billing-Signature\` (HMAC-SHA256) and claim an
+idempotency key in \`webhook_events\` before mutating subscriptions.
 
 Run \`npm test\` to verify changes.
`;
