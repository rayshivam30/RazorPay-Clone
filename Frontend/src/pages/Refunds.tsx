import React, { useEffect, useState } from 'react';
import { RotateCcw, RefreshCw, Search, Eye, Plus, IndianRupee, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { paymentsApi, refundsApi, getApiErrorMessage } from '../services/api';
import type { Payment, Refund } from '../types';
import { getStatusBadgeClass } from '../utils/statusBadge';
import { useToast } from '../components/Toast';
import { formatAmount, formatStatus, formatTimestamp } from '../utils/format';
import { RecordDialog } from '../components/RecordDialog';
import { RefundModal } from '../components/RefundModal';
import { PaymentDetails } from '../components/PaymentDetails';

const ITEMS_PER_PAGE = 8;

function RefundRecord({ id, onClose, onOpenOrder }: { id: string; onClose: () => void; onOpenOrder: (id: string) => void }) {
  const [refund, setRefund] = useState<Refund | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState('');
  const [loadingPayment, setLoadingPayment] = useState(false);
  useEffect(() => {
    let current = true;
    refundsApi.getById(id).then((data) => { if (current) setRefund(data); })
      .catch((err: unknown) => { if (current) setError(getApiErrorMessage(err)); });
    return () => { current = false; };
  }, [id]);
  async function openPayment(paymentId: string) {
    setLoadingPayment(true);
    setError('');
    try { setPayment(await paymentsApi.getById(paymentId)); }
    catch (err) { setError(getApiErrorMessage(err)); }
    finally { setLoadingPayment(false); }
  }
  if (payment) return <PaymentDetails payment={payment} onOpenOrder={onOpenOrder} onClose={() => setPayment(null)} />;
  return <RecordDialog title="Refund details" onClose={onClose}>
    {error && <p role="alert" className="form-error">{error}</p>}
    {refund ? <>
      <div className="record-summary"><strong>{formatAmount(refund.amount)}</strong><span className={'status-pill ' + getStatusBadgeClass(refund.status)}>{formatStatus(refund.status)}</span></div>
      <dl className="record-fields">
        <dt>Refund ID</dt><dd><code>{refund.id}</code></dd>
        <dt>Payment ID</dt><dd><button className="record-link" disabled={loadingPayment} onClick={() => openPayment(refund.paymentId)}><code>{refund.paymentId}</code></button></dd>
        <dt>Reason</dt><dd>{refund.reason || '—'}</dd>
        <dt>Bank reference</dt><dd>{refund.bankReference || '—'}</dd>
        <dt>Created</dt><dd>{formatTimestamp(refund.createdAt)}</dd>
        <dt>Processed</dt><dd>{formatTimestamp(refund.processedAt)}</dd>
      </dl>
    </> : !error && <p role="status">Loading refund…</p>}
  </RecordDialog>;
}

export const Refunds: React.FC<{ onOpenOrder: (id: string) => void }> = ({ onOpenOrder }) => {
  const { showToast } = useToast();
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRefund, setSelectedRefund] = useState<Refund | null>(null);
  const [page, setPage] = useState(1);

  // Manual Refund Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inputPaymentId, setInputPaymentId] = useState('');
  const [target, setTarget] = useState<Payment | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRefunds = async () => {
    setLoading(true);
    setListError('');
    try {
      const data = await refundsApi.listAll();
      setRefunds(data);
    } catch (err) {
      setListError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, []);


  const findPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    setProcessing(true);
    setError(null);
    try {
      const payment = await paymentsApi.getById(inputPaymentId.trim());
      if (!['CAPTURED', 'SETTLED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
        setError('This payment cannot be refunded in its current state (' + formatStatus(payment.status) + ').');
        return;
      }
      setTarget(payment);
      setIsModalOpen(false);
      setInputPaymentId('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  // Metrics
  const processedInr = refunds.filter(({ status, amount }) => status === 'PROCESSED' && amount.currency === 'INR');
  const totalRefundedUnits = processedInr.reduce((acc, refund) => acc + refund.amount.amountUnits, 0);
  const avgRefundUnits = processedInr.length > 0 ? Math.round(totalRefundedUnits / processedInr.length) : 0;

  const filteredRefunds = refunds.filter((r) => {
    const matchesSearch =
      r.id.toLowerCase().includes(search.toLowerCase()) ||
      r.paymentId.toLowerCase().includes(search.toLowerCase()) ||
      (r.reason && r.reason.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || (r.status) === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filteredRefunds.length / ITEMS_PER_PAGE) || 1;
  const paginatedRefunds = filteredRefunds.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Bar */}
      <div className="page-heading">
        <div>
          <h1>Refunds</h1>
          <p className="text-xs text-muted mt-0.5">
            Issue full or partial refunds and review the refund history.
          </p>
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <button
            onClick={fetchRefunds}
            disabled={loading}
            aria-label="Refresh" className="button button-outline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => { setError(null); setIsModalOpen(true); }}
            className="button button-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Issue refund</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="panel p-5">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Total Refund Volume</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-ink">
            {loading || listError ? '—' : '₹' + totalRefundedUnits.toLocaleString('en-IN')}
          </div>
          <p className="text-[0.8125rem] text-subtle mt-1">Processed refunds in INR</p>
        </div>

        <div className="panel p-5">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Total Refunds Count</span>
            <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-ink">
            {loading || listError ? '—' : refunds.length}
          </div>
          <p className="text-[0.8125rem] text-subtle mt-1">Full & partial refund requests</p>
        </div>

        <div className="panel p-5">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Average Refund Size</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-ink">
            {loading || listError ? '—' : '₹' + avgRefundUnits.toLocaleString('en-IN')}
          </div>
          <p className="text-[0.8125rem] text-subtle mt-1">Per processed INR refund</p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-subtle absolute left-4 top-3.5" />
          <input
            type="text"
            aria-label="Search refunds"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Refund ID, Payment ID or Reason..."
            className="w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-3 text-xs text-ink focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="relative">
          <select
            aria-label="Refund status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-xs text-ink focus:border-blue-500 focus:outline-none appearance-none cursor-pointer"
          >
            <option value="ALL">All Refund Statuses</option>
            <option value="PROCESSED">PROCESSED</option>
            <option value="PENDING">PENDING</option>
            <option value="FAILED">FAILED</option>
          </select>
        </div>
      </div>

      {/* Refunds Table */}
      <div className="panel overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto">
          <table className="min-w-[760px] w-full text-left text-xs text-muted">
            <thead className="bg-soft/80 text-muted font-semibold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="py-3.5 px-4">Refund ID</th>
                <th className="py-3.5 px-4">Payment ID</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono">
              {loading || listError || paginatedRefunds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-subtle font-sans">
                    {loading ? 'Loading refunds…' : listError || (refunds.length ? 'No refunds match your filters.' : 'No refunds yet.')}
                  </td>
                </tr>
              ) : (
                paginatedRefunds.map((refund) => (
                  <tr key={refund.id} className="hover:bg-soft/40 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-ink">{refund.id.slice(0, 16)}...</td>
                    <td className="py-3.5 px-4 text-muted">{refund.paymentId.slice(0, 16)}...</td>
                    <td className="py-3.5 px-4 text-indigo-400 font-bold">
                      {formatAmount(refund.amount)}
                    </td>
                    <td className="py-3.5 px-4 font-sans text-muted">{refund.reason || 'N/A'}</td>
                    <td className="py-3.5 px-4 font-sans font-sans">
                      <span className={`px-2.5 py-1 rounded-md text-[0.75rem] font-bold ${getStatusBadgeClass(refund.status)}`}>
                        {formatStatus(refund.status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-subtle font-sans">
                      {formatTimestamp(refund.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-sans">
                      <button
                        onClick={() => setSelectedRefund(refund)}
                        className="p-1.5 rounded-lg bg-tint hover:bg-line text-muted"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredRefunds.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 border-t border-line text-xs text-muted font-sans">
            <span>
              Page <strong className="text-ink">{page}</strong> of{' '}
              <strong className="text-ink">{totalPages}</strong> ({filteredRefunds.length} total refunds)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="px-3 py-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                className="px-3 py-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedRefund && <RefundRecord key={selectedRefund.id} id={selectedRefund.id} onClose={() => setSelectedRefund(null)} onOpenOrder={onOpenOrder} />}

      {isModalOpen && (
        <RecordDialog title="Find a payment to refund" onClose={() => { if (!processing) setIsModalOpen(false); }}>
          <form onSubmit={findPayment} className="auth-form mt-0!">
            <label>Payment ID<input name="paymentId" value={inputPaymentId} onChange={(event) => setInputPaymentId(event.target.value)} required /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary" disabled={processing}>{processing ? 'Looking up payment…' : 'Review refundable amount'}</button>
          </form>
        </RecordDialog>
      )}
      {target && <RefundModal key={target.id} payment={target} onClose={() => setTarget(null)} onRefundCreated={() => { showToast('Refund issued.', 'success'); fetchRefunds(); }} />}
    </div>
  );
};
