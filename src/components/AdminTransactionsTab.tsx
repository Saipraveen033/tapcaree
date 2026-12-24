import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { formatInr } from '../lib/constants';
import { auth } from '../lib/firebase';
import type { CardOrder, PaymentTransaction, PaymentTransactionStatus } from '../lib/types';

interface AdminTransactionsTabProps {
  orders: CardOrder[];
  onSyncOrderPayment: (order: CardOrder, nextPaymentStatus: CardOrder['paymentStatus']) => Promise<void>;
  onNotice: (message: string) => void;
}

const STATUS_BADGE_STYLES: Record<PaymentTransactionStatus, string> = {
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-blue-50 text-[#1746C8] border-blue-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  USER_DROPPED: 'bg-amber-50 text-amber-800 border-amber-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
  REFUND_PENDING: 'bg-violet-50 text-violet-700 border-violet-200',
  REFUNDED: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function AdminTransactionsTab({ orders, onSyncOrderPayment, onNotice }: AdminTransactionsTabProps) {
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [source, setSource] = useState<'supabase' | 'memory'>('memory');
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [environment, setEnvironment] = useState<'TEST' | 'PRODUCTION'>('TEST');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentTransactionStatus>('ALL');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmRefundOrderId, setConfirmRefundOrderId] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setError('Please sign in with the verified admin account to view transactions.');
        return;
      }
      const res = await fetch('/api/admin/transactions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        source?: 'supabase' | 'memory';
        supabaseConfigured?: boolean;
        environment?: 'TEST' | 'PRODUCTION';
        transactions?: PaymentTransaction[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to load payment transactions.');
        return;
      }
      setTransactions(data.transactions || []);
      setSource(data.source || 'memory');
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
      setEnvironment(data.environment || 'TEST');
    } catch {
      setError('Network error while loading transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleVerifyOrder = async (tx: PaymentTransaction) => {
    setBusyOrderId(tx.order_id);
    try {
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: tx.order_id }),
      });
      const data = (await res.json()) as { verified?: boolean; orderStatus?: string; error?: string };
      onNotice(
        data.verified
          ? `Verified ${tx.order_id}: PAID`
          : `Checked ${tx.order_id}: ${data.orderStatus || data.error || 'PENDING'}`,
      );
      await loadTransactions();
    } catch {
      onNotice(`Unable to verify ${tx.order_id} right now.`);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleInitiateRefund = async (tx: PaymentTransaction) => {
    setBusyOrderId(tx.order_id);
    setConfirmRefundOrderId(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        onNotice('Admin sign-in token expired. Please sign in again.');
        return;
      }
      const res = await fetch('/api/payments/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: tx.order_id,
          refundAmount: tx.amount_inr,
          refundNote: `Admin refund for ${tx.order_id}`,
        }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        onNotice(data.error || `Refund failed for ${tx.order_id}.`);
        return;
      }
      const matchedOrder = orders.find((o) => o.orderNumber === tx.order_id);
      if (matchedOrder) {
        await onSyncOrderPayment(matchedOrder, 'refunded');
      }
      onNotice(`Refund initiated for ${tx.order_id} (${formatInr(tx.amount_inr)}).`);
      await loadTransactions();
    } catch {
      onNotice(`Network error initiating refund for ${tx.order_id}.`);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSyncToOrder = async (tx: PaymentTransaction) => {
    const matchedOrder = orders.find((o) => o.orderNumber === tx.order_id);
    if (!matchedOrder) {
      onNotice(`No matching Firestore order found for ${tx.order_id}.`);
      return;
    }
    const nextStatus: CardOrder['paymentStatus'] =
      tx.status === 'PAID'
        ? 'paid'
        : tx.status === 'REFUNDED'
          ? 'refunded'
          : tx.status === 'FAILED' || tx.status === 'EXPIRED'
            ? 'failed'
            : 'awaiting_payment';
    setBusyOrderId(tx.order_id);
    try {
      await onSyncOrderPayment(matchedOrder, nextStatus);
      onNotice(`Synced order ${tx.order_id} to "${nextStatus}".`);
    } finally {
      setBusyOrderId(null);
    }
  };

  const paidTotal = transactions
    .filter((t) => t.status === 'PAID')
    .reduce((sum, t) => sum + Number(t.amount_inr || 0), 0);
  const failedCount = transactions.filter((t) => t.status === 'FAILED' || t.status === 'USER_DROPPED').length;
  const refundedCount = transactions.filter((t) => t.status === 'REFUNDED' || t.status === 'REFUND_PENDING').length;

  const filtered = transactions.filter((tx) => {
    const matchStatus = statusFilter === 'ALL' || tx.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      tx.order_id.toLowerCase().includes(q) ||
      (tx.cf_payment_id || '').toLowerCase().includes(q) ||
      (tx.customer_email || '').toLowerCase().includes(q) ||
      (tx.customer_name || '').toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#08162E]">Payment Transactions</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cashfree PG · Webhook endpoint: <span className="font-mono">/api/webhooks/cashfree</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
              environment === 'PRODUCTION'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {environment}
          </span>
          <span className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {supabaseConfigured && source === 'supabase' ? 'Supabase Connected' : 'Server Buffer (add Supabase keys)'}
          </span>
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="px-3 py-1.5 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Transactions</p>
          <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-1">{transactions.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Paid Volume</p>
          <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-1">{formatInr(paidTotal)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Failed / Dropped</p>
          <p className="font-display text-2xl font-bold text-red-700 tabular-nums mt-1">{failedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Refunds</p>
          <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-1">{refundedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID, payment ID, or customer email"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PaymentTransactionStatus)}
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="ALL">All Statuses</option>
          <option value="PAID">PAID</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="FAILED">FAILED</option>
          <option value="USER_DROPPED">USER_DROPPED</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="REFUND_PENDING">REFUND_PENDING</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3 flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 inline-flex items-center justify-center gap-2 w-full">
            <Loader2 className="w-4 h-4 animate-spin text-[#2361F3]" />
            Loading transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CreditCard className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">No payment transactions recorded yet.</p>
            <p className="text-xs text-slate-400">
              Complete a checkout or receive a Cashfree webhook event to track payment status here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order &amp; Payment ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Webhook</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const busy = busyOrderId === tx.order_id;
                  const matchedOrder = orders.find((o) => o.orderNumber === tx.order_id);
                  const isConfirming = confirmRefundOrderId === tx.order_id;
                  return (
                    <tr key={tx.order_id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#1746C8]">{tx.order_id}</p>
                        <p className="font-mono text-[10px] text-slate-500 mt-0.5">
                          {tx.cf_payment_id || tx.cf_order_id || 'Pending ID'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#08162E]">{tx.customer_name || '—'}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{tx.customer_email || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <p className="font-medium">{tx.payment_group || tx.payment_method || 'UPI'}</p>
                        <p className="text-[10px] text-slate-400">{tx.environment}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#08162E] tabular-nums whitespace-nowrap">
                        {formatInr(Number(tx.amount_inr || 0))}
                        {tx.refund_amount ? (
                          <p className="text-[10px] text-slate-500 font-normal">
                            Refund: {formatInr(Number(tx.refund_amount))}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            STATUS_BADGE_STYLES[tx.status] || STATUS_BADGE_STYLES.ACTIVE
                          }`}
                        >
                          {tx.status}
                        </span>
                        {tx.failure_reason && (
                          <p className="text-[10px] text-red-600 mt-1 max-w-[160px] truncate" title={tx.failure_reason}>
                            {tx.failure_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                          {tx.webhook_verified ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-300" />
                          )}
                          {tx.webhook_verified ? 'Verified' : tx.last_event_type || 'API'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(tx.updated_at).toLocaleString()}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleVerifyOrder(tx)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer disabled:opacity-50"
                          >
                            Verify
                          </button>
                          {matchedOrder && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSyncToOrder(tx)}
                              className="px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1746C8] font-medium cursor-pointer disabled:opacity-50"
                            >
                              Sync Order
                            </button>
                          )}
                          {tx.status === 'PAID' &&
                            (isConfirming ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleInitiateRefund(tx)}
                                className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Confirm Refund
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmRefundOrderId(tx.order_id)}
                                className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Refund
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
