/**
 * Subscription business rules (Phase 7): plan catalogue, the effective
 * plan for a company, activation from payment confirmation, and cancel
 * at period end.
 *
 * Only PAID plans get a row — a company without an active, unexpired
 * row is implicitly on the free plan (which gates publishable jobs).
 */

import {
  findPlan,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanDTO,
  type SubscriptionPlanId,
  type SubscriptionStateDTO,
} from '@recruit/shared-types';
import { Op, type Transaction } from 'sequelize';
import { Job, Subscription } from '../../database/models';
import { AppError } from '../../utils/AppError';

/** Billing period for a purchased plan (demo: fixed 30 days). */
const PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

/** Static plan catalogue (free + pro). */
export function plans(): SubscriptionPlanDTO[] {
  return SUBSCRIPTION_PLANS;
}

/**
 * Effective plan + its row (null row = free). Expired rows stop
 * counting lazily via the currentPeriodEnd filter — no cron needed.
 */
export async function effectivePlan(
  companyId: string | null,
): Promise<{ plan: SubscriptionPlanDTO; row: Subscription | null }> {
  if (!companyId) return { plan: findPlan('free'), row: null };
  const row = await Subscription.findOne({
    where: { companyId, status: 'active', currentPeriodEnd: { [Op.gt]: new Date() } },
    order: [['currentPeriodEnd', 'DESC']],
  });
  return { plan: row ? findPlan(row.planId) : findPlan('free'), row };
}

/** Full state for the billing UI, incl. job-limit display numbers. */
export async function stateFor(companyId: string | null): Promise<SubscriptionStateDTO> {
  const [{ plan, row }, publishedJobs] = await Promise.all([
    effectivePlan(companyId),
    companyId ? Job.count({ where: { companyId, status: 'published' } }) : Promise.resolve(0),
  ]);

  return {
    plan,
    status: row ? 'active' : 'none',
    currentPeriodEnd: row ? row.currentPeriodEnd.toISOString() : null,
    cancelAtPeriodEnd: row?.cancelAtPeriodEnd ?? false,
    publishedJobs,
    jobLimitRemaining: plan.jobLimit === null ? null : Math.max(0, plan.jobLimit - publishedJobs),
  };
}

/**
 * Called from payment confirmation: activate (or extend) the paid plan
 * for a fresh 30-day period. One row per company — renewals reuse it.
 * The caller passes its transaction so activation commits atomically
 * with the payment's `paid` transition.
 */
export async function activatePlan(
  companyId: string,
  planId: SubscriptionPlanId,
  transaction?: Transaction,
): Promise<void> {
  const now = new Date();
  const periodEnd = new Date(now.getTime() + PERIOD_MS);

  const existing = await Subscription.findOne({
    where: { companyId },
    order: [['currentPeriodEnd', 'DESC']],
    transaction,
  });
  if (existing) {
    existing.planId = planId;
    existing.status = 'active';
    existing.currentPeriodEnd = periodEnd;
    existing.cancelAtPeriodEnd = false;
    await existing.save({ transaction });
    return;
  }

  await Subscription.create(
    {
      companyId,
      planId,
      status: 'active',
      startedAt: now,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
    },
    { transaction },
  );
}

/**
 * Cancel: access continues until the period end (the flag is surfaced
 * to the UI so the employer sees the cancel date).
 */
export async function cancel(companyId: string | null): Promise<SubscriptionStateDTO> {
  const { row } = await effectivePlan(companyId);
  if (!row) throw new AppError('No active subscription to cancel', 404);

  if (!row.cancelAtPeriodEnd) {
    row.cancelAtPeriodEnd = true;
    await row.save();
  }
  return stateFor(companyId);
}
