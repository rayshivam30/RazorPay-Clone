import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, CreditCard, FlaskConical, Loader2, Smartphone, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import type { Payment, PaymentInitRequest, PaymentMethod } from '../types';
import { getApiErrorMessage, paymentsApi, vaultApi } from '../services/api';
import { addSavedVaultCard, getSavedVaultCards } from '../services/vaultStore';
import { formatMoney, formatStatus, paymentMethodLabel } from '../utils/format';

type Checkout = { amount: number; orderId: string; currency: string } | { demo: true; amount: number; method: PaymentMethod };
type Step = 'form' | 'pending' | 'unconfirmed' | 'demo-complete' | 'captured' | 'review';

const methods = [
  { id: 'CARD', icon: CreditCard },
  { id: 'UPI', icon: Smartphone },
  { id: 'NETBANKING', icon: Building2 },
] as const;

const banks = [
  ['HDFC', 'HDFC Bank'], ['ICICI', 'ICICI Bank'], ['SBI', 'State Bank of India'], ['AXIS', 'Axis Bank'], ['KOTAK', 'Kotak Mahindra Bank'],
] as const;
const pendingStatuses = new Set(['CREATED', 'INITIATED', 'AUTHORIZING', 'CAPTURING']);
const capturedStatuses = new Set(['CAPTURED', 'SETTLED', 'REFUNDED', 'PARTIALLY_REFUNDED']);

