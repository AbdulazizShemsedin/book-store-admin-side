import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { LocalizedNamesModal } from './localized-names-modal';
import { AuthorEditModal } from '@/features/authors/components/author-edit-modal';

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
  expect(screen.getByRole('combobox', { name: 'Language' })).toBeDisabled();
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

it('saves a language from Edit Author without submitting or resetting the profile', async () => {
  const client = new QueryClient();
  const list = vi.spyOn(apiClient, 'get').mockResolvedValue({ total: 0, names: [] });
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
  const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({});
  render(
    <QueryClientProvider client={client}>
      <AuthorEditModal author={{ id: '123', name: 'Author' }} isOpen onClose={() => {}} />
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByLabelText(/Author Full Name/i), { target: { value: 'Draft' } });
  expect(list).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Localized names' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  const language = screen.getByRole('combobox', { name: 'Language' });
  fireEvent.change(language, { target: { value: 'am' } });
  fireEvent.change(screen.getByLabelText(/^Localized name\*/i), { target: { value: 'ደራሲ' } });
  fireEvent.click(screen.getByText('Save name'));
  await waitFor(() => expect(put).toHaveBeenCalledWith('/admin/api/author/123/names/am', { name: 'ደራሲ' }));
  await waitFor(() => expect(screen.getByText('Profile')).toBeEnabled());
  fireEvent.click(screen.getByText('Profile'));
  expect(screen.getByLabelText(/Author Full Name/i)).toHaveValue('Draft');
  expect(patch).not.toHaveBeenCalled();
  client.clear();
});

it('validates other language tags and supports regional names', async () => {
  const client = new QueryClient();
  vi.spyOn(apiClient, 'get').mockResolvedValue({ total: 0, names: [] });
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
  render(
    <QueryClientProvider client={client}>
      <LocalizedNamesModal resource="author" item={{ id: '123', name: 'Author' }} onClose={() => {}} />
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'other' } });
  const tag = screen.getByLabelText(/^Language tag/i);
  fireEvent.change(tag, { target: { value: 'en_US' } });
  fireEvent.change(screen.getByLabelText(/^Localized name\*/i), { target: { value: 'Name' } });
  fireEvent.click(screen.getByText('Save name'));
  await screen.findByRole('alert');
  expect(put).not.toHaveBeenCalled();
  fireEvent.change(tag, { target: { value: 'en-us' } });
  fireEvent.click(screen.getByText('Save name'));
  await waitFor(() => expect(put).toHaveBeenCalledWith('/admin/api/author/123/names/en-US', { name: 'Name' }));
  client.clear();
});
