/**
 * Phase 7 — billing tests: plan catalogue, checkout, the mock gateway
 * (webhook + demo confirm), subscription state/expiry, the free-plan
 * publish gate, invoices, and refunds.
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { Subscription } from '../src/database/models';
import type { Company } from '../src/database/models';
import { makeCompany, makeJob, makeUser, type TestUser } from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let employer: TestUser;
let otherEmployer: TestUser;
let jobseeker: TestUser;
let admin: TestUser;
let company: Company;

beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  employer = await makeUser({ role: 'employer', name: 'Billing Owner' });
  otherEmployer = await makeUser({ role: 'employer', name: 'Rival Owner' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Seeker' });
  admin = await makeUser({ role: 'admin', name: 'Admin' });
  company = await makeCompany(employer, { name: 'Billing Co', status: 'active' });
});

/** Starts a Pro checkout through the payments endpoint. */
async function startCheckout(as: TestUser = employer): Promise<string> {
  const res = await request(app)
    .post('/api/v1/payments/checkout')
    .set('Cookie', as.cookie)
    .send({ planId: 'pro', method: 'esewa' });
  expect(res.status).toBe(200);
  return res.body.data.payment.id as string;
}

/** Calls the gateway webhook with the shared internal key. */
function webhook(paymentId: string, status: 'paid' | 'failed', reference?: string) {
  return request(app)
    .post('/api/v1/payments/webhook')
    .set('X-Internal-API-Key', config.ai.internalApiKey)
    .send({ paymentId, status, reference });
}

describe('GET /api/v1/subscriptions/plans', () => {
  it('returns the public plan catalogue', async () => {
    const res = await request(app).get('/api/v1/subscriptions/plans');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0]).toMatchObject({ id: 'free', price: 0, jobLimit: 10 });
    expect(res.body.data[1]).toMatchObject({ id: 'pro', price: 4999, jobLimit: null });
  });
});

describe('GET /api/v1/subscriptions/me', () => {
  it('defaults to the free plan with job-limit state', async () => {
    await makeJob(company, employer, { status: 'published', publishedAt: new Date() });

    const res = await request(app).get('/api/v1/subscriptions/me').set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      plan: { id: 'free' },
      status: 'none',
      publishedJobs: 1,
      jobLimitRemaining: 9,
      cancelAtPeriodEnd: false,
      currentPeriodEnd: null,
    });
  });

  it('is employer-only', async () => {
    const asJobseeker = await request(app).get('/api/v1/subscriptions/me').set('Cookie', jobseeker.cookie);
    expect(asJobseeker.status).toBe(403);

    const anon = await request(app).get('/api/v1/subscriptions/me');
    expect(anon.status).toBe(401);
  });
});

describe('plan checkout', () => {
  it('creates a pending payment through POST /subscriptions', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions')
      .set('Cookie', employer.cookie)
      .send({ planId: 'pro', method: 'khalti' });

    expect(res.status).toBe(200);
    expect(res.body.data.payment).toMatchObject({
      status: 'pending',
      planId: 'pro',
      amount: 4999,
      currency: 'NPR',
      method: 'khalti',
      paidAt: null,
    });
    expect(res.body.data.checkout.returnUrl).toContain(res.body.data.payment.id);
    expect(res.body.data.checkout.merchant).toContain('demo');
  });

  it('rejects purchases without a company', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions')
      .set('Cookie', otherEmployer.cookie)
      .send({ planId: 'pro', method: 'esewa' });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('company');
  });

  it('is not for jobseekers and validates the payload', async () => {
    const asJobseeker = await request(app)
      .post('/api/v1/subscriptions')
      .set('Cookie', jobseeker.cookie)
      .send({ planId: 'pro', method: 'esewa' });
    expect(asJobseeker.status).toBe(403);

    const invalid = await request(app)
      .post('/api/v1/subscriptions')
      .set('Cookie', employer.cookie)
      .send({ planId: 'enterprise', method: 'esewa' });
    expect(invalid.status).toBe(400);
  });
});

