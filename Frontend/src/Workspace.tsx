import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { CreditCard, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './components/Toast';
import { Sidebar, type NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardOverview } from './pages/DashboardOverview';
import { getApiErrorMessage, ordersApi } from './services/api';

const Payments = lazy(() => import('./pages/Payments').then((module) => ({ default: module.Payments })));
const Orders = lazy(() => import('./pages/Orders').then((module) => ({ default: module.Orders })));
const Refunds = lazy(() => import('./pages/Refunds').then((module) => ({ default: module.Refunds })));
const ApiKeys = lazy(() => import('./pages/ApiKeys').then((module) => ({ default: module.ApiKeys })));
const Operations = lazy(() => import('./pages/Operations').then((module) => ({ default: module.Operations })));
const Vault = lazy(() => import('./pages/Vault').then((module) => ({ default: module.Vault })));
const CheckoutModal = lazy(() => import('./components/CheckoutModal').then((module) => ({ default: module.CheckoutModal })));

const titles: Record<NavTab, string> = {
  overview: 'Overview', orders: 'Orders', checkout: 'Checkout simulator', payments: 'Payments',
  refunds: 'Refunds', apikeys: 'API keys', operations: 'Operations', vault: 'Card vault',
};

type Checkout = { amount: number; orderId: string; currency: string };

function MerchantWorkspace() {
  const { apiKeyId, apiKeySecret } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderRevision, setOrderRevision] = useState(0);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const hasKey = Boolean(apiKeyId && apiKeySecret);

  useEffect(() => {
    if (!navigationOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavigationOpen(false);
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [navigationOpen]);

  async function startCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creatingOrder) return;
    const amount = Number(new FormData(event.currentTarget).get('amount'));
    setCreatingOrder(true);
    try {
      const order = await ordersApi.create({
        amount: { amountUnits: amount, currency: 'INR' },
        receipt: 'sandbox_' + crypto.randomUUID(),
        notes: { demo: 'Checkout Simulator' },
      });
      setCheckout({ amount: order.amount.amountUnits, currency: order.amount.currency, orderId: order.id });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCreatingOrder(false);
    }
  }

  function navigate(tab: NavTab) {
    setActiveTab(tab);
    setNavigationOpen(false);
    window.scrollTo({ top: 0 });
  }

  function openOrder(id: string) {
    setOrderId(id);
    navigate('orders');
  }

  function closeCheckout() {
    setCheckout(null);
    if (activeTab === 'orders') setOrderRevision((revision) => revision + 1);
  }

  const needsKey = ['orders', 'checkout', 'payments', 'refunds', 'operations'].includes(activeTab) && !hasKey;

  return (
    <div className="workspace-shell">
      <a className="skip-link" href="#workspace-main">Skip to content</a>
      <Sidebar activeTab={activeTab} setActiveTab={(tab) => { if (tab === 'orders') setOrderId(null); navigate(tab); }} isOpen={navigationOpen} onClose={() => setNavigationOpen(false)} />
      <div className="workspace-body">
        <Header title={titles[activeTab]} navigationOpen={navigationOpen} onOpenNavigation={() => setNavigationOpen(true)} onOpenKeys={() => navigate('apikeys')} />
        <main id="workspace-main" className="workspace-main" tabIndex={-1}>
          <Suspense fallback={<p className="text-muted" role="status">Loading {titles[activeTab].toLowerCase()}…</p>}>
            {activeTab === 'overview' && <DashboardOverview onNavigateTab={navigate} />}
            {needsKey && (
              <>
                <div className="page-heading"><h1>{titles[activeTab]}</h1></div>
                <section className="panel empty-state">
                  <span className="icon-tile"><KeyRound size={23} /></span>
                  <h2>Connect an API key</h2>
                  <p>Generate a test key to access {titles[activeTab].toLowerCase()}.</p>
                  <button className="button button-primary" onClick={() => navigate('apikeys')}>Manage API keys</button>
                </section>
              </>
            )}
            {!needsKey && activeTab === 'checkout' && (
              <>
                <div className="page-heading"><div><h1>Checkout simulator</h1><p>Create a test order and run it through the gateway.</p></div></div>
                <section className="panel checkout-setup">
                  <span className="icon-tile"><CreditCard size={23} /></span>
                  <h2>New test order</h2>
                  <p>Choose an amount, then pay with Card, UPI, or NetBanking using test details.</p>
                  <form onSubmit={startCheckout}>
                    <label>Order amount (INR)<input name="amount" type="number" min="1" max="2147483647" step="1" defaultValue={1500} required /></label>
                    <button className="button button-primary" disabled={creatingOrder}>{creatingOrder && <Loader2 size={17} className="animate-spin" />} Open checkout</button>
                  </form>
                </section>
              </>
            )}
            {!needsKey && activeTab === 'orders' && <Orders key={apiKeyId} orderId={orderId} onSelect={setOrderId} revision={orderRevision}
              onCheckout={(order) => setCheckout({ orderId: order.id, amount: order.amount.amountUnits, currency: order.amount.currency })} />}
            {!needsKey && activeTab === 'payments' && <Payments onOpenOrder={openOrder} />}
            {!needsKey && activeTab === 'refunds' && <Refunds onOpenOrder={openOrder} />}
            {!needsKey && activeTab === 'operations' && <Operations />}
            {activeTab === 'apikeys' && <ApiKeys />}
            {activeTab === 'vault' && <Vault hasKey={hasKey} onOpenKeys={() => navigate('apikeys')} />}
          </Suspense>
        </main>
      </div>
      {checkout && <Suspense fallback={<p className="loading-overlay" role="status">Opening checkout…</p>}>
        <CheckoutModal checkout={checkout} onClose={closeCheckout} onViewOrder={() => {
          closeCheckout();
          openOrder(checkout.orderId);
        }} />
      </Suspense>}
    </div>
  );
}

export default function Workspace() {
  return <ToastProvider><MerchantWorkspace /></ToastProvider>;
}
