/**
 * Billing (Phase 7) — employer subscriptions, the mock gateway checkout
 * (eSewa/Khalti stand-in), and invoices. Prices are monthly NPR.
 */

export const SUBSCRIPTION_PLAN_IDS = ['free', 'pro'] as const;
export type SubscriptionPlanId = (typeof SUBSCRIPTION_PLAN_IDS)[number];

export interface SubscriptionPlanDTO {
  id: SubscriptionPlanId;
  name: string;
  /** Monthly price in NPR (0 = free plan). */
  price: number;
  currency: string;
  /** Max concurrently published jobs; null = unlimited. */
  jobLimit: number | null;
  features: string[];
}

/** Plan catalogue served by GET /subscriptions/plans. */
export const SUBSCRIPTION_PLANS: SubscriptionPlanDTO[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    currency: 'NPR',
    jobLimit: 10,
    features: ['Up to 10 published jobs', 'Standard listing', 'Applicant pipeline', 'Basic analytics'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 4999,
    currency: 'NPR',
    jobLimit: null,
    features: [
      'Unlimited published jobs',
      'Priority placement in search',
      'AI applicant ranking',
      'Full analytics dashboard',
    ],
  },
];

export function findPlan(id: SubscriptionPlanId): SubscriptionPlanDTO {
  const plan = SUBSCRIPTION_PLANS.find((item) => item.id === id);
  if (!plan) throw new Error(`unknown plan: ${id}`);
  return plan;
}

export const PAYMENT_METHODS = ['esewa', 'khalti'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface PaymentDTO {
  id: string;
  companyId: string | null;
  planId: SubscriptionPlanId | null;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  /** Gateway transaction reference (set on confirmation). */
  reference: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface CheckoutDTO {
  payment: PaymentDTO;
  /**
   * Demo gateway payload. In production this would be a redirect URL to
   * eSewa/Khalti; here the UI confirms/declines via the payment endpoints.
   */
  checkout: {
    amount: number;
    currency: string;
    merchant: string;
    returnUrl: string;
  };
}

/** Effective plan state for a company (absence of a paid row = free). */
export interface SubscriptionStateDTO {
  plan: SubscriptionPlanDTO;
  status: 'active' | 'none';
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Published jobs right now (for limit display). */
  publishedJobs: number;
  /** Remaining slots before the plan's job limit; null = unlimited. */
  jobLimitRemaining: number | null;
}

export interface InvoiceDTO {
  invoiceNumber: string;
  payment: PaymentDTO;
  company: { id: string; name: string } | null;
  issuedAt: string;
  lines: Array<{ description: string; amount: number }>;
}
