import { bookPricing } from '@/features/books/api/book-prices';
import { apiClient } from '@/lib/api/client';
import {
  ListSeriesResponseBody,
  CreateSeriesRequestBody,
  CreateSeriesResponseBody,
  ListBookInSeriesAdminResponseBody,
  AddBookToSeriesRequestBody,
} from '@/types/api';
import { Series, SeriesBook } from '@/types/domain';
import { CreateSeriesFormData } from '../schemas/series-schema';

export interface ListSeriesParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface ListSeriesResult {
  series: Series[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ListSeriesBooksParams {
  page?: number;
  pageSize?: number;
}

export interface ListSeriesBooksResult {
  books: SeriesBook[];
  total: number;
  page: number;
  pageSize: number;
}

export const seriesApi = {
  async rename(id: string, name: string): Promise<void> {
    await apiClient.patch(`/admin/api/series/${id}`, { name: name.trim() });
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/admin/api/series/${id}`);
  },

  async updatePosition(seriesId: string, bookId: string, position: number): Promise<void> {
    await apiClient.patch(`/admin/api/series/${seriesId}/book/${bookId}`, { position });
  },

  /**
   * Retrieves paginated series from GET /admin/api/series.
   * Supports client-side search filtering.
   */
  async list(params: ListSeriesParams = {}, signal?: AbortSignal): Promise<ListSeriesResult> {
    const page = params.page || 1;
    const pageSize = params.pageSize || 10;

    const queryParams: Record<string, string | number | undefined> = {
      page,
      page_size: pageSize,
    };
    if (params.search?.trim()) {
      queryParams.search = params.search.trim();
    }

    const response = await apiClient.get<ListSeriesResponseBody>('/admin/api/series', {
      params: queryParams,
      signal,
    });

    let rawSeries = response.series || [];

    // Client-side search filtering when backend does not have a search query parameter
    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      rawSeries = rawSeries.filter((s) => s.name.toLowerCase().includes(q));
    }

    const series: Series[] = rawSeries.map((s) => ({
      id: s.id,
      name: s.name,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    }));

    return {
      series,
      total: response.total ?? series.length,
      page: response.page || page,
      pageSize: response.page_size || pageSize,
    };
  },

  /**
   * Retrieves a single series metadata by ID.
   */
  async getById(seriesId: string, signal?: AbortSignal): Promise<Series> {
    const result = await apiClient.get<{
      id: string;
      name: string;
      book_count: number;
      created_at: string;
      updated_at: string;
    }>(`/admin/api/series/${seriesId}`, { signal });
    return {
      id: result.id,
      name: result.name,
      bookCount: result.book_count,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
    };
  },

  /**
   * Creates a new series via POST /admin/api/series.
   */
  async create(data: CreateSeriesFormData): Promise<{ id: string }> {
    const payload: CreateSeriesRequestBody = {
      name: data.name.trim(),
    };
    const response = await apiClient.post<CreateSeriesResponseBody>('/admin/api/series', payload);
    return { id: response.id };
  },

  /**
   * Lists all books in a series sorted by volume position via GET /admin/api/series/{series_id}/book.
   */
  async listBooks(
    seriesId: string,
    params: ListSeriesBooksParams = {},
    signal?: AbortSignal
  ): Promise<ListSeriesBooksResult> {
    const page = params.page || 1;
    const pageSize = params.pageSize || 50;

    const queryParams: Record<string, string | number | undefined> = {
      page,
      page_size: pageSize,
    };

    const response = await apiClient.get<ListBookInSeriesAdminResponseBody>(
      `/admin/api/series/${seriesId}/book`,
      {
        params: queryParams,
        signal,
      }
    );

    const rawBooks = response.books || [];
    const books: SeriesBook[] = rawBooks
      .map((b) => ({
        id: b.id,
        name: b.name,
        position: b.position,
        ...bookPricing(b),
        author: b.author,
        rating: b.rating,
        thumbnail: b.thumbnail,
      }))
      .sort((a, b) => a.position - b.position);

    return {
      books,
      total: response.total ?? books.length,
      page: response.page || page,
      pageSize: response.page_size || pageSize,
    };
  },

  /**
   * Adds or reassigns a book to a series at a given volume position
   * via POST /admin/api/series/{series_id}/book.
   */
  async addBook(seriesId: string, data: { bookId: string; position: number }): Promise<void> {
    const payload: AddBookToSeriesRequestBody = {
      book_id: data.bookId,
      position: data.position,
    };
    await apiClient.post(`/admin/api/series/${seriesId}/book`, payload);
  },

  /**
   * Removes a book from a series via DELETE /admin/api/series/{series_id}/book/{book_id}.
   */
  async removeBook(seriesId: string, bookId: string): Promise<void> {
    await apiClient.delete(`/admin/api/series/${seriesId}/book/${bookId}`);
  },
};
