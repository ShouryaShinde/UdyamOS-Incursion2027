import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  IndianRupee,
  AlertTriangle,
  Clock,
  Wallet,
  Camera,
  MessageSquare,
  ArrowRight,
  FileText,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import IconCircle from '../components/ui/IconCircle';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { PhoneScanSvg } from '../components/ui/ShopIllustrations';
import { useAppData } from '../context/AppDataContext';
import { formatDateTime, formatINR } from '../utils/format';

function SalesTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#111111] bg-[#111111] px-3 py-2 text-xs text-white">
      <p className="font-bold text-[#FFC914]">{label}</p>
      <p className="mt-0.5 font-bold tabular-nums">{formatINR(payload[0].value)}</p>
    </div>
  );
}

function StatusBadge({ decision, paymentStatus }) {
  if (decision === 'PAID') {
    return <Pill variant="green" size="sm">Paid</Pill>;
  }
  if (decision === 'APPROVED') {
    return <Pill variant="yellow" size="sm">Approved</Pill>;
  }
  if (decision === 'PROCESSING') {
    return <Pill variant="blue" size="sm">Processing</Pill>;
  }
  if (decision === 'HELD') {
    return <Pill variant="softYellow" size="sm">Needs check</Pill>;
  }
  return (
    <Pill variant="red" size="sm">
      {paymentStatus === 'failed' ? 'Failed' : 'Rejected'}
    </Pill>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    salesToday,
    weeklySales,
    lowStockItems,
    pendingInvoices,
    invoices,
    budget,
    isLoading,
    error,
    refreshAll,
  } = useAppData();

  if (isLoading) return <LoadingState label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const budgetLeft = budget
    ? budget.available !== undefined
      ? budget.available
      : Math.max(0, budget.limit - (budget.reserved || 0) - budget.spent)
    : 0;
  const recentInvoices = invoices.slice(0, 5);
  const lowPreview =
    lowStockItems.length > 0
      ? `${lowStockItems
          .slice(0, 2)
          .map((i) => i.name)
          .join(' and ')} ${lowStockItems.length > 2 ? `and ${lowStockItems.length - 2} more ` : ''}are running low.`
      : 'No low-stock alerts right now.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Pill>Dashboard</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-[#111111] sm:text-4xl">
            Built around your day
          </h1>
          <p className="mt-1 text-sm text-[#666666] sm:text-base">
            Quick look at today&apos;s sales, low stock, and recent bills.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => navigate('/upload')}>
            <Camera className="h-4 w-4" strokeWidth={2.2} />
            Upload Invoice
          </Button>
          <Button variant="secondary" onClick={() => navigate('/ask-ai')}>
            <MessageSquare className="h-4 w-4" strokeWidth={2.2} />
            Ask AI
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#666666]">Sales today</span>
            <IconCircle icon={IndianRupee} size="sm" />
          </div>
          <p className="mt-3 text-3xl font-black text-[#111111] tabular-nums">
            {formatINR(salesToday)}
          </p>
        </Card>

        <Link to="/stock?filter=low" className="block">
          <Card className="h-full p-5 transition-colors hover:border-[#111111]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#666666]">Low stock</span>
              <IconCircle icon={AlertTriangle} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-[#111111] tabular-nums">
              {lowStockItems.length} {lowStockItems.length === 1 ? 'item' : 'items'}
            </p>
          </Card>
        </Link>

        <Link to="/invoices" className="block">
          <Card className="h-full p-5 transition-colors hover:border-[#111111]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#666666]">Needs check</span>
              <IconCircle icon={Clock} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-[#111111] tabular-nums">
              {pendingInvoices.length} {pendingInvoices.length === 1 ? 'bill' : 'bills'}
            </p>
          </Card>
        </Link>

        <Link to="/invoices" className="block">
          <Card className="h-full p-5 transition-colors hover:border-[#111111]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#666666]">Weekly budget left</span>
              <IconCircle icon={Wallet} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-[#111111] tabular-nums">
              {budget ? formatINR(budgetLeft) : 'Set cap'}
            </p>
          </Card>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-[#111111]">Sales dashboard</h2>
              <p className="text-xs text-[#666666]">Weekly sales (Mon – Sun)</p>
            </div>
            <Pill variant="white" size="sm">This week</Pill>
          </div>

          {weeklySales.length === 0 ? (
            <div className="mt-6 rounded-xl border border-[#E4E4DF] bg-white p-8 text-center text-sm text-[#666666]">
              No sales recorded yet this week.
            </div>
          ) : (
            <div className="mt-6 h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySales} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#E4E4DF" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    axisLine={{ stroke: '#E4E4DF' }}
                    tickLine={false}
                    tick={{ fill: '#666666', fontSize: 12, fontWeight: 700 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#666666', fontSize: 11 }}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip content={<SalesTooltip />} cursor={{ fill: '#EAECE4' }} />
                  <Bar
                    dataKey="amount"
                    fill="#FFC914"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={46}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-4">
          <div>
            <h2 className="text-xl font-black text-[#111111]">AI assistant</h2>
            <div className="mt-5 space-y-3">
              <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-tr-sm bg-[#FFC914] px-4 py-2.5 text-sm font-bold text-[#111111]">
                Which products are low?
              </div>
              <div className="w-fit max-w-[95%] rounded-2xl rounded-tl-sm border border-[#E4E4DF] bg-white px-4 py-3 text-sm text-[#111111]">
                {lowPreview}
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            className="mt-6 w-full"
            onClick={() => navigate('/ask-ai')}
          >
            Open Ask AI
            <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
          </Button>
        </Card>
      </div>

      <Card variant="dark" className="overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col items-start gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <PhoneScanSvg className="hidden h-24 w-36 shrink-0 sm:block" />
            <div>
              <p className="text-xl font-black text-white sm:text-2xl">
                AI reads.{' '}
                <span className="text-[#FFC914]">The backend decides.</span>{' '}
                You confirm.
              </p>
              <p className="mt-1 text-sm text-[#CCCCCC]">
                Upload a photo of any bill — stock only updates after you confirm.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            className="shrink-0"
            onClick={() => navigate('/upload')}
          >
            Upload a bill
            <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
          </Button>
        </div>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-black text-[#111111]">Recent invoices</h2>
          <Link
            to="/invoices"
            className="inline-flex items-center gap-1 text-sm font-bold text-[#111111] underline decoration-[#FFC914] decoration-2 underline-offset-4 hover:opacity-80"
          >
            View all
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </div>

        {recentInvoices.length === 0 ? (
          <EmptyState
            useIllustration
            title="No invoices yet"
            description="Upload your first supplier bill to start tracking payments and stock."
            actionLabel="Upload Invoice"
            onAction={() => navigate('/upload')}
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E4E4DF] bg-white text-xs font-bold uppercase tracking-wider text-[#666666]">
                    <th className="px-5 py-3.5">Supplier</th>
                    <th className="px-4 py-3.5">Invoice #</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4DF]">
                  {recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => navigate('/invoices')}
                      className="cursor-pointer bg-[#F5F6F1] transition-colors hover:bg-white"
                    >
                      <td className="px-5 py-3.5 font-bold text-[#111111]">
                        <span className="inline-flex items-center gap-2.5">
                          <IconCircle icon={FileText} size="sm" />
                          {inv.supplierName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#666666]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 text-[#666666]">
                        {formatDateTime(inv.timestamp || inv.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-black text-[#111111] tabular-nums">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#E4E4DF] sm:hidden">
              {recentInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => navigate('/invoices')}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#111111]">
                      {inv.supplierName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#666666]">
                      {inv.invoiceNumber} · {formatDateTime(inv.timestamp || inv.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-black text-[#111111] tabular-nums">
                      {formatINR(inv.amount)}
                    </p>
                    <div className="mt-1">
                      <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
