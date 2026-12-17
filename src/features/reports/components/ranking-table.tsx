'use client';

import { useQuery } from '@tanstack/react-query';
import { reportsApi, reportDates, RankingSort, PurchaseType } from '../api/reports-api';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';

interface RankingProps {
  dates: ReturnType<typeof reportDates>;
  type: PurchaseType;
  sort: RankingSort;
}

export function RankingTable({ dates, type, sort }: RankingProps) {
  const { data, error, refetch } = useQuery({
    queryKey: ['reports', 'top-sellers', dates, type, sort],
    queryFn: ({ signal }) => reportsApi.topSellers(dates, type, sort, signal),
  });
  const titles = { book_only: 'Top 5 books', audio_only: 'Top 5 audiobooks', both: 'Top 5 bundles' };
  return (
    <Card>
      <CardHeader title={titles[type]}
        subtitle={type === 'both' ? 'Book and audiobook together' : type === 'audio_only' ? 'Audiobook only' : 'Book only'} />
      <CardContent>
        {error && <ErrorState message={error.message} onRetry={() => refetch()} />}
        {!data && !error && <p>Loading rankings…</p>}
        {data?.length === 0 && <p>No sales in this period.</p>}
        <ol className="divide-y divide-slate-200 dark:divide-slate-800">
          {data?.map((item, index) => (
            <li key={item.book_id} className="flex items-center gap-3 py-3 text-sm">
              <span className="text-slate-500">{index + 1}</span>
              <div className="flex-1">
                <p className="font-semibold">{item.book_name}</p>
                <p className="text-xs text-slate-500">{item.author}</p>
              </div>
              <span className="tabular-nums">
                {sort === 'revenue'
                  ? Number(item.total_revenue).toLocaleString() + ' ETB'
                  : item[`${type}_sales`] + ' sold'}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
