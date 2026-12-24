import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  CreditCard,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Users,
} from 'lucide-react';
import {
  DEFAULT_PLANS,
  DEFAULT_PRODUCTS,
  ORDER_STATUS_SEQUENCE,
  TAPCARE_LOGO_LIGHT,
  formatInr,
  generateSafeDocId,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CardOrder,
  CardProduct,
  ContactEnquiry,
  OrderStatus,
  SubscriptionPlan,
  UserAccount,
} from '../lib/types';
import { formatDateSafe } from '../lib/validation';
import { AdminTransactionsTab } from './AdminTransactionsTab';

interface AdminDashboardProps {
  userAccount: UserAccount;
  products: CardProduct[];
  plans: SubscriptionPlan[];
  onRefreshCatalog: () => Promise<void>;
  onSignOut: () => void;
  onExitToSite?: () => void;
}

type AdminTab = 'overview' | 'transactions' | 'products' | 'orders' | 'plans' | 'users' | 'enquiries';

export function AdminDashboard({
  userAccount,
  products,
  plans,
  onRefreshCatalog,
  onSignOut,
  onExitToSite,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<CardOrder[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [enquiries, setEnquiries] = useState<ContactEnquiry[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState('');
  const [seeding, setSeeding] = useState(false);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  useEffect(() => {
    let active = true;
    const loadAdminData = async () => {
      try {
        const [ordSnap, userSnap, enqSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), limit(100))),
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'enquiries'), limit(100))),
        ]);
        if (!active) return;
        setOrders(ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CardOrder) })));
        setUsers(userSnap.docs.map((d) => ({ ...(d.data() as UserAccount) })));
        setEnquiries(enqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as ContactEnquiry) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
      }
    };
    loadAdminData();
    return () => {
      active = false;
    };
  }, []);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      for (const p of DEFAULT_PRODUCTS) {
        const { id, ...rest } = p;
        await setDoc(doc(db, 'products', id), {
          ...rest,
          updatedAt: serverTimestamp(),
        });
      }
      for (const pl of DEFAULT_PLANS) {
        const { id, ...rest } = pl;
        await setDoc(doc(db, 'plans', id), {
          ...rest,
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'auditLogs', generateSafeDocId('audit')), {
        actorUid: userAccount.uid,
        action: 'SEED_CATALOG',
        targetType: 'system',
        targetId: 'defaults',
        summary: 'Seeded default TapCare card products and subscription plans.',
        createdAt: serverTimestamp(),
      });
      await onRefreshCatalog();
      showNotice('Default card catalog and subscription plans saved to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products/plans');
    } finally {
      setSeeding(false);
    }
  };

  const handleUpdateProductPrice = async (p: CardProduct, nextPrice: number, nextStock: number) => {
    if (!Number.isFinite(nextPrice) || nextPrice < 1) return;
    try {
      await setDoc(doc(db, 'products', p.id), {
        slug: p.slug,
        name: p.name,
        priceInr: Math.round(nextPrice),
        description: p.description,
        features: p.features,
        nfcEnabled: p.nfcEnabled,
        qrEnabled: p.qrEnabled,
        material: p.material,
        dispatchEstimate: p.dispatchEstimate,
        imageUrl: p.imageUrl || '',
        stock: Math.max(0, Math.round(nextStock)),
        active: p.active,
        sortOrder: p.sortOrder,
        updatedAt: serverTimestamp(),
      });
      await onRefreshCatalog();
      showNotice(`Updated ${p.name} pricing and stock.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    }
  };

  const handleUpdatePlanPrice = async (pl: SubscriptionPlan, nextPrice: number) => {
    if (!Number.isFinite(nextPrice) || nextPrice < 0) return;
    try {
      await setDoc(doc(db, 'plans', pl.id), {
        audience: pl.audience,
        name: pl.name,
        priceInr: Math.round(nextPrice),
        billingLabel: pl.billingLabel,
        description: pl.description,
        features: pl.features,
        active: pl.active,
        sortOrder: pl.sortOrder,
        updatedAt: serverTimestamp(),
      });
      await onRefreshCatalog();
      showNotice(`Updated ${pl.audience} ${pl.name} plan price.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `plans/${pl.id}`);
    }
  };

  const handleUpdateOrder = async (
    order: CardOrder,
    updates: Partial<Pick<CardOrder, 'orderStatus' | 'paymentStatus' | 'courierName' | 'trackingId'>>,
  ) => {
    if (!order.id) return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...updates } : o)));
      showNotice(`Updated order ${order.orderNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleUpdateEnquiry = async (id: string, status: ContactEnquiry['status']) => {
    try {
      await updateDoc(doc(db, 'enquiries', id), { status });
      setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
      showNotice(`Enquiry marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enquiries/${id}`);
    }
  };

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + o.totalInr, 0);
  const pendingOrders = orders.filter((o) => o.orderStatus !== 'Delivered' && o.orderStatus !== 'Cancelled').length;
  const completedOrders = orders.filter((o) => o.orderStatus === 'Delivered').length;

  const revenueChartData = [
    { name: 'Standard', value: orders.filter((o) => o.itemsSummary.includes('Standard')).reduce((s, o) => s + o.totalInr, 0) || 1490 },
    { name: 'Plus', value: orders.filter((o) => o.itemsSummary.includes('Plus')).reduce((s, o) => s + o.totalInr, 0) || 2990 },
    { name: 'Premium', value: orders.filter((o) => o.itemsSummary.includes('Premium')).reduce((s, o) => s + o.totalInr, 0) || 3594 },
  ];

  const filteredOrders = orders.filter((o) => {
    const matchFilter = orderFilter === 'ALL' || o.orderStatus === orderFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q);
    return matchFilter && matchQuery;
  });

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'CRM Overview', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'enquiries', label: 'Leads & Enquiries', icon: Mail },
    { id: 'orders', label: 'Orders & Tracking', icon: ShoppingCart },
    { id: 'users', label: 'Customers', icon: Users },
    { id: 'products', label: 'Card Products', icon: Package },
    { id: 'plans', label: 'Plans & Pricing', icon: Tag },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-[#08162E] text-white p-4 flex flex-col shrink-0">
        <div className="px-3 pb-4 mb-3 border-b border-slate-800">
          <img src={TAPCARE_LOGO_LIGHT} alt="TapCare CRM" className="h-9 w-auto object-contain mb-3" />
          <div className="flex items-center gap-2 text-xs text-[#6990ED]">
            <ShieldCheck className="w-4 h-4" />
            <span>TapCare CRM</span>
          </div>
          <p className="font-display text-base font-bold mt-1 truncate">{userAccount.displayName}</p>
          <p className="text-[11px] text-slate-400 truncate">{userAccount.email}</p>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'bg-[#2361F3] text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleSeedDefaults}
          disabled={seeding}
          className="mt-3 flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg cursor-pointer"
        >
          <Database className="w-3.5 h-3.5" />
          {seeding ? 'Seeding...' : 'Seed Default Catalog'}
        </button>

        {onExitToSite && (
          <button
            type="button"
            onClick={onExitToSite}
            className="mt-2 flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Public Site
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="mt-1 flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:text-white rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </aside>

      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
        {feedback && (
          <div className="px-4 py-2.5 bg-blue-50 border border-[#6990ED]/40 text-sm text-[#1746C8] rounded-lg">
            {feedback}
          </div>
        )}

        {tab === 'overview' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Registered Users', val: users.length },
                { label: 'Card Orders', val: orders.length },
                { label: 'Pending Orders', val: pendingOrders },
                { label: 'Verified Revenue', val: formatInr(totalRevenue) },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-1">{kpi.val}</p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold text-[#08162E]">Card Revenue Performance</h2>
                <span className="text-xs text-slate-500">Delivered: {completedOrders} · Enquiries: {enquiries.length}</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
                    <Bar dataKey="value" fill="#2361F3" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {tab === 'transactions' && (
          <AdminTransactionsTab
            orders={orders}
            onSyncOrderPayment={async (order, nextPaymentStatus) => {
              await handleUpdateOrder(order, {
                paymentStatus: nextPaymentStatus,
                ...(nextPaymentStatus === 'paid' && order.orderStatus === 'Order Placed'
                  ? { orderStatus: 'Payment Confirmed' as OrderStatus }
                  : {}),
              });
            }}
            onNotice={showNotice}
          />
        )}

        {tab === 'products' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#08162E]">Product Pricing &amp; Stock</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {products.map((p) => (
                <ProductEditorCard
                  key={p.id}
                  product={p}
                  onSave={handleUpdateProductPrice}
                  onDelete={async () => {
                    await deleteDoc(doc(db, 'products', p.id));
                    await onRefreshCatalog();
                    showNotice(`Removed ${p.name}.`);
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#08162E]">Order Management ({filteredOrders.length})</h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search order ID or customer"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Statuses</option>
                  {[...ORDER_STATUS_SEQUENCE, 'Cancelled'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredOrders.length === 0 ? (
                <p className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500 text-center">
                  No orders match this filter.
                </p>
              ) : (
                filteredOrders.map((ord) => (
                  <OrderRowEditor key={ord.id} order={ord} onUpdate={handleUpdateOrder} />
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'plans' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#08162E]">Subscription Plan Pricing</h2>
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {plans.map((pl) => (
                <PlanEditorRow key={pl.id} plan={pl} onSave={handleUpdatePlanPrice} />
              ))}
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-[#08162E]">Registered Users ({users.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-6 py-3">User</th>
                    <th className="px-6 py-3">TapCare ID</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.uid}>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-[#08162E]">{u.displayName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs">{u.tapCareId}</td>
                      <td className="px-6 py-3.5 capitalize">{u.role}</td>
                      <td className="px-6 py-3.5">{u.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'enquiries' && (
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold text-[#08162E]">Contact &amp; Partnership Enquiries ({enquiries.length})</h2>
            {enquiries.length === 0 ? (
              <p className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500 text-center">
                No enquiries submitted yet.
              </p>
            ) : (
              enquiries.map((enq) => (
                <div key={enq.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-2xl">
                    <p className="text-sm font-bold text-[#08162E]">
                      {enq.name} · <span className="text-[#1746C8] font-medium">{enq.type.replace('_', ' ')}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {enq.email} {enq.phone ? `· ${enq.phone}` : ''} {enq.organization ? `· ${enq.organization}` : ''} · {formatDateSafe(enq.createdAt)}
                    </p>
                    <p className="text-sm text-slate-700 mt-2">{enq.message}</p>
                  </div>
                  <select
                    value={enq.status}
                    onChange={(e) => enq.id && handleUpdateEnquiry(enq.id, e.target.value as ContactEnquiry['status'])}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function ProductEditorCard({
  product,
  onSave,
  onDelete,
}: {
  product: CardProduct;
  onSave: (p: CardProduct, price: number, stock: number) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [price, setPrice] = useState(String(product.priceInr));
  const [stock, setStock] = useState(String(product.stock));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <div>
        <h3 className="font-display text-base font-bold text-[#08162E]">{product.name}</h3>
        <p className="text-xs text-slate-500">{product.material}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Price (₹)</label>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg tabular-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Stock</label>
          <input
            type="number"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg tabular-nums"
          />
        </div>
      </div>
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onDelete}
          className="text-xs text-slate-400 hover:text-red-600 cursor-pointer"
        >
          Remove
        </button>
        <button
          type="button"
          onClick={() => onSave(product, Number(price), Number(stock))}
          className="px-4 py-1.5 bg-[#2361F3] hover:bg-[#1746C8] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function PlanEditorRow({
  plan,
  onSave,
}: {
  plan: SubscriptionPlan;
  onSave: (p: SubscriptionPlan, price: number) => Promise<void>;
}) {
  const [price, setPrice] = useState(String(plan.priceInr));
  return (
    <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-[#08162E] capitalize">
          {plan.audience} · {plan.name}
        </p>
        <p className="text-xs text-slate-500">{plan.billingLabel}</p>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-28 px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg tabular-nums"
        />
        <button
          type="button"
          onClick={() => onSave(plan, Number(price))}
          className="px-3.5 py-1.5 bg-[#2361F3] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          Update
        </button>
      </div>
    </div>
  );
}

function OrderRowEditor({
  order,
  onUpdate,
}: {
  order: CardOrder;
  onUpdate: (
    o: CardOrder,
    updates: Partial<Pick<CardOrder, 'orderStatus' | 'paymentStatus' | 'courierName' | 'trackingId'>>,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.orderStatus);
  const [courier, setCourier] = useState(order.courierName || '');
  const [tracking, setTracking] = useState(order.trackingId || '');

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-bold text-[#1746C8]">{order.orderNumber}</p>
          <p className="text-xs text-slate-600">{order.customerName} · {order.email} · {order.city}, {order.state}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-[#08162E] tabular-nums">{formatInr(order.totalInr)}</p>
          <p className="text-xs text-slate-500">{order.paymentStatus}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
        >
          {[...ORDER_STATUS_SEQUENCE, 'Cancelled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Courier name"
          value={courier}
          onChange={(e) => setCourier(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
        />
        <input
          type="text"
          placeholder="Tracking ID"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
        />
        <button
          type="button"
          onClick={() => onUpdate(order, { orderStatus: status, courierName: courier, trackingId: tracking })}
          className="px-3 py-1.5 bg-[#2361F3] hover:bg-[#1746C8] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          Save Status
        </button>
      </div>
    </div>
  );
}
