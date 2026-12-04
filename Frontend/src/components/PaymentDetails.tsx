import { useEffect, useState } from 'react';
import type { Payment, Refund } from '../types';
import { getApiErrorMessage, refundsApi } from '../services/api';
import { formatMoney, formatStatus, formatTimestamp, paymentMethodLabel, processedRefundTotal } from '../utils/format';
import { getStatusBadgeClass } from '../utils/statusBadge';
import { RecordDialog } from './RecordDialog';

interface PaymentDetailsProps {
  payment: Payment;
  onClose: () => void;
  onOpenOrder?: (id: string) => void;
  onRefund?: () => void;
}

export function PaymentDetails({ payment, onClose, onOpenOrder, onRefund }: PaymentDetailsProps) {
  const [refunds, setRefunds] = useState<Refund[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    refundsApi.listByPayment(payment.id).then((records) => {
      if (active) setRefunds(records);
    }).catch((err: unknown) => { if (active) setError(getApiErrorMessage(err)); });
    return () => { active = false; };
  }, [payment.id]);

  const currency = payment.amount.currency;
  const history = [
    { label: 'Created', at: payment.createdAt },
    { label: 'Captured', at: payment.capturedAt },
    { label: 'Refund recorded', at: payment.refundedAt },
    { label: 'Settled', at: payment.settledAt },
  ].filter((event) => event.at).sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!));
  const details = payment.methodDetails;
  const bank = details?.bankCode || details?.bank;
  const refundable = ['CAPTURED', 'SETTLED', 'PARTIALLY_REFUNDED'].includes(payment.status);
  const refunded = refunds ? processedRefundTotal(refunds) : 0;
  return (
    <RecordDialog title="Payment details" onClose={onClose}>
      <div className="record-summary"><strong>{formatMoney(payment.amount.amountUnits, currency)}</strong><span className={'status-pill ' + getStatusBadgeClass(payment.status)}>{formatStatus(payment.status)}</span></div>
      <dl className="record-fields">
        <dt>Payment ID</dt><dd><code>{payment.id}</code></dd>
        <dt>Order ID</dt><dd>{onOpenOrder ? <button className="record-link" onClick={() => onOpenOrder(payment.orderId)}><code>{payment.orderId}</code></button> : <code>{payment.orderId}</code>}</dd>
        <dt>Method</dt><dd>{paymentMethodLabel[payment.method]}</dd>
        {payment.method === 'NETBANKING' && typeof bank === 'string' && <><dt>Bank</dt><dd>{bank}</dd></>}
        {payment.method === 'UPI' && typeof details?.vpa === 'string' && <><dt>UPI address</dt><dd>{details.vpa}</dd></>}
        {payment.method === 'CARD' && typeof details?.lastFour === 'string' && <><dt>Card ending</dt><dd>{details.lastFour.slice(-4)}</dd></>}
        {payment.bankReference && <><dt>Bank reference</dt><dd><code>{payment.bankReference}</code></dd></>}
      </dl>
      {payment.status === 'FAILED' && <p className="form-error">{payment.errorDescription || payment.errorMessage || payment.errorCode || 'The payment failed.'}</p>}
      <section><h3>Timeline</h3><dl className="record-fields">{history.map(({label, at}) => <div key={label} className="contents"><dt>{label}</dt><dd>{formatTimestamp(at)}</dd></div>)}</dl></section>
      <section>
        <h3>Refunds</h3>
        {error ? <p className="form-error" role="alert">{error}</p> : !refunds ? <p role="status">Loading refunds…</p> : (
          <>
            {refunds.length > 0 ? <ul className="refund-entries">{refunds.map((refund) => (
              <li key={refund.id}><div><strong>{formatMoney(refund.amount.amountUnits, refund.amount.currency)}</strong><small>{refund.reason || formatTimestamp(refund.createdAt)}</small></div><span className={'status-pill ' + getStatusBadgeClass(refund.status)}>{formatStatus(refund.status)}</span></li>
            ))}</ul> : <p>No refunds recorded.</p>}
            {(refundable || refunds.length > 0) && <dl className="record-fields"><dt>Returned</dt><dd>{formatMoney(refunded, currency)}</dd>{refundable && <><dt>Available to refund</dt><dd>{formatMoney(Math.max(0, payment.amount.amountUnits - refunded), currency)}</dd></>}</dl>}
          </>
        )}
      </section>
      {onRefund && refundable && refunds && refunded < payment.amount.amountUnits && <button className="button button-outline" onClick={onRefund}>Issue refund</button>}
    </RecordDialog>
  );
}
