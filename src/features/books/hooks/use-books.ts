import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { booksApi, ListBooksParams, ListBooksResult } from '../api/books-api';
import { BookFormData } from '../schemas/book-schema';
import { UpdateBookRequestBody } from '@/types/api';

export const BOOKS_QUERY_KEY = 'books';

export function useBooks(
  params: ListBooksParams = {},
  options?: { enabled?: boolean }
) {
  const page = params.page || 1;
  const pageSize = params.pageSize || 10;
  const search = params.search || '';
  const status = params.status || '';
  const authorId = params.authorId || '';
  const language = params.language || '';
  const hasAudio = params.hasAudio;

  return useQuery({
    queryKey: [
      BOOKS_QUERY_KEY,
      { page, pageSize, search, status, authorId, language, hasAudio },
    ],
    queryFn: ({ signal }) =>
      booksApi.list(
        { page, pageSize, search, status, authorId, language, hasAudio },
        signal
      ),
    placeholderData: (prev) => prev,
    enabled: options?.enabled ?? true,
  });
}

export function useBook(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [BOOKS_QUERY_KEY, id],
    queryFn: async () => {
      const book = await booksApi.getById(id);
      if (book.language) return book;
      // The admin detail contract can omit the language provided by the catalog.
      const lists = client.getQueriesData<ListBooksResult>({ queryKey: [BOOKS_QUERY_KEY] });
      for (const [, list] of lists) {
        const match = list?.books?.find(item => item.id === id);
        if (match?.language) return { ...book, language: match.language };
      }
      return book;
    },
    enabled: Boolean(id),
  });
}

export function useCreateBook(onSuccessCallback?: (bookId: string) => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: BookFormData & { coverFile?: File; bookFile?: File; audioFile?: File }) =>
      booksApi.create(data),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: [BOOKS_QUERY_KEY] });
      if (onSuccessCallback) {
        onSuccessCallback(result.id);
      }
    },
  });
}

export function useUpdateBook(bookId: string, onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateBookRequestBody) => booksApi.update(bookId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BOOKS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [BOOKS_QUERY_KEY, bookId] });
      if (onSuccessCallback) {
        onSuccessCallback();
      }
    },
  });
}
