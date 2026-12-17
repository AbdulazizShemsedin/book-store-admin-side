import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { authService } from '@/lib/auth/auth-service';
import { adminApi, profileApi } from './api';

afterEach(() => {
  vi.restoreAllMocks();
  authService.clearLocalSession();
});

it('sets the session marker after profile lookup and clears it on sign-out', async () => {
  vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);
  const user = { id: '1', role: 'admin', email: 'admin@example.org' };
  vi.spyOn(apiClient, 'get').mockResolvedValue(user);
  expect(await authService.signin(user.email, 'test-password')).toEqual(user);
  expect(document.cookie).toContain('tewba_session_active=true');
  await authService.signout();
  expect(document.cookie).not.toContain('tewba_session_active');
});

it('keeps a failed profile lookup from creating a local session', async () => {
  vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);
  vi.spyOn(apiClient, 'get').mockRejectedValue({ status: 503 });
  await expect(authService.signin('admin@example.org', 'test-password')).rejects.toMatchObject({ status: 503 });
  expect(document.cookie).not.toContain('tewba_session_active');
});

it('preserves leading zeros when verifying an email change', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);
  await profileApi.verifyEmail('012345');
  expect(post).toHaveBeenCalledWith('/admin/api/profile/email/verify', { code: '012345' });
});

it('encodes role names and propagates rejected deletions', async () => {
  const remove = vi.spyOn(apiClient, 'delete').mockRejectedValue({ status: 422 });
  await expect(adminApi.deleteRole('catalog editor')).rejects.toMatchObject({ status: 422 });
  expect(remove).toHaveBeenCalledWith('/admin/api/role/catalog%20editor');
});

it('sends ownership confirmation to the selected account', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(undefined);
  await adminApi.transfer('123', 'test-password');
  expect(post).toHaveBeenCalledWith('/admin/api/admin/123/transfer-ownership', { password: 'test-password' });
});
