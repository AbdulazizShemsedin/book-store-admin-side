import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { LocalizedNamesModal } from './localized-names-modal';

afterEach(() => {
  vi.restoreAllMocks();
});

it.each(['author', 'category'] as const)('manages localized names for a %s', async resource => {
  const client = new QueryClient();
  const path = '/admin/api/' + resource + '/123/names';
  const list = vi.spyOn(apiClient, 'get').mockResolvedValue({
    total: 1, names: [{ language: 'am', name: 'ታሪክ' }],
  });
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
  const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({});
  render(
    <QueryClientProvider client={client}>
      <LocalizedNamesModal item={{ id: '123', name: 'History' }} resource={resource} onClose={() => {}} />
    </QueryClientProvider>
  );
  await screen.findByText('ታሪክ');
  expect(list).toHaveBeenCalledWith(path, expect.objectContaining({
    params: expect.objectContaining({ page: 1, page_size: 5 }),
  }));
  fireEvent.click(screen.getByText('Edit'));
  fireEvent.change(screen.getByLabelText(/^Localized name\*/i), { target: { value: 'አዲስ' } });
  fireEvent.click(screen.getByText('Save name'));
  await waitFor(() => expect(put).toHaveBeenCalledWith(path + '/am', { name: 'አዲስ' }));
  await waitFor(() => expect(screen.getByText('Remove')).toBeEnabled());
  fireEvent.click(screen.getByText('Remove'));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Remove name'));
  await waitFor(() => expect(remove).toHaveBeenCalledWith(path + '/am'));
  client.clear();
});
