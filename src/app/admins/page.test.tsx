import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/providers/auth-provider';
import { Header } from '@/components/layout/header';
import { authService } from '@/lib/auth/auth-service';
import { adminApi } from '@/features/admin/api';
import AdminsPage from './page';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/providers/sidebar-provider', () => ({ useSidebar: () => ({}) }));
vi.mock('@/components/layout/theme-toggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/components/layout/admin-shell', () => ({
  AdminShell: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));

afterEach(() => {
  authService.clearLocalSession();
  vi.restoreAllMocks();
  router.replace.mockClear();
});

function openPage(role: string) {
  const client = new QueryClient();
  const user = {
    id: '1', name: 'Current', email: 'current@example.org', role, pending_email: null,
    avatar: null, verified_at: null, created_at: '2026-01-01', updated_at: '2026-01-01',
  };
  const target = { ...user, id: '2', role: 'admin', name: 'Target', email: 'target@example.org' };
  document.cookie = 'tewba_session_active=true; path=/';
  const profile = vi.spyOn(authService, 'profile').mockResolvedValue(user);
  vi.spyOn(adminApi, 'roles').mockResolvedValue([]);
  vi.spyOn(adminApi, 'list').mockResolvedValue({ admins: [target], total: 1, page: 1, page_size: 10 });
  vi.spyOn(adminApi, 'details').mockResolvedValue(target);
  render(
    <QueryClientProvider client={client}>
      <AuthProvider><Header /><AdminsPage /></AuthProvider>
    </QueryClientProvider>
  );
  expect(adminApi.list).not.toHaveBeenCalled();
  expect(adminApi.roles).not.toHaveBeenCalled();
  return { client, profile, user };
}

it.each(['admin', 'editor'])('blocks direct navigation and hides the menu for %s', async role => {
  openPage(role);
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dashboard'));
  fireEvent.click(screen.getByLabelText('User account menu'));
  expect(screen.getByText('My profile')).toBeVisible();
  expect(screen.queryByText('Admins & roles')).toBeNull();
  expect(adminApi.list).not.toHaveBeenCalled();
  expect(adminApi.roles).not.toHaveBeenCalled();
  expect(adminApi.details).not.toHaveBeenCalled();
});

it('grants owner access and revokes it on ownership transfer without reloading the directory', async () => {
  const { client, profile, user } = openPage('owner');
  vi.spyOn(adminApi, 'transfer').mockResolvedValue(undefined);
  await screen.findByText('View');
  expect(router.replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('User account menu'));
  expect(screen.getByRole('link', { name: 'Admins & roles' })).toHaveAttribute('href', '/admins');
  fireEvent.click(screen.getByLabelText('User account menu'));
  fireEvent.click(screen.getByText('View'));
  fireEvent.click(await screen.findByText('Transfer ownership'));
  profile.mockResolvedValue({ ...user, role: 'admin' });
  fireEvent.change(screen.getByLabelText(/Your password/), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Transfer ownership' }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dashboard'));
  await waitFor(() => expect(screen.queryByText('View')).toBeNull());
  expect(profile).toHaveBeenCalledTimes(2);
  expect(adminApi.list).toHaveBeenCalledTimes(1);
  expect(adminApi.roles).toHaveBeenCalledTimes(1);
  expect(client.getQueriesData({ queryKey: ['admins'] })).toEqual([]);
  expect(client.getQueriesData({ queryKey: ['admin-roles'] })).toEqual([]);
});
