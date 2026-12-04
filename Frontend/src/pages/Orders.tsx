import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CreditCard, Plus, ReceiptText, RefreshCw, Search } from 'lucide-react';
import { PaymentDetails } from '../components/PaymentDetails';
import { RecordDialog } from '../components/RecordDialog';
import { RefundModal } from '../components/RefundModal';
import { getApiErrorMessage, ordersApi } from '../services/api';
import type { Order, Payment } from '../types';
import { formatAmount, formatStatus, formatTimestamp, paymentMethodLabel } from '../utils/format';
import { getStatusBadgeClass } from '../utils/statusBadge';

interface OrdersProps {
  orderId: string | null;
  onSelect: (id: string | null) => void;
  onCheckout: (order: Order) => void;
  revision: number;
}

function Status({ value }: { value: string }) {
  return <span className={'status-pill ' + getStatusBadgeClass(value)}>{formatStatus(value)}</span>;
}

function CreateOrder({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const receipt = String(data.get('receipt') || '').trim();
    const note = String(data.get('note') || '').trim();
    setError('');
    setBusy(true);
    try {
      const order = await ordersApi.create({
        amount: { amountUnits: Number(data.get('amount')), currency: 'INR' },
        receipt: receipt || undefined, notes: note ? { description: note } : undefined,
      });
      onCreated(order.id);
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { setBusy(false); }
  }
  return (
    <RecordDialog title="Create order" onClose={() => { if (!busy) onClose(); }}>
      <form className="auth-form mt-0!" onSubmit={create}>
        <label>Amount (INR)<input name="amount" type="number" min="1" max="2147483647" step="1" required autoFocus /></label>
        <label>Receipt reference <span>Optional · unique to your business</span><input name="receipt" maxLength={100} placeholder="e.g. INV-1042" /></label>
        <label>Order note <span>Optional</span><input name="note" placeholder="What is this payment for?" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={busy}>{busy ? 'Creating order…' : 'Create order'}</button>
      </form>
    </RecordDialog>
  );
}

function OrderDetail({ id, revision, onBack, onCheckout }: {
  id: string; revision: number; onBack: () => void; onCheckout: (order: Order) => void;
}) {
  const [record, setRecord] = useState<{ order: Order; payments: Payment[] } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [refund, setRefund] = useState<Payment | null>(null);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    Promise.all([ordersApi.getById(id), ordersApi.listPayments(id)]).then(([order, payments]) => {
      if (current) setRecord({ order, payments });
    }).catch((err: unknown) => { if (current) setError(getApiErrorMessage(err)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, revision, refresh]);

  async function cancelOrder() {
    if (cancelling) return;
    setCancelling(true);
    setCancelError('');
    try {
      const updated = await ordersApi.cancel(id);
      setRecord((previous) => previous && { ...previous, order: updated });
      setConfirmCancel(false);
      setRefresh((value) => value + 1);
    } catch (err) { setCancelError(getApiErrorMessage(err)); }
    finally { setCancelling(false); }
  }
  const order = record?.order;
  const payments = record?.payments ?? [];
  const paymentInProgress = payments.some(({status}) => ['CREATED', 'INITIATED', 'AUTHORIZING', 'AUTHORIZED', 'CAPTURING'].includes(status));
  const open = order?.status === 'CREATED' || order?.status === 'ATTEMPTED';
  const notes = Object.entries(order?.notes ?? {});
  return (
    <div className="dashboard-flow">
      <button className="order-back text-button" onClick={onBack}><ArrowLeft size={15} /> All orders</button>
      <div className="page-heading"><div><h1>Order details</h1><p>{order?.receipt || id}</p></div>
        <button className="button button-outline" disabled={loading} onClick={() => setRefresh((v) => v + 1)}><RefreshCw size={16} /> Refresh</button>
      </div>
      {error ? <p role="alert" className="form-error">{error}</p> : !order ? <p role="status">Loading order…</p> : <>
        <section className="panel order-summary">
          <div className="order-balance"><span className="icon-tile"><ReceiptText size={22} /></span><div><p>Order amount</p><strong>{formatAmount(order.amount)}</strong></div><Status value={order.status} /></div>
          <dl className="order-facts">
            <div><dt>Order ID</dt><dd><code>{order.id}</code></dd></div>
            <div><dt>Receipt reference</dt><dd>{order.receipt || '—'}</dd></div>
            <div><dt>Created</dt><dd>{formatTimestamp(order.createdAt)}</dd></div>
            <div><dt>Expires</dt><dd>{formatTimestamp(order.expiresAt)}</dd></div>
            {notes.map(([key, value]) => <div key={key}><dt>{key === 'description' ? 'Order note' : key}</dt><dd>{typeof value === 'string' ? value : JSON.stringify(value)}</dd></div>)}
          </dl>
          {open && <div className="order-actions">{paymentInProgress ? <p role="status">A payment is in progress. Refresh for the latest bank response.</p> : <>
            <button className="button button-primary" disabled={loading} onClick={() => onCheckout(order)}><CreditCard size={17} /> Open checkout</button>
            <button className="text-button" disabled={loading} onClick={() => { setCancelError(''); setConfirmCancel(true); }}>Cancel order</button>
          </>}</div>}
        </section>
        <section className="panel">
          <div className="panel-heading"><h2>Payment attempts <span className="order-count">{payments.length}</span></h2></div>
          {payments.length === 0 ? <p className="order-empty">Payment attempts will appear here once checkout starts.</p> :
            <ul className="attempt-list">{payments.map((item) => <li key={item.id}><button onClick={() => setPayment(item)}>
              <span><strong>{paymentMethodLabel[item.method]}</strong><small>{formatTimestamp(item.createdAt)}</small></span>
              <Status value={item.status} /><ArrowRight size={16} aria-hidden="true" />
            </button></li>)}</ul>}
        </section>
      </>}
      {confirmCancel && <RecordDialog title="Cancel this order?" onClose={() => { if (!cancelling) setConfirmCancel(false); }}>
        <p>Checkout will close for {order?.receipt || id}. Its payment history will remain available.</p>
        {cancelError && <p className="form-error" role="alert">{cancelError}</p>}
        <div className="button-row"><button className="button button-outline" disabled={cancelling} onClick={() => setConfirmCancel(false)}>Keep order</button>
          <button className="button button-danger" disabled={cancelling} onClick={cancelOrder}>{cancelling ? 'Cancelling…' : 'Cancel order'}</button></div>
      </RecordDialog>}
      {payment && <PaymentDetails payment={payment} onClose={() => setPayment(null)} onRefund={() => { setRefund(payment); setPayment(null); }} />}
      {refund && <RefundModal payment={refund} onClose={() => setRefund(null)} onRefundCreated={() => setRefresh((v) => v + 1)} />}
    </div>
  );
}

function OrderList({ onSelect }: { onSelect: (id: string) => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    ordersApi.list().then((data) => { if (current) setOrders(data); })
      .catch((err: unknown) => { if (current) setError(getApiErrorMessage(err)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [refresh]);
  const search = query.trim().toLowerCase();
  const filtered = orders.filter((order) => (!status || order.status === status) &&
    (order.id.toLowerCase().includes(search) || order.receipt?.toLowerCase().includes(search)));
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pages);
  return <div className="dashboard-flow">
    <div className="page-heading"><div><h1>Orders</h1><p>Track each receipt from checkout to payment.</p></div><div className="button-row">
      <button className="button button-outline" aria-label="Refresh orders" disabled={loading} onClick={() => setRefresh((v) => v + 1)}><RefreshCw size={16} /></button>
      <button className="button button-primary" onClick={() => setCreating(true)}><Plus size={17} /> Create order</button></div>
    </div>
    <section className="panel order-register"><div className="order-filters">
      <label><Search size={16} /><input aria-label="Search orders" placeholder="Search by receipt or order ID" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} /></label>
      <select aria-label="Order status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['CREATED','ATTEMPTED','PAID','CANCELLED','EXPIRED'].map((value) => <option key={value} value={value}>{formatStatus(value)}</option>)}</select>
    </div>
    {loading ? <p className="order-empty" role="status">Loading orders…</p> : error ? <p className="order-empty form-error" role="alert">{error}</p> : filtered.length === 0 ?
      <div className="empty-state"><span className="icon-tile"><ReceiptText size={24} /></span><h2>{orders.length ? 'No matching orders' : 'Create your first order'}</h2><p>{orders.length ? 'Try another receipt, order ID, or status.' : 'Set an amount and receipt reference, then open checkout.'}</p></div> :
      <><div className="overflow-x-auto"><table className="order-table"><thead><tr><th>Receipt / Order ID</th><th>Amount</th><th>Status</th><th>Attempts</th><th>Created</th><th><span className="sr-only">Details</span></th></tr></thead>
        <tbody>{filtered.slice((currentPage-1)*10, currentPage*10).map((order) => <tr key={order.id}>
          <td><button className="record-link" onClick={() => onSelect(order.id)}>{order.receipt || order.id}</button>{order.receipt && <small>{order.id}</small>}</td>
          <td>{formatAmount(order.amount)}</td><td><Status value={order.status} /></td><td>{order.attempts}</td><td>{formatTimestamp(order.createdAt)}</td>
          <td><button className="icon-button" aria-label={'View order ' + (order.receipt || order.id)} onClick={() => onSelect(order.id)}><ArrowRight size={17} /></button></td>
        </tr>)}</tbody></table></div>
        {pages > 1 && <div className="order-pagination"><span>Page {currentPage} of {pages}</span><button className="text-button" disabled={currentPage === 1} onClick={() => setPage(currentPage-1)}>Previous</button><button className="text-button" disabled={currentPage === pages} onClick={() => setPage(currentPage+1)}>Next</button></div>}
      </>}
    </section>
    {creating && <CreateOrder onClose={() => setCreating(false)} onCreated={onSelect} />}
  </div>;
}

export function Orders({ orderId, onSelect, revision, onCheckout }: OrdersProps) {
  return orderId ? <OrderDetail key={orderId} id={orderId} revision={revision} onBack={() => onSelect(null)} onCheckout={onCheckout} /> : <OrderList onSelect={onSelect} />;
}
