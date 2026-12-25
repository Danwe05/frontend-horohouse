// Payments, the same way as the app: everything goes through /checkout (Mobile Money or card).
// Bookings pay with { bookingId }; plans, boosts, date changes… with a purchase target
// whose price the server sets.
import apiClient from '@/lib/api';

export type MomoOperator = 'orange_money' | 'mtn_momo';
export type CheckoutMethod = 'mobile_money' | 'card' | 'wallet' | 'plan_credit';
export type CheckoutStatus = 'pending' | 'paid' | 'failed' | 'expired';
export type CheckoutPurpose = 'booking' | 'subscription' | 'boost' | 'date_change' | 'essentials' | 'rent' | 'hall';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

export interface CheckoutPurchase {
  label?: string;
  planName?: string;
  billingCycle?: BillingCycle;
  propertyId?: string;
  propertyTitle?: string;
  boostType?: string;
  duration?: number;
  endsAt?: string;
  bookingId?: string;
}

export interface CheckoutPayment {
  id: string;
  purpose: CheckoutPurpose;
  bookingId?: string;
  purchase?: CheckoutPurchase;
  method: CheckoutMethod;
  operator?: MomoOperator;
  phoneMasked?: string;
  amount: number;
  currency: 'XAF';
  status: CheckoutStatus;
  failureReason?: string;
  payUrl?: string;
  expiresAt: string;
  paidAt?: string;
}

/** What is bought, when it isn't a booking (the server sets the price) */
export interface PurchaseTarget {
  purpose: 'subscription' | 'boost' | 'date_change' | 'rent' | 'hall' | 'essentials';
  planName?: string;
  billingCycle?: BillingCycle;
  propertyId?: string;
  boostType?: string;
  duration?: number;
  changeId?: string;
  cycleId?: string;
  hallBookingId?: string;
  hallPart?: 'deposit' | 'balance' | 'caution';
  orderId?: string;
}

export interface CheckoutQuote {
  amount: number;
  currency: 'XAF';
  label: string;
  purchase: CheckoutPurchase;
  walletBalance: number;
  canUseWallet: boolean;
  planBoostsLeft: number;
  canUsePlanCredit: boolean;
}

export interface CreateCheckoutPayment extends Partial<PurchaseTarget> {
  bookingId?: string;
  method: CheckoutMethod;
  operator?: MomoOperator;
  phone?: string;
  returnUrl?: string;
}

/** Where the card page sends people back to on this website */
export function checkoutReturnUrl(locale: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/${locale}/payment/checkout`;
}

export const checkoutApi = {
  quote: (target: PurchaseTarget): Promise<CheckoutQuote> =>
    apiClient.request({ method: 'POST', url: '/checkout/quote', data: target }),
  create: async (body: CreateCheckoutPayment): Promise<CheckoutPayment> => {
    try {
      return await apiClient.request({ method: 'POST', url: '/checkout/payments', data: body });
    } catch (e: any) {
      // A website address the API doesn't know yet (e.g. a test copy): pay without coming back here
      if (body.returnUrl && e?.response?.data?.code === 'INVALID_RETURN_URL') {
        const { returnUrl: _skip, ...rest } = body;
        return apiClient.request({ method: 'POST', url: '/checkout/payments', data: rest });
      }
      throw e;
    }
  },
  get: (id: string): Promise<CheckoutPayment> => apiClient.request({ method: 'GET', url: `/checkout/payments/${id}` }),
  cancel: (id: string): Promise<CheckoutPayment> => apiClient.request({ method: 'POST', url: `/checkout/payments/${id}/cancel` }),
};

/** One sentence for the person (the API's messages are already written for people, in French) */
export function checkoutError(e: any, fallback: string): string {
  if (!e?.response) return fallback;
  const m = e.response.data?.message;
  if (Array.isArray(m)) return m.join(' ');
  if (typeof m === 'string') return m;
  return fallback;
}

// ── Mobile Money numbers (same rules as the app and the API's momo.util.ts) ──

/** Operator from the number's first digits, or null when unsure (the person picks) */
export function detectOperator(digits: string): MomoOperator | null {
  if (digits.length < 3) {
    if (digits.startsWith('67')) return 'mtn_momo';
    if (digits.startsWith('69')) return 'orange_money';
    return null;
  }
  const p2 = digits.slice(0, 2);
  const p3 = Number(digits.slice(0, 3));
  if (p2 === '67' || (p3 >= 650 && p3 <= 654)) return 'mtn_momo';
  if (p2 === '69' || (p3 >= 655 && p3 <= 659)) return 'orange_money';
  return null;
}

/** Keeps the 9 local digits of a Cameroon number ("+237 6 99…" → "699…") */
export function localDigits(value: string): string {
  return value.replace(/\D/g, '').replace(/^237/, '').slice(0, 9);
}

/** "699123456" → "6 99 12 34 56" */
export function formatCmPhone(digits: string): string {
  return [digits.slice(0, 1), digits.slice(1, 3), digits.slice(3, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(' ');
}

/** Why a payment failed, from the API's code (same wording as the app) */
export function failureText(reason: string | undefined, lang: string): string {
  const fr = lang === 'fr';
  switch (reason) {
    case 'cancelled_by_user': return fr ? 'Vous avez annulé ce paiement.' : 'You cancelled this payment.';
    case 'superseded': return fr ? 'Ce paiement a été remplacé par une nouvelle tentative.' : 'This payment was replaced by a new attempt.';
    case 'provider_cancelled': return fr ? 'Le paiement a été annulé.' : 'The payment was cancelled.';
    case 'provider_failed': return fr ? 'Le paiement a été refusé. Vérifiez votre solde ou votre code PIN, puis réessayez.' : 'The payment was declined. Check your balance or PIN, then try again.';
    case 'initiate_provider_unavailable': return fr ? 'L’opérateur était indisponible. Réessayez dans quelques minutes.' : 'The operator was unavailable. Try again in a few minutes.';
    case 'not_activated_refunded': return fr ? 'Nous n’avons pas pu l’activer : le montant a été remis sur votre portefeuille.' : 'We couldn’t activate it, so the amount was returned to your wallet.';
    default: return fr ? 'Le paiement n’a pas abouti. Aucun montant n’a été débité.' : 'The payment didn’t go through. No money was taken.';
  }
}