describe('POST /api/v1/payments/webhook', () => {
  it('requires the shared internal key', async () => {
    const paymentId = await startCheckout();

    const wrongKey = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Internal-API-Key', 'not-the-key')
      .send({ paymentId, status: 'paid' });
    expect(wrongKey.status).toBe(401);

    const missingKey = await request(app)
      .post('/api/v1/payments/webhook')
      .send({ paymentId, status: 'paid' });
    expect(missingKey.status).toBe(401);
  });

  it('validates the payload', async () => {
    const res = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Internal-API-Key', config.ai.internalApiKey)
      .send({ paymentId: 'not-a-uuid', status: 'paid' });
    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('paymentId');
  });

  it('confirms payment, activates the plan, and notifies the payer', async () => {
    const paymentId = await startCheckout();

    const res = await webhook(paymentId, 'paid', 'ESW-98765');
    expect(res.status).toBe(200);
    expect(res.body.data.payment).toMatchObject({ status: 'paid', reference: 'ESW-98765' });
    expect(res.body.data.payment.paidAt).not.toBeNull();

    const me = await request(app).get('/api/v1/subscriptions/me').set('Cookie', employer.cookie);
    expect(me.body.data).toMatchObject({
      plan: { id: 'pro' },
      status: 'active',
      jobLimitRemaining: null,
      cancelAtPeriodEnd: false,
    });
    expect(new Date(me.body.data.currentPeriodEnd).getTime()).toBeGreaterThan(Date.now());

    const notifications = await request(app).get('/api/v1/notifications').set('Cookie', employer.cookie);
    expect(notifications.body.data.items[0].type).toBe('payment_confirmed');
  });

  it('is idempotent: replays never double-charge or double-activate', async () => {
    const paymentId = await startCheckout();

    const first = await webhook(paymentId, 'paid', 'ESW-111');
    const paidAt = first.body.data.payment.paidAt;

    const replay = await webhook(paymentId, 'paid', 'ESW-222');
    expect(replay.status).toBe(200);
    expect(replay.body.data.payment).toMatchObject({ status: 'paid', reference: 'ESW-111', paidAt });

    expect(await Subscription.count({ where: { companyId: company.id } })).toBe(1);
  });

  it('records failed payments without activating anything', async () => {
    const paymentId = await startCheckout();

    const res = await webhook(paymentId, 'failed');
    expect(res.body.data.payment.status).toBe('failed');

    const me = await request(app).get('/api/v1/subscriptions/me').set('Cookie', employer.cookie);
    expect(me.body.data.plan.id).toBe('free');
    expect(await Subscription.count({ where: { companyId: company.id } })).toBe(0);
  });
});

describe('POST /api/v1/payments/:id/confirm (demo gateway)', () => {
  it('confirms as the payer and404s for outsiders', async () => {
    const paymentId = await startCheckout();

    const confirmed = await request(app)
      .post(`/api/v1/payments/${paymentId}/confirm`)
      .set('Cookie', employer.cookie)
      .send({ outcome: 'paid' });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.status).toBe('paid');

    const outsider = await request(app)
      .post(`/api/v1/payments/${paymentId}/confirm`)
      .set('Cookie', otherEmployer.cookie)
      .send({ outcome: 'failed' });
    expect(outsider.status).toBe(404);
  });
});

describe('POST /api/v1/subscriptions/cancel', () => {
  it('flags cancellation at period end', async () => {
    const paymentId = await startCheckout();
    await webhook(paymentId, 'paid');

    const res = await request(app).post('/api/v1/subscriptions/cancel').set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ plan: { id: 'pro' }, cancelAtPeriodEnd: true });
    expect(res.body.message).toContain('period end');
  });

  it('404s without an active subscription', async () => {
    const res = await request(app).post('/api/v1/subscriptions/cancel').set('Cookie', employer.cookie);
    expect(res.status).toBe(404);
  });
});

