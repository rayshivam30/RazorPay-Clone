import type { Money, PaymentMethod, Refund } from '../types';

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  CARD: 'Card',
  UPI: 'UPI',
  NETBANKING: 'NetBanking',
};

export function formatMoney(amount: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatStatus(status: string) {
  const words = status.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatTimestamp(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatAmount(money?: Money) {
  return money ? formatMoney(money.amountUnits, money.currency) : '—';
}

export function processedRefundTotal(refunds: Refund[]) {
  return refunds.reduce((total, refund) => refund.status === 'PROCESSED' ? total + refund.amount.amountUnits : total, 0);
}
