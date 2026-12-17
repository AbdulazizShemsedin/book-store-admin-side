import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { authService } from '@/lib/auth/auth-service';
import { createAdminHandlers } from '../../../tests/api/admin-handlers';
import { adminApi, profileApi } from './api';

const server = setupServer(...createAdminHandlers());

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers(...createAdminHandlers());
  authService.clearLocalSession();
});
afterAll(() => server.close());

it('loads the server identity after an empty sign-in response and clears the marker on sign-out', async () => {
  server.use(http.post('*/admin/api/signin', () => new HttpResponse(null, { status: 200 })));
  const user = await authService.signin('demo@example.org', 'test-password');
  expect(user).toMatchObject({ id: 'demo-owner', role: 'owner', name: 'Demo Owner' });
  expect(document.cookie).toContain('tewba_session_active=true');
  await authService.signout();
  expect(document.cookie).not.toContain('tewba_session_active');
});

it('keeps a failed profile lookup from creating a local session', async () => {
  server.use(
    http.post('*/admin/api/signin', () => new HttpResponse(null, { status: 200 })),
    http.get('*/admin/api/profile', () => new HttpResponse(null, { status: 503 }))
  );
  await expect(authService.signin('demo@example.org', 'test-password')).rejects.toMatchObject({ status: 503 });
  expect(document.cookie).not.toContain('tewba_session_active');
});

it('keeps the current email until verification and preserves leading zeros in the code', async () => {
  await profileApi.rename('Updated name');
  await profileApi.requestEmail('new@example.org', 'test-password');
  expect(await authService.profile()).toMatchObject({
    name: 'Updated name', email: 'admin@tewba.com', pending_email: 'new@example.org',
  });
  await profileApi.verifyEmail('012345');
  expect(await authService.profile()).toMatchObject({ email: 'new@example.org', pending_email: null });
});

it('creates, filters, reassigns and removes an account before deleting its role', async () => {
  await adminApi.createRole('catalog_editor');
  const { id } = await adminApi.create({
    name: 'Editor', role: 'catalog_editor', email: 'editor@example.org', password: 'test-password',
  });
  const list = await adminApi.list({ page: 1, page_size: 10, role: 'catalog_editor', search: 'edit' });
  expect(list.total).toBe(1);
  expect(list.admins?.[0].id).toBe(id);
  expect(await adminApi.roles()).toContainEqual(expect.objectContaining({ name: 'catalog_editor', admin_count: 1 }));
  await expect(adminApi.deleteRole('catalog_editor')).rejects.toMatchObject({ status: 422 });
  await adminApi.changeRole(id, 'admin');
  expect((await adminApi.details(id)).role).toBe('admin');
  await adminApi.remove(id);
  await expect(adminApi.details(id)).rejects.toMatchObject({ status: 404 });
  await adminApi.deleteRole('catalog_editor');
  expect((await adminApi.roles()).some(role => role.name === 'catalog_editor')).toBe(false);
});

it('refreshes the owner identity after a transfer', async () => {
  const { id } = await adminApi.create({
    name: 'New owner', role: 'admin', email: 'new@example.org', password: 'test-password',
  });
  await adminApi.transfer(id, 'test-password');
  expect((await adminApi.details(id)).role).toBe('owner');
  expect((await authService.profile()).role).toBe('admin');
});
