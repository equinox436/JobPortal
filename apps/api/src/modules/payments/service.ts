/**
 * Payments business rules (Phase 7) — the mock gateway checkout
 * (eSewa/Khalti stand-in). Confirmation has two entry points that share
 * the same logic:
 *
 *   - POST /payments/webhook   — the "gateway" (internal API key, like
 *                                the AI service; signature stand-in)
 *   - POST /payments/:id/confirm — the demo button in the billing UI
 *
 * Both are idempotent: only a `pending` row transitions, via a
 * conditional UPDATE, so replays can never double-activate a plan.
 */

import type {
  CheckoutDTO,
  InvoiceDTO,
  Paginated,
  PaymentDTO,
  PaymentMethod,
  SubscriptionPlanId,
  UserRole,
} from '@recruit/shared-types';
import { findPlan } from '@recruit/shared-types';
import { Op, UniqueConstraintError, type WhereOptions } from 'sequelize';
import { sequelize } from '../../database/connection';
import { Company, Payment } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import { notifySafe } from '../notifications/service';
import * as subscriptionService from '../subscriptions/service';
import type { ListPaymentsInput } from './schemas';

export function toPaymentDTO(row: Payment): PaymentDTO {
  return {
    id: row.id,
    companyId: row.companyId,
    planId: row.planId,
    amount: row.amount,
    currency: row.currency,
    method: row.method,
    status: row.status,
    reference: row.reference,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toCheckoutDTO(payment: Payment): CheckoutDTO {
  return {
    payment: toPaymentDTO(payment),
    checkout: {
      amount: payment.amount,
      currency: payment.currency,
      // Production would return a redirect URL to the real gateway.
      merchant: 'RecruitPay (demo gateway)',
      returnUrl: `/employer/billing?payment=${payment.id}`,
    },
  };
}

/**
 * Starts a plan purchase: creates the pending payment for the caller's
 * company and returns the demo checkout payload.
 */
export async function checkout(
  viewer: { id: string },
  input: { planId: SubscriptionPlanId; method: PaymentMethod },
): Promise<CheckoutDTO> {
  if (input.planId === 'free') throw new AppError('The free plan does not require payment', 400);
  const plan = findPlan(input.planId);

  const company = await Company.findOne({ where: { createdBy: viewer.id } });
  if (!company) throw new AppError('Create your company before subscribing', 400);

  const payment = await Payment.create({
    companyId: company.id,
    userId: viewer.id,
    planId: plan.id,
    amount: plan.price,
    currency: plan.currency,
    method: input.method,
  });
  return toCheckoutDTO(payment);
}

/**
 * Shared confirmation path (webhook + demo confirm). Idempotent: a
 * payment that is no longer `pending` returns its current state.
 */
export async function confirm(
  paymentId: string,
  outcome: 'paid' | 'failed',
  reference?: string | null,
): Promise<PaymentDTO> {
  if (!isUuid(paymentId)) throw new AppError('Payment not found', 404);
  const payment = await Payment.findByPk(paymentId);
  if (!payment) throw new AppError('Payment not found', 404);
  if (payment.status !== 'pending') return toPaymentDTO(payment); // replay → no-op

  if (outcome === 'failed') {
    await Payment.update({ status: 'failed' }, { where: { id: paymentId, status: 'pending' } });
    return toPaymentDTO((await Payment.findByPk(paymentId))!);
  }

  const finalReference = reference ?? `DEMO-${payment.id.slice(0, 8).toUpperCase()}`;
  try {
    // One transaction: the paid transition and the plan activation either
    // both commit or both roll back — a crash in between can no longer
    // leave a paid payment without its subscription (or vice versa).
    // The conditional UPDATE inside the transaction keeps idempotency: a
    // concurrent replay sees 0 rows and skips activation.
    const activated = await sequelize.transaction(async (transaction) => {
      const [updated] = await Payment.update(
        { status: 'paid', reference: finalReference, paidAt: new Date() },
        { where: { id: paymentId, status: 'pending' }, transaction },
      );
      if (updated === 0) return false; // lost the race → replay path

      if (payment.companyId && payment.planId) {
        await subscriptionService.activatePlan(payment.companyId, payment.planId, transaction);
      }
      return true;
    });
    if (!activated) return toPaymentDTO((await Payment.findByPk(paymentId))!);
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new AppError('Payment reference already used', 409);
    throw err;
  }

  await notifySafe({
    userId: payment.userId,
    type: 'payment_confirmed',
    title: `Payment confirmed: ${payment.currency} ${payment.amount}`,
    body: payment.planId ? `Your ${payment.planId} plan is active for the next 30 days.` : null,
    link: '/employer/billing',
  });

  return toPaymentDTO((await Payment.findByPk(paymentId))!);
}

/** Payment history: admins see everything, everyone else their own. */
export async function listFor(
  viewer: { id: string; role: UserRole },
  query: ListPaymentsInput,
): Promise<Paginated<PaymentDTO>> {
  const conditions: WhereOptions[] = [];
  if (viewer.role !== 'admin') conditions.push({ userId: viewer.id });

  const { rows, count } = await Payment.findAndCountAll({
    where: conditions.length > 0 ? { [Op.and]: conditions } : undefined,
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    items: rows.map(toPaymentDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

/** Simple invoice for a confirmed payment (payer or admin only). */
export async function invoice(
  viewer: { id: string; role: UserRole },
  paymentId: string,
): Promise<InvoiceDTO> {
  if (!isUuid(paymentId)) throw new AppError('Payment not found', 404);
  const payment = await Payment.findByPk(paymentId, {
    include: [{ model: Company, as: 'company', attributes: ['id', 'name'] }],
  });
  if (!payment) throw new AppError('Payment not found', 404);

  const isPayer = payment.userId === viewer.id;
  const isAdmin = viewer.role === 'admin';
  if (!isPayer && !isAdmin) throw new AppError('Payment not found', 404);

  return {
    invoiceNumber: `INV-${payment.id.slice(0, 8).toUpperCase()}`,
    payment: toPaymentDTO(payment),
    company: payment.company ? { id: payment.company.id, name: payment.company.name } : null,
    issuedAt: (payment.paidAt ?? payment.createdAt).toISOString(),
    lines: [
      {
        description:
          payment.planId === 'pro' ? 'Pro plan — monthly subscription' : `Plan: ${payment.planId ?? 'unknown'}`,
        amount: payment.amount,
      },
    ],
  };
}

/**
 * Admin refund: paid → refunded. The subscription is intentionally left
 * alone (the row's period keeps running) — refunds and plan changes are
 * separate operations in this demo; revenue stops counting the row.
 */
export async function refund(paymentId: string): Promise<PaymentDTO> {
  if (!isUuid(paymentId)) throw new AppError('Payment not found', 404);
  const payment = await Payment.findByPk(paymentId);
  if (!payment) throw new AppError('Payment not found', 404);
  if (payment.status !== 'paid') throw new AppError(`Cannot refund a "${payment.status}" payment`, 400);

  await Payment.update({ status: 'refunded' }, { where: { id: paymentId, status: 'paid' } });
  return toPaymentDTO((await Payment.findByPk(paymentId))!);
}
