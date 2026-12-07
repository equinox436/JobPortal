import { z } from 'zod';
import { PAYMENT_METHODS, SUBSCRIPTION_PLAN_IDS } from '@recruit/shared-types';

const page = z.coerce.number().int().min(1).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(20);

/** POST /api/v1/subscriptions — start a plan purchase (checkout). */
export const checkoutSchema = z.object({
  planId: z.enum(SUBSCRIPTION_PLAN_IDS),
  method: z.enum(PAYMENT_METHODS),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

/** POST /api/v1/payments/webhook — gateway callback (internal key). */
export const webhookSchema = z.object({
  paymentId: z.string().uuid(),
  status: z.enum(['paid', 'failed']),
  reference: z.string().min(3).max(100).optional(),
});
export type WebhookInput = z.infer<typeof webhookSchema>;

/** POST /api/v1/payments/:id/confirm — demo gateway stand-in. */
export const confirmSchema = z.object({
  outcome: z.enum(['paid', 'failed']),
  reference: z.string().min(3).max(100).optional(),
});
export type ConfirmInput = z.infer<typeof confirmSchema>;

/** GET /api/v1/payments */
export const listPaymentsSchema = z.object({ page, pageSize });
export type ListPaymentsInput = z.infer<typeof listPaymentsSchema>;
