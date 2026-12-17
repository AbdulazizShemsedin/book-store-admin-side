import React from 'react';
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import CategoriesPage from './page';

vi.mock('@/components/layout/admin-shell', () => ({
  AdminShell: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));

afterEach(() => { vi.restoreAllMocks(); });

it('requires confirmation, allows cancellation and keeps a rejected deletion open for retry', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const list = vi.spyOn(apiClient, 'get').mockResolvedValue({
    total: 1, categories: [{ id: 'c1', name: 'History' }],
  });
  const remove = vi.spyOn(apiClient, 'delete')
    .mockRejectedValueOnce(new Error('Category in use'))
    .mockResolvedValueOnce(undefined);
  render(<QueryClientProvider client={client}><CategoriesPage /></QueryClientProvider>);

  fireEvent.click(await screen.findByLabelText('Delete History'));
  fireEvent.click(screen.getByText('Cancel'));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Delete History'));
  fireEvent.click(screen.getByText('Delete category'));
  expect(await screen.findByText('Category in use')).toBeTruthy();
  expect(remove).toHaveBeenCalledWith('/admin/api/category/c1');

  list.mockResolvedValue({ total: 0, categories: [] });
  fireEvent.click(screen.getByText('Delete category'));
  await waitFor(() => expect(screen.queryByText('Delete category?')).toBeNull());
  expect(screen.queryByLabelText('Delete History')).toBeNull();
  expect(remove).toHaveBeenCalledTimes(2);
});
