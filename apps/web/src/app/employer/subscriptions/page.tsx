'use client';

/**
 * Employer subscriptions & billing (Phase 7): current plan + job-limit
 * usage, the plan catalogue with a mock-gateway checkout (eSewa/Khalti
 * stand-in — confirm/decline buttons instead of a redirect), cancel at
 * period end, payment history, and invoices.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  CheckoutDTO,
  InvoiceDTO,
  PaymentDTO,
  Paginated,
  SubscriptionPlanDTO,
  SubscriptionStateDTO,
} from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate, formatDateTime } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const PAYMENT_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-gray-100 text-gray-600',
};

export default function EmployerSubscriptionsPage() {
  const [state, setState] = useState<SubscriptionStateDTO | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlanDTO[]>([]);
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [checkout, setCheckout] = useState<CheckoutDTO | null>(null);
  const [invoice, setInvoice] = useState<InvoiceDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [subscription, planList, history] = await Promise.all([
        apiFetch<SubscriptionStateDTO>('/subscriptions/me'),
        apiFetch<SubscriptionPlanDTO[]>('/subscriptions/plans'),
        apiFetch<Paginated<PaymentDTO>>('/payments?pageSize=10'),
      ]);
      setState(subscription);
      setPlans(planList);
      setPayments(history.items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load billing');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function upgrade() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const data = await apiFetch<CheckoutDTO>('/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ planId: 'pro', method: 'esewa' }),
      });
      setCheckout(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start checkout');
    } finally {
      setBusy(false);
    }
  }

  async function settle(outcome: 'paid' | 'failed') {
    if (!checkout) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<PaymentDTO>(`/payments/${checkout.payment.id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      setCheckout(null);
      if (outcome === 'paid') setNotice('Payment confirmed — Pro is active for the next 30 days.');
      else setError('Payment declined. Your plan was not changed.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Confirmation failed');
    } finally {
      setBusy(false);
    }
  }

  async function cancelPlan() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/subscriptions/cancel', { method: 'POST' });
      setNotice('Subscription will cancel at the end of the paid period.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cancel failed');
    } finally {
      setBusy(false);
    }
  }

  async function showInvoice(paymentId: string) {
    setError(null);
    try {
      setInvoice(await apiFetch<InvoiceDTO>(`/payments/${paymentId}/invoice`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load invoice');
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading billing…</p>;
  if (!state) return <p className="text-sm text-destructive">{error ?? 'Failed to load billing'}</p>;

  const isPro = state.plan.id === 'pro' && state.status === 'active';
  const usagePercent =
    state.plan.jobLimit === null
      ? null
      : Math.min(100, Math.round((state.publishedJobs / state.plan.jobLimit) * 100));

  return (
    <div className="space-y-6">
      {notice && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

      {/* Current plan + usage */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Current plan</CardTitle>
              <CardDescription>
                {isPro
                  ? state.cancelAtPeriodEnd
                    ? `Cancels on ${formatDate(state.currentPeriodEnd)}`
                    : `Renews on ${formatDate(state.currentPeriodEnd)}`
                  : 'Free plan — upgrade any time.'}
              </CardDescription>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${
                isPro ? 'bg-violet-100 text-violet-800' : 'bg-muted text-muted-foreground'
              }`}
            >
              {state.plan.name}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span>Published jobs</span>
              <span className="font-medium tabular-nums">
                {state.jobLimitRemaining === null
                  ? `${state.publishedJobs} (unlimited)`
                  : `${state.publishedJobs} / ${state.plan.jobLimit} used · ${state.jobLimitRemaining} left`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-2 rounded-full ${usagePercent !== null && usagePercent >= 90 ? 'bg-amber-500' : 'bg-primary'}`}
                style={{ width: `${usagePercent ?? 4}%` }}
                aria-hidden
              />
            </div>
            {usagePercent !== null && usagePercent >= 90 && (
              <p className="mt-1 text-xs text-amber-700">
                You are close to the free-plan limit — upgrade to keep publishing.
              </p>
            )}
          </div>

          {isPro && !state.cancelAtPeriodEnd && (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void cancelPlan()}>
              {busy ? 'Working…' : 'Cancel subscription'}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Demo gateway checkout */}
      {checkout && (
        <Card className="border-violet-300">
          <CardHeader>
            <CardTitle>Demo gateway — {checkout.checkout.merchant}</CardTitle>
            <CardDescription>
              In production this would redirect to eSewa/Khalti. Here the buttons below stand in for
              the gateway callback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md bg-muted p-3 text-sm">
              <p className="font-medium">
                {checkout.checkout.currency} {checkout.checkout.amount.toLocaleString('en-US')}
              </p>
              <p className="text-muted-foreground">
                Payment for the Pro plan · reference will be assigned on confirmation
              </p>
            </div>
            <div className="flex gap-2">
              <Button disabled={busy} onClick={() => void settle('paid')}>
                {busy ? 'Processing…' : 'Confirm payment'}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => void settle('failed')}>
                Simulate decline
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Plan catalogue */}
      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((plan) => {
          const current = state.plan.id === plan.id && (plan.id === 'free' || isPro);
          return (
            <Card key={plan.id} className={plan.id === 'pro' ? 'border-violet-300' : undefined}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {current && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                      Current
                    </span>
                  )}
                </div>
                <CardDescription>
                  {plan.price === 0 ? 'Free forever' : `NPR ${plan.price.toLocaleString('en-US')}/month`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-1.5 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                      {feature}
                    </li>
                  ))}
                </ul>
                {plan.id === 'pro' && (
                  <Button
                    className="w-full"
                    variant={isPro && !state.cancelAtPeriodEnd ? 'outline' : 'default'}
                    disabled={busy || (isPro && !state.cancelAtPeriodEnd)}
                    onClick={() => void upgrade()}
                  >
                    {isPro && !state.cancelAtPeriodEnd
                      ? 'Current plan'
                      : state.cancelAtPeriodEnd
                        ? 'Renew now'
                        : busy
                          ? 'Starting…'
                          : 'Upgrade with eSewa'}
                  </Button>
                )}
                {plan.id === 'free' && !isPro && (
                  <p className="text-center text-xs text-muted-foreground">Your current plan</p>
                )}
                {plan.id === 'free' && isPro && (
                  <p className="text-center text-xs text-muted-foreground">
                    Downgrade by letting the paid period end
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Payment history */}
      <Card>
        <CardHeader>
          <CardTitle>Payment history</CardTitle>
          <CardDescription>Recent checkout attempts and confirmations.</CardDescription>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <div className="space-y-2">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      NPR {payment.amount.toLocaleString('en-US')}
                      <span className="ml-2 text-xs font-normal text-muted-foreground uppercase">
                        {payment.method}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(payment.createdAt)}
                      {payment.reference ? ` · ${payment.reference}` : ' · no reference yet'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs capitalize ${PAYMENT_STYLES[payment.status] ?? ''}`}
                    >
                      {payment.status}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => void showInvoice(payment.id)}>
                      Invoice
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {invoice && (
            <div className="mt-4 rounded-md border border-border bg-muted/40 p-4 text-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{invoice.invoiceNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {invoice.company?.name ?? 'Unknown company'} · issued {formatDate(invoice.issuedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() => setInvoice(null)}
                >
                  Close
                </button>
              </div>
              <div className="mt-3 space-y-1">
                {invoice.lines.map((line) => (
                  <div key={line.description} className="flex justify-between">
                    <span className="text-muted-foreground">{line.description}</span>
                    <span className="tabular-nums">
                      NPR {line.amount.toLocaleString('en-US')}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-border pt-1 font-medium">
                  <span>Total</span>
                  <span className="tabular-nums">
                    NPR {invoice.payment.amount.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
