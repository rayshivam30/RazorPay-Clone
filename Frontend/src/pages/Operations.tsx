import React, { useEffect, useState } from 'react';
import { Activity, Play, RefreshCw, Layers, CheckCircle2, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { getApiErrorMessage, operationsApi } from '../services/api';
import type { WebhookEvent, Settlement } from '../types';
import { useToast } from '../components/Toast';
import { RecordDialog } from '../components/RecordDialog';
import { formatAmount, formatStatus, formatTimestamp } from '../utils/format';
import { getStatusBadgeClass } from '../utils/statusBadge';

const ITEMS_PER_PAGE = 5;

export const Operations: React.FC = () => {
  const { showToast } = useToast();
  const [webhooks, setWebhooks] = useState<WebhookEvent[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [webhookError, setWebhookError] = useState('');
  const [settlementError, setSettlementError] = useState('');
  const [triggering, setTriggering] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedWebhook, setSelectedWebhook] = useState<WebhookEvent | null>(null);
  const [selectedSettlement, setSelectedSettlement] = useState<Settlement | null>(null);

  // Settlement Sorting & Pagination
  const [settlementSort, setSettlementSort] = useState('LATEST_FIRST');
  const [settlementPage, setSettlementPage] = useState(1);

  // Webhook Filters & Pagination
  const [webhookStatusFilter, setWebhookStatusFilter] = useState('ALL');
  const [webhookPage, setWebhookPage] = useState(1);

  const fetchData = async () => {
    setLoading(true);
    const [events, payouts] = await Promise.allSettled([operationsApi.getWebhooks(), operationsApi.getSettlements()]);
    if (events.status === 'fulfilled') setWebhooks(events.value);
    if (payouts.status === 'fulfilled') setSettlements(payouts.value);
    setWebhookError(events.status === 'rejected' ? getApiErrorMessage(events.reason) : '');
    setSettlementError(payouts.status === 'rejected' ? getApiErrorMessage(payouts.reason) : '');
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);


  const handleTriggerSettlements = async () => {
    setTriggering(true);
    setMessage(null);
    try {
      const res = await operationsApi.triggerSettlement();
      const msg = res || 'Daily settlements processing triggered successfully!';
      setMessage(msg);
      showToast(msg, 'success');
      fetchData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Trigger failed', 'error');
    } finally {
      setTriggering(false);
    }
  };

  // Settlement Sorting
  const sortedSettlements = [...settlements].sort((a, b) => {
    const dateA = new Date(a.processedAt || a.createdAt || 0).getTime();
    const dateB = new Date(b.processedAt || b.createdAt || 0).getTime();
    const amountA = a.netAmount?.amountUnits ?? a.grossAmount?.amountUnits ?? 0;
    const amountB = b.netAmount?.amountUnits ?? b.grossAmount?.amountUnits ?? 0;

    if (settlementSort === 'LATEST_FIRST') return dateB - dateA;
    if (settlementSort === 'EARLIEST_FIRST') return dateA - dateB;
    if (settlementSort === 'HIGHEST_AMOUNT') return amountB - amountA;
    if (settlementSort === 'LOWEST_AMOUNT') return amountA - amountB;
    return dateB - dateA;
  });

  const totalSettlementPages = Math.ceil(sortedSettlements.length / ITEMS_PER_PAGE) || 1;
  const paginatedSettlements = sortedSettlements.slice(
    (settlementPage - 1) * ITEMS_PER_PAGE,
    settlementPage * ITEMS_PER_PAGE
  );

  // Webhook Filtering
  const filteredWebhooks = webhooks.filter((w) => {
    return webhookStatusFilter === 'ALL' || w.status === webhookStatusFilter;
  });
  const totalWebhookPages = Math.ceil(filteredWebhooks.length / ITEMS_PER_PAGE) || 1;
  const paginatedWebhooks = filteredWebhooks.slice(
    (webhookPage - 1) * ITEMS_PER_PAGE,
    webhookPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="page-heading">
        <div>
          <h1>Operations</h1>
          <p className="text-xs text-muted mt-0.5">
            Settle eligible payments for this merchant and review webhook deliveries.
          </p>
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <button
            onClick={fetchData}
            disabled={loading}
            aria-label="Refresh" className="button button-outline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleTriggerSettlements}
            disabled={triggering}
            className="button button-primary"
          >
            <Play className="w-4 h-4" />
            <span>{triggering ? 'Processing...' : 'Run settlement'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{message}</span>
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-1 gap-5">
        {/* Settlements Table */}
        <div className="panel p-4 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-ink text-base">Settlements</h3>
              </div>

              {/* Settlement Order Sort Filter */}
              <div className="relative">
                <select
                  aria-label="Settlement order"
                  value={settlementSort}
                  onChange={(e) => {
                    setSettlementSort(e.target.value);
                    setSettlementPage(1);
                  }}
                  className="bg-soft border border-line rounded-lg px-3 py-1.5 text-xs text-muted focus:outline-none appearance-none cursor-pointer pr-7"
                >
                  <option value="LATEST_FIRST">Latest First</option>
                  <option value="EARLIEST_FIRST">Earliest First</option>
                  <option value="HIGHEST_AMOUNT">Highest Payout</option>
                  <option value="LOWEST_AMOUNT">Lowest Payout</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[580px] w-full text-left text-xs text-muted">
                <thead className="bg-soft/80 text-muted font-semibold uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="py-3 px-3">Settlement ID</th>
                    <th className="py-3 px-3">Gross</th>
                    <th className="py-3 px-3">Refunds</th>
                    <th className="py-3 px-3">Net Settled</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {loading || settlementError || paginatedSettlements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-subtle font-sans">
                        {loading ? 'Loading settlements…' : settlementError || 'No settlements yet.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedSettlements.map((s) => (
                      <tr key={s.id} className="hover:bg-soft/40">
                        <td className="py-3 px-3 font-semibold text-ink">{s.id.slice(0, 12)}...</td>
                        <td className="py-3 px-3 text-muted font-bold">
                          {formatAmount(s.grossAmount)}
                        </td>
                        <td className="py-3 px-3 text-red-400 font-bold">
                          {formatAmount(s.refundAmount)}
                        </td>
                        <td className="py-3 px-3 text-emerald-400 font-bold">
                          {formatAmount(s.netAmount)}
                        </td>
                        <td className="py-3 px-3 font-sans">
                          <span className={'status-pill ' + getStatusBadgeClass(s.status)}>
                            {formatStatus(s.status)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-subtle font-sans text-[0.8125rem]">
                          {formatTimestamp(s.processedAt || s.createdAt)}
                        </td>
                        <td className="py-3 px-3 text-right font-sans">
                          <button
                            onClick={() => setSelectedSettlement(s)}
                            className="p-1 rounded bg-tint hover:bg-line text-muted"
                            title="View Settlement Details"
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
          </div>

          {/* Settlements Pagination Controls */}
          {sortedSettlements.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-3 border-t border-line text-xs text-muted font-sans">
              <span>
                Page <strong className="text-ink">{settlementPage}</strong> of{' '}
                <strong className="text-ink">{totalSettlementPages}</strong> ({sortedSettlements.length} settlements)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={settlementPage === 1}
                  aria-label="Previous settlements"
                  onClick={() => setSettlementPage((p) => Math.max(p - 1, 1))}
                  className="p-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={settlementPage >= totalSettlementPages}
                  aria-label="Next settlements"
                  onClick={() => setSettlementPage((p) => Math.min(p + 1, totalSettlementPages))}
                  className="p-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Webhooks Table */}
        <div className="panel p-4 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-ink text-base">Webhook deliveries</h3>
              </div>

              {/* Webhook Status Filter */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <select
                    aria-label="Webhook delivery status"
                    value={webhookStatusFilter}
                    onChange={(e) => {
                      setWebhookStatusFilter(e.target.value);
                      setWebhookPage(1);
                    }}
                    className="bg-soft border border-line rounded-lg px-2.5 py-1.5 text-xs text-muted focus:outline-none appearance-none cursor-pointer pr-6"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="DELIVERED">DELIVERED</option>
                    <option value="PENDING">PENDING</option>
                    <option value="FAILED">FAILED</option>
                    <option value="DEAD">DEAD</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[580px] w-full text-left text-xs text-muted">
                <thead className="bg-soft/80 text-muted font-semibold uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="py-3 px-3">Event Type</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Time</th>
                    <th className="py-3 px-3 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {loading || webhookError || paginatedWebhooks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-subtle font-sans">
                        {loading ? 'Loading webhook deliveries…' : webhookError || 'No webhook deliveries match this filter.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedWebhooks.map((w) => (
                      <tr key={w.id} className="hover:bg-soft/40">
                        <td className="py-3 px-3 font-semibold text-blue-400">{w.eventType}</td>
                        <td className="py-3 px-3 font-sans">
                          <span className={'status-pill ' + getStatusBadgeClass(w.status)}>{formatStatus(w.status)}</span>
                        </td>
                        <td className="py-3 px-3 text-subtle font-sans">
                          {formatTimestamp(w.createdAt)}
                        </td>
                        <td className="py-3 px-3 text-right font-sans">
                          <button
                            aria-label="View webhook details"
                            onClick={() => setSelectedWebhook(w)}
                            className="p-1 rounded bg-tint hover:bg-line text-muted"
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
          </div>

          {/* Webhooks Pagination Controls */}
          {filteredWebhooks.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-3 border-t border-line text-xs text-muted font-sans">
              <span>
                Page <strong className="text-ink">{webhookPage}</strong> of{' '}
                <strong className="text-ink">{totalWebhookPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={webhookPage === 1}
                  aria-label="Previous webhooks"
                  onClick={() => setWebhookPage((p) => Math.max(p - 1, 1))}
                  className="p-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={webhookPage >= totalWebhookPages}
                  aria-label="Next webhooks"
                  onClick={() => setWebhookPage((p) => Math.min(p + 1, totalWebhookPages))}
                  className="p-1.5 rounded-lg bg-soft border border-line text-muted hover:bg-tint disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedSettlement && (
        <RecordDialog title="Settlement breakdown" onClose={() => setSelectedSettlement(null)}>
          <div className="record-summary"><strong>{formatAmount(selectedSettlement.netAmount)}</strong><span className={'status-pill ' + getStatusBadgeClass(selectedSettlement.status)}>{formatStatus(selectedSettlement.status)}</span></div>
          <dl className="record-fields">
            <dt>Settlement ID</dt><dd><code>{selectedSettlement.id}</code></dd>
            <dt>Bank reference</dt><dd>{selectedSettlement.bankReference || '—'}</dd>
            <dt>Created</dt><dd>{formatTimestamp(selectedSettlement.createdAt)}</dd>
            <dt>Processed</dt><dd>{formatTimestamp(selectedSettlement.processedAt)}</dd>
          </dl>
          <section><h3>Payout calculation</h3><dl className="record-fields">
            <dt>Gross payments</dt><dd>{formatAmount(selectedSettlement.grossAmount)}</dd>
            <dt>Refunds deducted</dt><dd>{formatAmount(selectedSettlement.refundAmount)}</dd>
            <dt>Gateway fee</dt><dd>{formatAmount(selectedSettlement.feeAmount)}</dd>
            <dt>GST on fee</dt><dd>{formatAmount(selectedSettlement.gstAmount)}</dd>
            <dt>Net settlement</dt><dd><strong>{formatAmount(selectedSettlement.netAmount)}</strong></dd>
          </dl></section>
        </RecordDialog>
      )}
      {selectedWebhook && (
        <RecordDialog title="Webhook delivery" onClose={() => setSelectedWebhook(null)}>
          <div className="flex flex-wrap items-center gap-2"><code>{selectedWebhook.eventType}</code><span className={'status-pill ' + getStatusBadgeClass(selectedWebhook.status)}>{formatStatus(selectedWebhook.status)}</span></div>
          <dl className="record-fields">
            <dt>Event ID</dt><dd><code>{selectedWebhook.id}</code></dd>
            <dt>Target URL</dt><dd>{selectedWebhook.targetUrl || '—'}</dd>
            <dt>Attempts</dt><dd>{selectedWebhook.attempts ?? '—'}</dd>
            <dt>Last response</dt><dd>{selectedWebhook.lastResponseCode ?? '—'}</dd>
            {selectedWebhook.nextRetryAt && selectedWebhook.status !== 'DELIVERED' && <><dt>Next retry</dt><dd>{formatTimestamp(selectedWebhook.nextRetryAt)}</dd></>}
            {selectedWebhook.deliveredAt && <><dt>Delivered</dt><dd>{formatTimestamp(selectedWebhook.deliveredAt)}</dd></>}
          </dl>
          <section><h3>Event payload</h3><pre className="overflow-auto rounded-lg bg-soft p-3 text-sm">{typeof selectedWebhook.payload === 'string' ? selectedWebhook.payload : JSON.stringify(selectedWebhook.payload, null, 2)}</pre></section>
        </RecordDialog>
      )}
    </div>
  );
};
