import React, { useEffect, useState } from 'react';
import { RefreshCw, Search, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { getApiErrorMessage, paymentsApi } from '../services/api';
import type { Payment } from '../types';
import { RefundModal } from '../components/RefundModal';
import { getStatusBadgeClass } from '../utils/statusBadge';
import { useToast } from '../components/Toast';
import { PaymentDetails } from '../components/PaymentDetails';
import { formatMoney, formatStatus, formatTimestamp, paymentMethodLabel } from '../utils/format';

const ITEMS_PER_PAGE = 8;

export const Payments: React.FC<{ onOpenOrder: (id: string) => void }> = ({ onOpenOrder }) => {
  const { showToast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);
  const [page, setPage] = useState(1);

  const fetchPayments = async () => {
    setLoading(true);
    setListError('');
    try {
      const data = await paymentsApi.list();
      setPayments(data);
    } catch (err) {
      setListError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);


  const handleCapture = async (paymentId: string) => {
    try {
      const result = await paymentsApi.capture(paymentId);
      showToast('Payment status: ' + formatStatus(result.status), result.status === 'CAPTURED' ? 'success' : 'info');
      fetchPayments();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to capture payment', 'error');
    }
  };

  const filteredPayments = payments.filter((p) => {
    const matchesSearch =
      p.id.toLowerCase().includes(search.toLowerCase()) ||
      p.orderId.toLowerCase().includes(search.toLowerCase()) ||
      p.method.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const matchesMethod = methodFilter === 'ALL' || p.method === methodFilter;

    return matchesSearch && matchesStatus && matchesMethod;
  });

  const totalPages = Math.ceil(filteredPayments.length / ITEMS_PER_PAGE) || 1;
  const paginatedPayments = filteredPayments.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="page-heading">
        <div>
          <h1>Payments</h1>
          <p className="text-xs text-muted mt-0.5">
            Monitor, capture, and process refunds for customer payments.
          </p>
        </div>

        <button
          onClick={fetchPayments}
          disabled={loading}
          className="button button-outline"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-subtle absolute left-4 top-3.5" />
          <input
            type="text"
            aria-label="Search payments"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by Payment ID or Order ID..."
            className="w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-3 text-xs text-ink focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="relative">
          <select
            aria-label="Payment status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-xs text-ink focus:border-blue-500 focus:outline-none appearance-none cursor-pointer"
          >
            <option value="ALL">All statuses</option>
            {['CREATED', 'INITIATED', 'AUTHORIZING', 'AUTHORIZED', 'CAPTURING', 'CAPTURED', 'SETTLED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'FAILED', 'CANCELLED', 'AUTH_EXPIRED'].map((status) => (
              <option key={status} value={status}>{formatStatus(status)}</option>
            ))}
          </select>
        </div>

        <div className="relative">
          <select
            aria-label="Payment method"
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value);
              setPage(1);
            }}
            className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-xs text-ink focus:border-blue-500 focus:outline-none appearance-none cursor-pointer"
          >
            <option value="ALL">All methods</option>
            {Object.entries(paymentMethodLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="panel overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto">
          <table className="min-w-[760px] w-full text-left text-xs text-muted">
            <thead className="bg-soft/80 text-muted font-semibold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="py-3.5 px-4">Payment ID</th>
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono">
              {loading || listError || paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-subtle font-sans">
                    {loading ? 'Loading payments…' : listError || (payments.length ? 'No payments match your filters.' : 'No payments yet. Create one in the checkout simulator.')}
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-soft/40 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-ink">{payment.id.slice(0, 16)}...</td>
                    <td className="py-3.5 px-4 text-muted">{payment.orderId.slice(0, 12)}...</td>
                    <td className="py-3.5 px-4 font-sans text-muted">{paymentMethodLabel[payment.method]}</td>
                    <td className="py-3.5 px-4 text-emerald-400 font-bold">
                      {formatMoney(payment.amount.amountUnits, payment.amount.currency)}
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <span
                        className={`px-2.5 py-1 rounded-md text-[0.75rem] font-bold ${getStatusBadgeClass(payment.status)}`}
                      >
                        {formatStatus(payment.status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-subtle font-sans">
                      {formatTimestamp(payment.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-sans space-x-2">
                      <button
                        onClick={() => setSelectedPayment(payment)}
                        className="p-1.5 rounded-lg bg-tint hover:bg-line text-muted"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {payment.status === 'AUTHORIZED' && (
                        <button
                          onClick={() => handleCapture(payment.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/30 text-xs font-semibold"
                        >
                          Capture
                        </button>
                      )}

                      {(payment.status === 'CAPTURED' || payment.status === 'SETTLED' || payment.status === 'PARTIALLY_REFUNDED') && (
                        <button
                          onClick={() => setRefundTarget(payment)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-400 border border-indigo-500/30 text-xs font-semibold"
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredPayments.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 border-t border-line text-xs text-muted font-sans">
            <span>
              Page <strong className="text-ink">{page}</strong> of{' '}
              <strong className="text-ink">{totalPages}</strong> ({filteredPayments.length} matching payments)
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

      {selectedPayment && <PaymentDetails key={selectedPayment.id} payment={selectedPayment} onOpenOrder={onOpenOrder} onClose={() => setSelectedPayment(null)} />}
      {refundTarget && (
        <RefundModal key={refundTarget.id} payment={refundTarget} onClose={() => setRefundTarget(null)} onRefundCreated={fetchPayments} />
      )}
    </div>
  );
};
