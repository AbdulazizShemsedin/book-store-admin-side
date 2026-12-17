import { apiClient } from '@/lib/api/client';
import { ListPurchaseRecordsResponseBody, ListSubscriptionRecordsResponseBody } from '@/types/api';
import { TransactionRecord } from '@/types/domain';

export type Granularity = 'daily' | 'monthly' | 'yearly';
export type RankingSort = 'sales' | 'revenue';
export type PurchaseType = 'book_only' | 'audio_only' | 'both';

export type GetReportsParams = { granularity?: Granularity } & (
  | { period: 'today' | '7d' | '30d' }
  | { period: 'custom'; startDate: string; endDate: string });

interface RevenueSummary {
  total_revenue: string;
  total_transactions: number;
  purchases: {
    book_only_count: number;
    audio_only_count: number;
    both_count: number;
    book_only_revenue: string;
    audio_only_revenue: string;
    both_revenue: string;
    total_revenue: string;
    total_count: number;
  };
  subscriptions: {
    total_count: number;
    total_revenue: string;
    init_count: number;
    init_revenue: string;
    renewal_count: number;
    renewal_revenue: string;
    by_plan: { plan_id: string; plan_name: string; count: number; revenue: string }[] | null;
  };
}

interface RevenueGraph {
  points: {
    bucket: string;
    purchase_revenue: string;
    subscription_revenue: string;
  }[] | null;
}

export interface TopSeller {
  book_id: string;
  book_name: string;
  author: string | null;
  book_only_sales: number;
  audio_only_sales: number;
  both_sales: number;
  total_revenue: string;
}

export function reportDates(params: GetReportsParams) {
  const end = params.period === 'custom' ? new Date(params.endDate + 'T00:00:00') : new Date();
  const start = new Date(end);
  if (params.period === 'custom') {
    start.setTime(new Date(params.startDate + 'T00:00:00').getTime());
  } else {
    const days = { today: 1, '7d': 7, '30d': 30 }[params.period];
    start.setDate(start.getDate() - days + 1);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { date_start: start.toISOString(), date_end: end.toISOString() };
}

const base = '/admin/api/reports';

export const reportsApi = {
  async getReports(params: GetReportsParams, signal?: AbortSignal) {
    const dates = reportDates(params);
    const granularity = params.granularity ?? 'daily';
    const label = new Intl.DateTimeFormat(undefined, granularity === 'yearly'
      ? { year: 'numeric' }
      : granularity === 'monthly' ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });
    const [summary, graph] = await Promise.all([
      apiClient.get<RevenueSummary>(base + '/revenue/summary', { params: dates, signal }),
      apiClient.get<RevenueGraph>(base + '/revenue/graph', {
        params: { ...dates, granularity }, signal,
      }),
    ]);
    const purchases = summary.purchases;
    const booksSold = purchases.book_only_count + purchases.both_count;
    const audioSold = purchases.audio_only_count + purchases.both_count;
    const units = booksSold + audioSold;
    return {
      dates,
      summary: {
        purchases,
        subscriptions: summary.subscriptions,
        totalIncome: Number(summary.total_revenue),
        booksSold,
        audioSold,
        audiobookSharePercent: units ? Math.round(1000 * audioSold / units) / 10 : 0,
      },
      totalTransactions: summary.total_transactions,
      dailyTrend: (graph.points ?? []).map(point => ({
        date: label.format(new Date(point.bucket)),
        purchaseRevenue: Number(point.purchase_revenue),
        subscriptionRevenue: Number(point.subscription_revenue),
      })),
    };
  },

  async topSellers(dates: ReturnType<typeof reportDates>, type: PurchaseType, sort: RankingSort = 'sales', signal?: AbortSignal) {
    const response = await apiClient.get<{ books: TopSeller[] | null }>(base + '/top-sellers', {
      params: { ...dates, type, sort_by: sort, page: 1, page_size: 5 },
      signal,
    });
    return response.books ?? [];
  },

  async transactions(dates: ReturnType<typeof reportDates>, type: 'purchase' | 'subscription',
    page: number, pageSize: number, signal?: AbortSignal) {
    const response = await apiClient.get<ListPurchaseRecordsResponseBody | ListSubscriptionRecordsResponseBody>(
      base + '/records/' + type, { params: { ...dates, page, page_size: pageSize }, signal }
    );
    const transactions = (response.records ?? []).map((item): TransactionRecord => {
      const formats: TransactionRecord['formats'] = [];
      if (item.type === 'both' || item.type === 'book_only') formats.push('Book');
      if (item.type === 'both' || item.type === 'audio_only') formats.push('Audio');
      return {
        id: item.id,
        title: item.plan?.name || '—',
        category: type === 'purchase' ? 'Book sale' : item.type === 'renewal' ? 'Renewal' : 'New subscription',
        formats,
        income: Number(item.paid_price),
        date: item.created_at,
        userName: item.user?.name,
        userDeletedAt: item.user?.deleted_at,
        recordType: type,
      };
    });
    return { transactions, total: response.total };
  },
};
