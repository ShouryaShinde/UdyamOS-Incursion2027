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
    <div className="rounded-xl border border-ink bg-emphasis px-3 py-2 text-xs text-white">
      <p className="font-bold text-brand-yellow">{label}</p>
      <p className="mt-0.5 font-bold tabular-nums">{formatINR(payload[0].value)}</p>
    </div>
  );
}

function StatusBadge({ decision, paymentStatus, tr }) {
  if (decision === 'PAID') {
    return <Pill variant="green" size="sm">{tr('status.paid')}</Pill>;
  }
  if (decision === 'APPROVED') {
    return <Pill variant="yellow" size="sm">{tr('status.approved')}</Pill>;
  }
  if (decision === 'PROCESSING') {
    return <Pill variant="blue" size="sm">{tr('status.processing')}</Pill>;
  }
  if (decision === 'HELD') {
    return <Pill variant="softYellow" size="sm">{tr('status.needsCheck')}</Pill>;
  }
  return (
    <Pill variant="red" size="sm">
      {paymentStatus === 'failed' ? tr('status.failed') : tr('status.rejected')}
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
    lang,
    tr,
    isLoading,
    error,
    refreshAll,
  } = useAppData();

  if (isLoading) return <LoadingState label={tr('dashboard.loading')} />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const budgetLeft = budget
    ? budget.available !== undefined
      ? budget.available
      : Math.max(0, budget.limit - (budget.reserved || 0) - budget.spent)
    : 0;
  const recentInvoices = invoices.slice(0, 5);
  const localizedWeeklySales = weeklySales.map((row) => ({
    ...row,
    day: tr(`days.${row.day}`) || row.day,
  }));
  const lowPreview =
    lowStockItems.length > 0
      ? tr('dashboard.aiLowSummary', {
          items: `${lowStockItems
            .slice(0, 2)
            .map((i) => i.name)
            .join(', ')}${
            lowStockItems.length > 2
              ? ` ${tr('dashboard.aiLowMore', { count: lowStockItems.length - 2 })}`
              : ''
          }`,
        })
      : tr('dashboard.aiLowNone');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Pill>{tr('dashboard.pill')}</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-ink sm:text-4xl">
            {tr('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            {tr('dashboard.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => navigate('/upload')}>
            <Camera className="h-4 w-4" strokeWidth={2.2} />
            {tr('dashboard.uploadInvoice')}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/ask-ai')}>
            <MessageSquare className="h-4 w-4" strokeWidth={2.2} />
            {tr('dashboard.askAi')}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-muted">{tr('dashboard.salesToday')}</span>
            <IconCircle icon={IndianRupee} size="sm" />
          </div>
          <p className="mt-3 text-3xl font-black text-ink tabular-nums">
            {formatINR(salesToday)}
          </p>
        </Card>

        <Link to="/stock?filter=low" className="block">
          <Card className="h-full p-5 transition-colors hover:border-ink">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-muted">{tr('dashboard.lowStock')}</span>
              <IconCircle icon={AlertTriangle} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-ink tabular-nums">
              {lowStockItems.length} {lowStockItems.length === 1 ? tr('common.item') : tr('common.items')}
            </p>
          </Card>
        </Link>

        <Link to="/invoices" className="block">
          <Card className="h-full p-5 transition-colors hover:border-ink">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-muted">{tr('dashboard.needsCheck')}</span>
              <IconCircle icon={Clock} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-ink tabular-nums">
              {pendingInvoices.length} {pendingInvoices.length === 1 ? tr('common.bill') : tr('common.bills')}
            </p>
          </Card>
        </Link>

        <Link to="/invoices" className="block">
          <Card className="h-full p-5 transition-colors hover:border-ink">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-muted">{tr('dashboard.weeklyBudgetLeft')}</span>
              <IconCircle icon={Wallet} size="sm" />
            </div>
            <p className="mt-3 text-3xl font-black text-ink tabular-nums">
              {budget ? formatINR(budgetLeft) : tr('dashboard.setCap')}
            </p>
          </Card>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-ink">{tr('dashboard.salesChartTitle')}</h2>
              <p className="text-xs text-muted">{tr('dashboard.salesChartSubtitle')}</p>
            </div>
            <Pill variant="white" size="sm">{tr('dashboard.thisWeek')}</Pill>
          </div>

          {localizedWeeklySales.length === 0 ? (
            <div className="mt-6 rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
              {tr('dashboard.noSalesWeek')}
            </div>
          ) : (
            <div className="mt-6 h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={localizedWeeklySales} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    axisLine={{ stroke: 'var(--color-border)' }}
                    tickLine={false}
                    tick={{ fill: 'var(--color-muted)', fontSize: 12, fontWeight: 700 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip content={<SalesTooltip />} cursor={{ fill: 'var(--color-subtle)' }} />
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
            <h2 className="text-xl font-black text-ink">{tr('dashboard.aiAssistant')}</h2>
            <div className="mt-5 space-y-3">
              <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-tr-sm bg-brand-yellow px-4 py-2.5 text-sm font-bold text-brand-black">
                {tr('dashboard.aiSampleQ')}
              </div>
              <div className="w-fit max-w-[95%] rounded-2xl rounded-tl-sm border border-border bg-surface px-4 py-3 text-sm text-ink">
                {lowPreview}
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            className="mt-6 w-full"
            onClick={() => navigate('/ask-ai')}
          >
            {tr('dashboard.openAskAi')}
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
                {tr('brand.pillLinePre')}{' '}
                <span className="text-brand-yellow">{tr('brand.pillLineHighlight')}</span>{' '}
                {tr('brand.pillLinePost')}
              </p>
              <p className="mt-1 text-sm text-[#CCCCCC]">
                {tr('dashboard.bannerSub')}
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            className="shrink-0"
            onClick={() => navigate('/upload')}
          >
            {tr('dashboard.uploadBill')}
            <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
          </Button>
        </div>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-black text-ink">{tr('dashboard.recentInvoices')}</h2>
          <Link
            to="/invoices"
            className="inline-flex items-center gap-1 text-sm font-bold text-ink underline decoration-brand-yellow decoration-2 underline-offset-4 hover:opacity-80"
          >
            {tr('dashboard.viewAll')}
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </div>

        {recentInvoices.length === 0 ? (
          <EmptyState
            useIllustration
            title={tr('dashboard.noInvoicesTitle')}
            description={tr('dashboard.noInvoicesDesc')}
            actionLabel={tr('dashboard.uploadInvoice')}
            onAction={() => navigate('/upload')}
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface text-xs font-bold uppercase tracking-wider text-muted">
                    <th className="px-5 py-3.5">{tr('dashboard.colSupplier')}</th>
                    <th className="px-4 py-3.5">{tr('dashboard.colInvoice')}</th>
                    <th className="px-4 py-3.5">{tr('dashboard.colDate')}</th>
                    <th className="px-4 py-3.5 text-right">{tr('dashboard.colAmount')}</th>
                    <th className="px-5 py-3.5 text-right">{tr('dashboard.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => navigate('/invoices')}
                      className="cursor-pointer bg-card transition-colors hover:bg-surface"
                    >
                      <td className="px-5 py-3.5 font-bold text-ink">
                        <span className="inline-flex items-center gap-2.5">
                          <IconCircle icon={FileText} size="sm" />
                          {inv.supplierName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-muted">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 text-muted">
                        {formatDateTime(inv.timestamp || inv.createdAt, lang)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-black text-ink tabular-nums">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} tr={tr} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border sm:hidden">
              {recentInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => navigate('/invoices')}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left hover:bg-surface"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {inv.supplierName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {inv.invoiceNumber} · {formatDateTime(inv.timestamp || inv.createdAt, lang)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-black text-ink tabular-nums">
                      {formatINR(inv.amount)}
                    </p>
                    <div className="mt-1">
                      <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} tr={tr} />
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