describe('subscription expiry', () => {
  it('falls back to free once the period has passed (lazy expiry)', async () => {
    await Subscription.create({
      companyId: company.id,
      planId: 'pro',
      status: 'active',
      startedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
    });

    const res = await request(app).get('/api/v1/subscriptions/me').set('Cookie', employer.cookie);
    expect(res.body.data).toMatchObject({ plan: { id: 'free' }, status: 'none' });
  });
});

describe('free-plan publish gate', () => {
  it('blocks publishing beyond the free limit until Pro is active', async () => {
    for (let i = 0; i < 10; i += 1) {
      await makeJob(company, employer, { status: 'published', publishedAt: new Date() });
    }
    const draft = await makeJob(company, employer, { title: 'Overflow Role' });

    const blocked = await request(app)
      .post(`/api/v1/jobs/${draft.id}/publish`)
      .set('Cookie', employer.cookie);
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toContain('upgrade');
    expect(blocked.body.message).toContain('10 published jobs');

    // Upgrade → the same publish now succeeds.
    const paymentId = await startCheckout();
    const confirmed = await request(app)
      .post(`/api/v1/payments/${paymentId}/confirm`)
      .set('Cookie', employer.cookie)
      .send({ outcome: 'paid' });
    expect(confirmed.status).toBe(200);

    const allowed = await request(app)
      .post(`/api/v1/jobs/${draft.id}/publish`)
      .set('Cookie', employer.cookie);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.status).toBe('published');
  });
});

describe('GET /api/v1/payments', () => {
  it('scopes history to the caller; admins see everything', async () => {
    await makeCompany(otherEmployer, { name: 'Rival Co', status: 'active' });
    await startCheckout(employer);
    await startCheckout(otherEmployer);

    const mine = await request(app).get('/api/v1/payments').set('Cookie', employer.cookie);
    expect(mine.status).toBe(200);
    expect(mine.body.data.meta.total).toBe(1);

    const asAdmin = await request(app).get('/api/v1/payments').set('Cookie', admin.cookie);
    expect(asAdmin.body.data.meta.total).toBe(2);
  });
});

describe('GET /api/v1/payments/:id/invoice', () => {
  it('returns an invoice for the payer, hides it from outsiders', async () => {
    const paymentId = await startCheckout();
    await webhook(paymentId, 'paid', 'ESW-555');

    const mine = await request(app)
      .get(`/api/v1/payments/${paymentId}/invoice`)
      .set('Cookie', employer.cookie);
    expect(mine.status).toBe(200);
    expect(mine.body.data.invoiceNumber).toMatch(/^INV-/);
    expect(mine.body.data.company).toMatchObject({ name: 'Billing Co' });
    expect(mine.body.data.lines).toEqual([
      { description: 'Pro plan — monthly subscription', amount: 4999 },
    ]);

    const outsider = await request(app)
      .get(`/api/v1/payments/${paymentId}/invoice`)
      .set('Cookie', otherEmployer.cookie);
    expect(outsider.status).toBe(404);

    const asAdmin = await request(app)
      .get(`/api/v1/payments/${paymentId}/invoice`)
      .set('Cookie', admin.cookie);
    expect(asAdmin.status).toBe(200);
  });
});

describe('POST /api/v1/payments/:id/refund', () => {
  it('refunds a paid payment (admin only)', async () => {
    const paymentId = await startCheckout();
    await webhook(paymentId, 'paid');

    const asEmployer = await request(app)
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Cookie', employer.cookie);
    expect(asEmployer.status).toBe(403);

    const asAdmin = await request(app)
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Cookie', admin.cookie);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data.status).toBe('refunded');
  });

  it('refuses to refund a payment that was never confirmed', async () => {
    const paymentId = await startCheckout();
    const res = await request(app)
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('pending');
  });
});
