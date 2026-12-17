'use client';

import React, { useState, useMemo } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useReports } from '@/features/reports/hooks/use-reports';
import { GetReportsParams, Granularity, RankingSort } from '@/features/reports/api/reports-api';
import dynamic from 'next/dynamic';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

const SalesChart = dynamic(
  () => import('@/features/reports/components/sales-chart').then((mod) => mod.SalesChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[280px] w-full flex items-center justify-center bg-slate-50/50 dark:bg-slate-900/50 rounded-lg">
        <Spinner size="md" />
      </div>
    ),
  }
);
import { RankingTable } from '@/features/reports/components/ranking-table';
import { TransactionsTable } from '@/features/reports/components/transactions-table';
import { ErrorState } from '@/components/ui/error-state';
import {
  BookOpen,
  Headphones,
  DownloadSimple,
  Printer,
  Calendar,
  Check,
} from '@phosphor-icons/react';

type RevenueRow = { label: string; count: number; revenue: string };

function Breakdown({ title, rows }: { title: string; rows: RevenueRow[] }) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardContent className="pt-3">
        <table className="w-full text-right text-sm tabular-nums">
          <thead className="text-xs text-slate-500">
            <tr><th className="text-left">Source</th><th>Transactions</th><th>ETB</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row, i) => (
              <tr key={i} className="last:font-semibold">
                <th scope="row" className="py-3 text-left font-normal">{row.label}</th>
                <td>{row.count.toLocaleString()}</td>
                <td>{Number(row.revenue).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export default function ReportsPage() {
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [sort, setSort] = useState<RankingSort>('sales');
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'custom'>('30d');

  const today = new Date();
  const localDate = (date: Date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayStr = localDate(today);
  today.setDate(today.getDate() - 29);
  const thirtyDaysAgoStr = localDate(today);

  const [startDate, setStartDate] = useState(thirtyDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [customRangeLabel, setCustomRangeLabel] = useState<string | null>(null);
  const [appliedCustomDates, setAppliedCustomDates] = useState<{ start: string; end: string } | null>(null);

  const reportsParams = useMemo<GetReportsParams>(() => {
    if (period === 'custom') {
      return {
        period: 'custom',
        startDate: appliedCustomDates?.start ?? thirtyDaysAgoStr,
        endDate: appliedCustomDates?.end ?? todayStr,
      };
    }
    return { period };
  }, [period, appliedCustomDates, thirtyDaysAgoStr, todayStr]);

  const { data, isLoading, isError, error, refetch } = useReports({ ...reportsParams, granularity });

  const handleApplyCustomRange = () => {
    if (!startDate || !endDate) return;
    const startObj = new Date(startDate + 'T00:00:00');
    const endObj = new Date(endDate + 'T00:00:00');
    const options: Intl.DateTimeFormatOptions = { month: 'short', day: '2-digit', year: 'numeric' };
    const label = `${startObj.toLocaleDateString('en-US', options)} – ${endObj.toLocaleDateString('en-US', options)}`;
    setCustomRangeLabel(label);
    setAppliedCustomDates({ start: startDate, end: endDate });
  };

  if (isLoading) {
    return (
      <AdminShell>
        <div className="py-24 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-xs text-slate-500 font-medium">Computing sales & circulation analytics...</p>
        </div>
      </AdminShell>
    );
  }

  if (isError || !data) {
    return (
      <AdminShell>
        <ErrorState
          title="Failed to load reports"
          message={error?.message || 'Unable to retrieve financial and transaction records.'}
          onRetry={() => refetch()}
        />
      </AdminShell>
    );
  }

  const { summary, dailyTrend, dates, totalTransactions } = data;

  const { purchases, subscriptions } = summary;
  const purchaseRows = [
    { label: 'Book only', count: purchases.book_only_count, revenue: purchases.book_only_revenue },
    { label: 'Audiobook only', count: purchases.audio_only_count, revenue: purchases.audio_only_revenue },
    { label: 'Bundle', count: purchases.both_count, revenue: purchases.both_revenue },
    { label: 'Total purchases', count: purchases.total_count, revenue: purchases.total_revenue },
  ];
  const planRows = (subscriptions.by_plan ?? []).map(plan => ({
    label: plan.plan_name, count: plan.count, revenue: plan.revenue,
  }));
  planRows.push({ label: 'Total subscriptions', count: subscriptions.total_count, revenue: subscriptions.total_revenue });

  const exportSummary = () => {
    const rows = [
      ['Start', 'End', 'Source', 'Transactions', 'Revenue (ETB)'],
      ...[...purchaseRows, ...planRows, { label: 'Total', count: totalTransactions, revenue: summary.totalIncome }]
        .map(row => [dates.date_start, dates.date_end, row.label, row.count, row.revenue]),
    ];
    const csv = rows.map(row => row.map(cell => {
      const value = String(cell).replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""');
      return '"' + value + '"';
    }).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'revenue-summary.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const displayDateLabel =
    customRangeLabel ||
    (period === 'today'
      ? 'Today · ' + new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
      : period === '7d'
      ? 'Past 7 Days'
      : period === '30d'
      ? 'Past 30 Days'
      : thirtyDaysAgoStr + " – " + todayStr);

  return (
    <AdminShell>
      {/* Top Page Header */}
      <PageHeader
        breadcrumbs={[{ label: 'Admin' }, { label: 'Reports' }]}
        title="Reports"
        subtitle="Real-time book sales analysis, digital circulation, and audio distribution records."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
              onClick={exportSummary}
            >
              Export summary CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              onClick={() => window.print()}
            >
              Print Report
            </Button>
          </div>
        }
      />

      {/* Report Period Filter Bar */}
      <div className="mb-8 p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-2">
              Report Period
            </span>
            {[
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 days' },
              { id: '30d', label: 'Last 30 days' },
              { id: 'custom', label: 'Custom range' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPeriod(item.id as typeof period);
                  if (item.id !== 'custom') {
                    setCustomRangeLabel(null);
                    setAppliedCustomDates(null);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  period === item.id
                    ? 'bg-[#1e4634] dark:bg-emerald-700 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Date Display Pill */}
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
            <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>{displayDateLabel}</span>
          </div>
        </div>

        {/* Custom Date Range Picker Container */}
        {period === 'custom' && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-700 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mr-1">
                <Calendar className="w-4 h-4 text-[#1e4634] dark:text-emerald-400" />
                Select Dates:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  aria-label="Start Date"
                />
                <span className="text-xs text-slate-400 font-medium">to</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  aria-label="End Date"
                />
                <Button
                  size="sm"
                  disabled={!startDate || !endDate || startDate > endDate}
                  onClick={handleApplyCustomRange}
                  className="bg-[#1e4634] hover:bg-[#153426] text-white h-8 px-3 text-xs"
                >
                  Apply Date Range
                </Button>
              </div>
            </div>
            {customRangeLabel && (
              <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" weight="bold" />
                Active Filter: {customRangeLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {totalTransactions === 0 && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-[#1e4634] dark:text-emerald-300 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-xs">
            ETB
          </div>
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              No live transactions recorded for this period
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
              The reporting system is connected and live. When customers purchase books or start subscriptions via the mobile app, transaction entries and sales trend analytics will stream in automatically.
            </p>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        {/* Card 1: Total income */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#1e4634] dark:bg-emerald-500" />
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">
                  Total income
                </span>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  {summary.totalIncome.toLocaleString()} <span className="text-lg font-semibold text-slate-500 dark:text-slate-400">ETB</span>
                </span>
                <div className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-2">
                  <span>{totalTransactions} transactions</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#1e4634] dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                ETB
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Books Sold */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#1e4634] dark:bg-emerald-500" />
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">
                  Books Sold
                </span>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  {summary.booksSold.toLocaleString()}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#1e4634] dark:text-emerald-400 flex items-center justify-center">
                <BookOpen className="w-5 h-5" weight="fill" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Audiobooks Sold */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#1e4634] dark:bg-emerald-500" />
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">
                  Audiobooks Sold
                </span>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  {summary.audioSold.toLocaleString()}
                </span>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2">
                  <span>{summary.audiobookSharePercent}% of formats sold</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 flex items-center justify-center">
                <Headphones className="w-5 h-5" weight="fill" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <Breakdown title="Purchases by format" rows={purchaseRows} />
        <Breakdown title="Subscriptions by plan" rows={planRows} />
      </div>
      <div className="mb-8">
        <Card>
          <CardHeader
            title="Revenue trend"
            action={
              <select aria-label="Revenue interval" className="rounded-lg border p-2 text-sm dark:bg-slate-900"
                value={granularity} onChange={event => setGranularity(event.target.value as Granularity)}>
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            }
            subtitle="Purchases and subscriptions in ETB"
          />
          <CardContent className="pt-2">
            {dailyTrend.length ? <SalesChart data={dailyTrend} /> : <p>No revenue data for this period.</p>}
          </CardContent>
        </Card>
      </div>

      <label className="mb-3 flex items-center justify-end gap-2 text-sm">
        Rank by
        <select className="rounded-lg border p-2 dark:bg-slate-900" value={sort}
          onChange={event => setSort(event.target.value as RankingSort)}>
          <option value="sales">Sales</option>
          <option value="revenue">Revenue</option>
        </select>
      </label>
      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <RankingTable dates={dates} type="book_only" sort={sort} />
        <RankingTable dates={dates} type="audio_only" sort={sort} />
        <RankingTable dates={dates} type="both" sort={sort} />
      </div>

      {/* Dedicated Transactions Table Section (PM Requirement: Transactions Table in Reports) */}
      <div className="mb-8">
        <TransactionsTable key={dates.date_start + dates.date_end} dates={dates} />
      </div>
    </AdminShell>
  );
}