export function CheckoutModal({ checkout, onClose, onViewOrder }: {
  checkout: Checkout; onClose: () => void; onViewOrder?: () => void;
}) {
  const demo = 'demo' in checkout;
  const amount = formatMoney(checkout.amount, 'currency' in checkout ? checkout.currency : 'INR');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [method, setMethod] = useState<PaymentMethod>(demo ? checkout.method : 'CARD');
  const [savedCards, setSavedCards] = useState(() => demo ? [] : getSavedVaultCards());
  const [savedToken, setSavedToken] = useState(savedCards[0]?.token ?? '');
  const [step, setStep] = useState<Step>('form');
  const [submitting, setSubmitting] = useState(false);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState('');
  const [decline, setDecline] = useState(false);
  const outstanding = useRef<{ data: PaymentInitRequest; key: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  function applyPayment(result: Payment) {
    setPayment(result);
    if (capturedStatuses.has(result.status)) setStep('captured');
    else if (result.status === 'AUTHORIZED') setStep('review');
    else if (pendingStatuses.has(result.status)) setStep('pending');
    else {
      setError(result.errorDescription || result.errorMessage || result.errorCode || 'Payment ended with status ' + formatStatus(result.status) + '.');
      setStep('form');
    }
  }

  const paymentId = payment?.id;
  useEffect(() => {
    if (step !== 'pending') return;
    if (demo) {
      const timer = window.setTimeout(() => setStep('demo-complete'), 850);
      return () => window.clearTimeout(timer);
    }
    if (!paymentId) return;

    let stopped = false;
    let timer: number;
    const timeout = window.setTimeout(() => {
      stopped = true;
      window.clearTimeout(timer);
      setStep('review');
    }, 45000);
    async function poll(id: string) {
      try {
        const result = await paymentsApi.getById(id);
        if (stopped) return;
        applyPayment(result);
        if (!pendingStatuses.has(result.status)) return;
      } catch {
        if (stopped) return;
      }
      timer = window.setTimeout(() => poll(id), 1800);
    }

    timer = window.setTimeout(() => poll(paymentId), 1000);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
    };
  }, [demo, paymentId, step]);

  async function sendAttempt() {
    const attempt = outstanding.current;
    if (!attempt) return;
    setSubmitting(true);
    try {
      const result = await paymentsApi.initiate(attempt.data, attempt.key);
      if (!result?.id || !result.status) throw new Error('Missing payment reference');
      outstanding.current = null;
      applyPayment(result);
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status && status < 500 && status !== 409 && status !== 408) {
        outstanding.current = null;
        setError(getApiErrorMessage(err));
        setStep('form');
      } else {
        setStep('unconfirmed');
      }
    } finally { setSubmitting(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setPayment(null);
    if (demo) {
      setStep('pending');
      return;
    }

    const fields = new FormData(event.currentTarget);
    const get = (name: string) => String(fields.get(name) ?? '').trim();
    setSubmitting(true);
    try {
      let methodDetails: Record<string, string | number>;
      if (method === 'UPI') methodDetails = { vpa: get('vpa') };
      else if (method === 'NETBANKING') methodDetails = { bankCode: get('bank'), bank: get('bank') };
      else if (savedToken) {
        const saved = savedCards.find((card) => card.token === savedToken);
        methodDetails = { token: savedToken, ...(saved ? { lastFour: saved.lastFour } : {}) };
      }
      else {
        const [month, year] = get('expiry').split('/');
        const card = {
          pan: get('pan').replace(/\s+/g, ''),
          expiryMonth: Number(month),
          expiryYear: 2000 + Number(year),
          cardHolderName: get('name'),
          cvv: get('cvv'),
        };
        const saved = await vaultApi.tokenize(card);
        methodDetails = { token: saved.token, lastFour: saved.lastFour };
        if (fields.has('saveCard')) {
          setSavedCards(addSavedVaultCard(saved));
          setSavedToken(saved.token);
        }
      }
      outstanding.current = { data: { orderId: checkout.orderId, method, methodDetails }, key: crypto.randomUUID() };
      await sendAttempt();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const complete = step === 'captured' || step === 'demo-complete';

  return (
    <dialog ref={dialogRef} className="checkout-dialog" aria-labelledby="checkout-title"
      onCancel={(event) => { event.preventDefault(); if (!submitting) onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
      <div className="checkout-dialog-content">
        <header className="checkout-dialog-header">
          <div><span>Order total</span><h2 id="checkout-title">{amount}</h2></div>
          <span className="environment"><FlaskConical size={14} /> {demo ? 'Local demo' : 'Test order'}</span>
          <button type="button" className="icon-button" aria-label="Close checkout" disabled={submitting} onClick={onClose}><X size={20} /></button>
        </header>
        {step === 'form' ? (
          <form className="checkout-form" onSubmit={submit}>
            <fieldset disabled={submitting}>
              <legend>Payment method</legend>
              <div className="preview-methods">
                {methods.map(({ id, icon: Icon }) => (
                  <button type="button" key={id} aria-pressed={method === id} onClick={() => { setMethod(id); setError(''); }}><Icon size={20} />{paymentMethodLabel[id]}</button>
                ))}
              </div>
              {!demo && <label>Bank simulation<select value={decline ? 'decline' : 'normal'} onChange={(event) => {
                setDecline(event.target.value === 'decline'); setSavedToken(''); setError('');
              }}><option value="normal">Standard authorization</option><option value="decline">Immediate decline</option></select></label>}
              {method === 'CARD' && (
                <>
                  {savedCards.length > 0 && !decline && <label>Card<select value={savedToken} onChange={(event) => setSavedToken(event.target.value)}>{savedCards.map((card) => <option key={card.token} value={card.token}>{card.brand} ending in {card.lastFour}</option>)}<option value="">Use a new test card</option></select></label>}
                  {!savedToken && <label>Card number<input key={String(decline)} name="pan" inputMode="numeric" defaultValue={decline ? '4000 0000 0000 0002' : '4111 1111 1111 1111'} pattern="[0-9 ]{12,23}" readOnly={demo || decline} required /></label>}
                  {!savedToken && <div className="form-columns">
                    <label>Expiry (MM/YY)<input name="expiry" placeholder="MM/YY" defaultValue={'11/' + String(new Date().getFullYear() + 2).slice(-2)} pattern="(0[1-9]|1[0-2])/[0-9]{2}" readOnly={demo} required /></label>
                    <label>CVV<input name="cvv" type="password" inputMode="numeric" defaultValue="123" pattern="[0-9]{3,4}" readOnly={demo} required /></label>
                  </div>}
                  {!savedToken && <label>Cardholder name<input name="name" defaultValue="Test Customer" readOnly={demo} required /></label>}
                  {!demo && !savedToken && !decline && <label className="check-label"><input type="checkbox" name="saveCard" /> Save this test card to the card vault</label>}
                </>
              )}
              {method === 'UPI' && <label>Test UPI address<input key={String(decline)} name="vpa" defaultValue={decline ? 'fail@okaxis' : 'success@razorpay'} pattern="[^@\s]+@[^@\s]+" readOnly={demo || decline} required /></label>}
              {method === 'NETBANKING' && <label>Test bank<select name="bank">{decline ? <option value="BANK_CODE_FAIL">Declining test bank</option> : banks.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary" disabled={submitting} type="submit">{submitting && <Loader2 className="animate-spin" size={18} />}{demo ? 'Simulate payment' : 'Pay ' + amount}</button>
            <p className="checkout-note">{demo ? 'Runs locally with sample details. No gateway request is made.'
              : decline ? 'This test is set to decline. Choose Standard authorization to try again.'
              : 'Use test details. The simulated bank can approve or decline each attempt, even for the same amount.'}</p>
          </form>
        ) : (
          <div className="checkout-result" aria-live="polite">
            <span className={complete ? 'icon-tile icon-success' : 'icon-tile'}>
              {step === 'pending' ? <Loader2 size={26} className="animate-spin" /> : complete ? <CheckCircle2 size={26} /> : <CreditCard size={26} />}
            </span>
            <h3>{step === 'pending' ? 'Authorizing payment…' : step === 'unconfirmed' ? 'Gateway response unavailable' : step === 'demo-complete' ? 'Simulation complete' : step === 'captured' ? 'Payment captured' : 'Check payment status'}</h3>
            <p>{step === 'demo-complete' ? paymentMethodLabel[method] + ' demo completed for ' + amount + '. No money moved.'
              : step === 'captured' ? amount + ' was captured by the gateway.'
              : step === 'unconfirmed' ? 'Retry the same request or open the order to check its payment attempts.'
              : step === 'review' ? 'Open the order to check the latest status for this transaction.'
              : 'Waiting for the simulated bank to respond.'}</p>
            {payment && <dl className="checkout-reference"><dt>Payment ID</dt><dd>{payment.id}</dd>{payment.bankReference && <><dt>Bank reference</dt><dd>{payment.bankReference}</dd></>}</dl>}
            {step === 'unconfirmed' && <button className="button button-outline" disabled={submitting} onClick={sendAttempt}>Retry payment request</button>}
            {step !== 'pending' && <button className="button button-primary" disabled={submitting} onClick={onViewOrder ?? onClose}>{onViewOrder ? 'View order' : 'Done'}</button>}
          </div>
        )}
      </div>
    </dialog>
  );
}
