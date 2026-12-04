import { useState } from 'react';
import { Activity, Building2, Check, Code2, Copy, CreditCard, KeyRound, ReceiptText, Play, RotateCcw, ShieldCheck, Smartphone } from 'lucide-react';
import { Brand } from '../components/Brand';
import type { PaymentMethod } from '../types';

interface LandingPageProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
  onOpenCheckoutDemo: (method: PaymentMethod) => void;
}

const methods = [
  { id: 'CARD', label: 'Card', icon: CreditCard, detail: 'Pay with a sample card number' },
  { id: 'UPI', label: 'UPI', icon: Smartphone, detail: 'Pay with a test UPI address' },
  { id: 'NETBANKING', label: 'NetBanking', icon: Building2, detail: 'Choose a bank and simulate authorization' },
] as const;

const capabilities = [
  { title: 'Orders, payments & refunds', description: 'Follow a receipt through bank attempts, capture, and a full or partial refund.', icon: RotateCcw },
  { title: 'Settlements & webhooks', description: 'Reconcile payouts and inspect delivery attempts for gateway events.', icon: Activity },
  { title: 'Card vault', description: 'Tokenize a test card and reuse it in checkout with its masked details.', icon: ShieldCheck },
  { title: 'API keys', description: 'Create, rotate, and revoke the credentials used to authenticate gateway requests.', icon: KeyRound },
];

const apiOrigin = (import.meta.env.PUBLIC_API_BASE_URL?.trim() || 'http://localhost:8080')
  .replace(/\/+$/, '').replace(/\/v1$/, '');
const orderExample = [
  'curl -X POST ' + apiOrigin + '/v1/orders',
  '  -u "KEY_ID:KEY_SECRET"',
  '  -H "Content-Type: application/json"',
  '  -d \'{"amount":{"amountUnits":1500,"currency":"INR"},"receipt":"sandbox-order"}\'',
].join(' \\\n');

export function LandingPage({ onSignIn, onCreateAccount, onOpenCheckoutDemo }: LandingPageProps) {
  const [method, setMethod] = useState<PaymentMethod>('CARD');
  const [copyStatus, setCopyStatus] = useState('');
  const detail = methods.find((item) => item.id === method)?.detail;

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(orderExample);
      setCopyStatus('Copied');
    } catch {
      setCopyStatus('Select the code to copy it.');
    }
  }

  return (
    <div className="public-page" id="top">
      <header className="public-header">
        <div className="public-container public-nav">
          <a className="brand-link" href="#top" aria-label="GatewayLab home"><Brand /></a>
          <nav className="public-links" aria-label="Main navigation">
            <a href="#checkout">Checkout</a>
            <a href="#workspace">Workspace</a>
            <a href="#api">API</a>
          </nav>
          <button className="button button-outline" onClick={onSignIn}>Sign in</button>
        </div>
      </header>

      <main>
        <section className="hero public-container" id="checkout">
          <div className="hero-copy">
            <h1>Payment gateway<br /><span>sandbox.</span></h1>
            <p>Try a checkout with Card, UPI, or NetBanking. Open a merchant workspace to follow an order from its first payment attempt through refunds and settlement.</p>
            <div className="button-row hero-actions">
              <button className="button button-primary" onClick={onCreateAccount}>Create workspace</button>
            </div>
          </div>

          <div className="checkout-stage">
            <div className="preview-window">
              <div className="preview-bar"><ReceiptText size={18} /> Sample checkout</div>
              <div className="preview-body">
                <div className="preview-summary">
                  <div><p>Order total</p><strong>₹1,500.00</strong></div>
                  <span>INR</span>
                </div>
                <div className="preview-methods" aria-label="Preview payment method">
                  {methods.map(({ id, label, icon: Icon }) => (
                    <button key={id} type="button" aria-pressed={method === id} onClick={() => setMethod(id)}>
                      <Icon size={19} /><span>{label}</span>
                    </button>
                  ))}
                </div>
                <p className="preview-detail" aria-live="polite">{detail}</p>
                <button className="button button-primary preview-action" onClick={() => onOpenCheckoutDemo(method)}>
                  <Play size={15} /> Try checkout
                </button>
              </div>
            </div>
            <div className="stage-caption"><ShieldCheck size={15} /> Local demo · No account required</div>
          </div>
        </section>

        <section className="workspace-section" id="workspace">
          <div className="public-container">
            <h2>Merchant workspace</h2>
            <div className="capability-grid">
              {capabilities.map(({ title, description, icon: Icon }) => (
                <article key={title} className="capability">
                  <span className="icon-tile"><Icon size={21} /></span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="public-container api-section" id="api">
          <div>
            <span className="icon-tile"><Code2 size={21} /></span>
            <h2>Create an order via API</h2>
            <p className="section-description">Generate an API key in the workspace and send a request to the gateway’s REST API.</p>
          </div>
          <div className="code-window">
            <div className="code-header"><span>POST /v1/orders</span><button className="button code-copy" onClick={copyExample}>{copyStatus === 'Copied' ? <Check size={15} /> : <Copy size={15} />}{copyStatus === 'Copied' ? 'Copied' : 'Copy'}</button></div>
            <pre tabIndex={0}><code>{orderExample}</code></pre>
            <span className={copyStatus === 'Copied' ? 'sr-only' : 'copy-feedback'} role="status">{copyStatus}</span>
          </div>
        </section>
      </main>
      <footer className="public-footer"><div className="public-container"><Brand /><span>Independent payment gateway project</span></div></footer>
    </div>
  );
}
