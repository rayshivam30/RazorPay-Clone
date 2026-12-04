import { useEffect, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, CreditCard, IndianRupee, KeyRound, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage, paymentsApi } from '../services/api';
import type { PaymentOverview } from '../types';
import type { NavTab } from '../components/Sidebar';
import { getStatusBadgeClass } from '../utils/statusBadge';
import { formatMoney, formatStatus, paymentMethodLabel } from '../utils/format';

const dateLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dayLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function VolumeChart({ days, endDate }: { days: PaymentOverview['dailyVolume']; endDate: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const amounts = new Map(days.map(({ day, total }) => [day, total]));
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(endDate + 'T12:00:00');
    date.setDate(date.getDate() - 6 + index);
    const day = dateKey(date);
    return { day, label: dayLabel.format(date), date: dateLabel.format(date), total: amounts.get(day) ?? 0 };
  });
  const largest = Math.max(...week.map(({ total }) => total), 1);
  const active = week.find(({ day }) => day === selected) ?? week[6];
  return <figure className="volume-chart" aria-label="Daily captured volume in INR">
    <figcaption aria-live="polite">{active.date} · <strong>{formatMoney(active.total)}</strong></figcaption>
    <ol>{week.map((entry) => <li key={entry.day}><button type="button"
      aria-label={entry.date + ', ' + formatMoney(entry.total)} aria-pressed={entry.day === active.day}
      onFocus={() => setSelected(entry.day)} onPointerEnter={() => setSelected(entry.day)} onClick={() => setSelected(entry.day)}>
      <span className="volume-track" aria-hidden="true"><span className="volume-fill" style={{ height: (entry.total / largest * 100) + '%' }} /></span>
      {entry.label}
    </button></li>)}</ol>
  </figure>;
}

export function DashboardOverview({ onNavigateTab }: { onNavigateTab: (tab: NavTab) => void }) {
  const { merchant, apiKeyId, apiKeySecret } = useAuth();
  const hasKey = Boolean(apiKeyId && apiKeySecret);
  const [report, setReport] = useState<(PaymentOverview & { endDate: string }) | null>(null);
  const [loading, setLoading] = useState(hasKey);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!hasKey) return;
    const request = new AbortController();
    const endDate = dateKey(new Date());
    setLoading(true);
    setError('');
    paymentsApi.overview(endDate, request.signal).then((data) => {
      if (!request.signal.aborted) setReport({ ...data, endDate });
    }).catch((err: unknown) => {
      if (!request.signal.aborted) setError(getApiErrorMessage(err));
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => request.abort();
  }, [hasKey, apiKeyId, refresh]);

  const latest = report?.recentPayments ?? [];
  const totals = report?.totals;
  const metrics = [
    { label: 'Captured volume', value: formatMoney(totals?.capturedInr ?? 0), context: 'All-time · INR', icon: IndianRupee },
    { label: 'Payment attempts', value: totals?.attempts.toLocaleString('en-IN'), context: 'All-time', icon: ArrowLeftRight },
    { label: 'Captured payments', value: totals?.capturedPayments.toLocaleString('en-IN'), context: 'All-time', icon: CheckCircle2 },
    { label: 'Refunded payments', value: totals?.refundedPayments.toLocaleString('en-IN'), context: 'Full and partial · All-time', icon: RotateCcw },
  ];

  if (!hasKey) {
    return (
      <div className="dashboard-flow">
        <div className="page-heading"><div><h1>Overview</h1><p>{merchant?.businessName || merchant?.name || 'Merchant workspace'}</p></div></div>
        <section className="panel first-payment">
          <span className="icon-tile"><KeyRound size={23} /></span>
          <h2>Run your first test payment</h2>
          <ol>
            <li>Generate a test API key for this workspace.</li>
            <li>Create an order with an amount and receipt reference.</li>
            <li>Open checkout and follow the payment attempts on the order.</li>
          </ol>
          <button className="button button-primary" onClick={() => onNavigateTab('apikeys')}>Set up API key</button>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard-flow">
      <div className="page-heading">
        <div><h1>Overview</h1><p>Payment activity for {merchant?.businessName || merchant?.name || 'your workspace'}.</p></div>
        <div className="button-row">
          <button className="button button-outline" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={16} className={loading ? 'animate-spin' : undefined} /> Refresh</button>
          <button className="button button-primary" onClick={() => onNavigateTab('checkout')}><Plus size={18} /> Test a payment</button>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="metric-grid" aria-busy={loading}>
        {metrics.map(({ label, value, context, icon: Icon }) => (
          <article className="panel metric" key={label}>
            <div><span>{label}</span><span className="icon-tile"><Icon size={17} /></span></div>
            <strong>{!loading && !error ? value : '—'}</strong>
            <small>{context}</small>
          </article>
        ))}
      </div>

      <section className="panel volume-panel">
        <div className="panel-heading"><div><h2>Payment volume</h2><p>Gross captured amount in INR</p></div><span className="panel-range">Last 7 days</span></div>
        {!loading && !error && report && report.dailyVolume.some(({ total }) => total > 0) ? (
          <VolumeChart days={report.dailyVolume} endDate={report.endDate} />
        ) : <div className="volume-empty">{loading ? 'Loading payment volume…' : error ? 'Payment volume is unavailable.' : 'No captured INR payments in the last 7 days.'}</div>}
      </section>

      <section className="panel recent-panel">
        <div className="panel-heading"><div><h2>Recent payments</h2><p>The latest attempts in this workspace</p></div><button className="button button-outline" onClick={() => onNavigateTab('payments')}>View payments</button></div>
        {latest.length > 0 && !error && (
          <div className="overflow-x-auto" tabIndex={0} aria-label="Recent payments table">
            <table className="workspace-table">
              <thead><tr><th>Payment ID</th><th>Method</th><th>Date</th><th>Status</th><th>Amount</th></tr></thead>
              <tbody>
                {latest.map((payment) => (
                  <tr key={payment.id}>
                    <td><code title={payment.id}>{payment.id.slice(0, 12)}…</code></td>
                    <td>{paymentMethodLabel[payment.method] || payment.method}</td>
                    <td>{payment.createdAt ? dateLabel.format(new Date(payment.createdAt)) : '—'}</td>
                    <td><span className={'status-pill ' + getStatusBadgeClass(payment.status)}>{formatStatus(payment.status)}</span></td>
                    <td>{formatMoney(payment.amount.amountUnits, payment.amount.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(latest.length === 0 || error) && <div className="recent-empty"><CreditCard size={20} />{loading ? 'Loading payments…' : error ? 'Recent payments are unavailable.' : 'No payments yet.'}</div>}
      </section>
    </div>
  );
}
