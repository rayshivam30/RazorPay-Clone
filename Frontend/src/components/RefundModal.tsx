import { useEffect, useState, type FormEvent } from 'react';
import { getApiErrorMessage, refundsApi } from '../services/api';
import type { Payment } from '../types';
import { formatMoney, processedRefundTotal } from '../utils/format';
import { RecordDialog } from './RecordDialog';

interface RefundModalProps {
  payment: Payment;
  onClose: () => void;
  onRefundCreated: () => void;
}

export function RefundModal({ payment, onClose, onRefundCreated }: RefundModalProps) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('Customer requested refund');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [balanceError, setBalanceError] = useState('');
  const [refunded, setRefunded] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { amountUnits, currency } = payment.amount;
  const available = refunded === null ? null : Math.max(0, amountUnits - refunded);

  useEffect(() => {
    let active = true;
    setBalanceError('');
    setRefunded(null);
    refundsApi.listByPayment(payment.id).then((records) => {
      if (active) setRefunded(processedRefundTotal(records));
    }).catch((err: unknown) => { if (active) setBalanceError(getApiErrorMessage(err)); });
    return () => { active = false; };
  }, [payment.id, attempt]);

  async function issueRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || available === null || available < 1) return;
    const requested = amount ? Number(amount) : available;
    if (!Number.isInteger(requested) || requested < 1 || requested > available) {
      setSubmitError('Enter a whole amount up to ' + formatMoney(available, currency) + '.');
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    try {
      await refundsApi.create(payment.id, {
        paymentId: payment.id, amount: { amountUnits: requested, currency }, reason, notes: { processedBy: 'Merchant Dashboard' },
      });
      onRefundCreated();
      onClose();
    } catch (err) {
      setSubmitError(getApiErrorMessage(err));
      setAttempt((value) => value + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RecordDialog title="Issue refund" onClose={() => { if (!submitting) onClose(); }}>
      <dl className="record-fields">
        <dt>Payment ID</dt><dd><code>{payment.id}</code></dd>
        <dt>Original payment</dt><dd>{formatMoney(amountUnits, currency)}</dd>
        <dt>Available to refund</dt><dd>{available === null ? '—' : formatMoney(available, currency)}</dd>
      </dl>
      {balanceError ? (
        <div><p className="form-error" role="alert">{balanceError}</p><button className="text-button mt-2" onClick={() => setAttempt((value) => value + 1)}>Retry balance check</button></div>
      ) : available === null ? <p role="status">Checking previous refunds…</p> : available === 0 ? <p>This payment has been fully refunded.</p> : (
        <form className="auth-form mt-0!" onSubmit={issueRefund}>
          <label>Refund amount ({currency})<input name="refundAmount" type="number" min="1" max={available} step="1" placeholder={String(available)} value={amount} onChange={(event) => setAmount(event.target.value)} aria-describedby="refund-hint" /></label>
          <p id="refund-hint" className="text-sm text-muted">Leave blank to return the full available amount.</p>
          <label>Reason<select value={reason} onChange={(event) => setReason(event.target.value)}>{['Customer requested refund', 'Duplicate payment', 'Fraudulent transaction', 'Order cancelled'].map((option) => <option key={option}>{option}</option>)}</select></label>
          {submitError && <p className="form-error" role="alert">{submitError}</p>}
          <div className="button-row"><button className="button button-primary" disabled={submitting}>{submitting ? 'Issuing refund…' : 'Issue refund'}</button><button type="button" className="button button-outline" onClick={onClose} disabled={submitting}>Cancel</button></div>
        </form>
      )}
    </RecordDialog>
  );
}
