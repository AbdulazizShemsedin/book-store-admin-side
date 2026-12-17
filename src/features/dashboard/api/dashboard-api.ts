import { apiClient } from '@/lib/api/client';
import { GetDashboardStatsResponseBody } from '@/types/api';

export interface DashboardStats {
  totalBooks: number;
  totalAuthors: number;
  totalCategories: number;
  rootCategoriesCount: number;
  subCategoriesCount: number;
  totalPublishers: number;
  booksBreakdown?: {
    bookOnly: number;
    audioOnly: number;
    both: number;
    neither: number;
    private: {
      total: number;
      bookOnly: number;
      audioOnly: number;
      both: number;
      neither: number;
    };
    public: {
      total: number;
      bookOnly: number;
      audioOnly: number;
      both: number;
    };
  };
}

export const dashboardApi = {
  async getStats(signal?: AbortSignal): Promise<DashboardStats> {
    const res = await apiClient.get<GetDashboardStatsResponseBody>('/admin/api/dashboard/stats', { signal });
    const rootCount = res.categories.roots;
    const totalCat = res.categories.total;
    const subCount = Math.max(0, totalCat - rootCount);

    return {
      totalBooks: res.books.total,
      totalAuthors: res.authors.total,
      totalCategories: totalCat,
      rootCategoriesCount: rootCount,
      subCategoriesCount: subCount,
      totalPublishers: res.publishers.total,
      booksBreakdown: {
        bookOnly: res.books.book_only,
        audioOnly: res.books.audio_only,
        both: res.books.both,
        neither: res.books.neither,
        private: {
          total: res.books.private.total,
          bookOnly: res.books.private.book_only,
          audioOnly: res.books.private.audio_only,
          both: res.books.private.both,
          neither: res.books.private.neither,
        },
        public: {
          total: res.books.public.total,
          bookOnly: res.books.public.book_only,
          audioOnly: res.books.public.audio_only,
          both: res.books.public.both,
        },
      },
    };
  },
};
