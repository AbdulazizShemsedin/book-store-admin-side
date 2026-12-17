import { useQuery } from '@tanstack/react-query';
import { reportsApi, GetReportsParams } from '../api/reports-api';

export const REPORTS_QUERY_KEY = 'reports';

export function useReports(params: GetReportsParams | '30d' = '30d') {
  const queryParams = typeof params === 'string' ? { period: params } as const : params;

  return useQuery({
    queryKey: [REPORTS_QUERY_KEY, queryParams],
    queryFn: ({ signal }) => reportsApi.getReports(queryParams, signal),
    staleTime: 60 * 1000, // 1 minute fresh cache
  });
}
