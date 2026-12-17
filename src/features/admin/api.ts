import { apiClient } from '@/lib/api/client';
import type { AdminAccount, AdminRole } from '@/types/domain';

const profile = '/admin/api/profile';
const accounts = '/admin/api/admin';
const roles = '/admin/api/role';

export const profileApi = {
  rename(name: string) {
    return apiClient.patch<void>(profile, { name });
  },
  upload(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPEG, PNG or WebP image.');
    }
    const body = new FormData();
    body.append('avatar', file);
    return apiClient.post<void>(profile + '/avatar', body);
  },
  removeAvatar() {
    return apiClient.delete<void>(profile + '/avatar');
  },
  changePassword(oldPassword: string, newPassword: string) {
    return apiClient.patch<void>(profile + '/password', {
      old_password: oldPassword,
      new_password: newPassword,
    });
  },
  requestEmail(email: string, password: string) {
    return apiClient.post<void>(profile + '/email', { new_email: email, password });
  },
  verifyEmail(code: string) {
    return apiClient.post<{ email: string }>(profile + '/email/verify', { code });
  },
};

export interface AdminListParams {
  page: number;
  page_size: number;
  search?: string;
  role?: string;
}

interface AdminList {
  admins: AdminAccount[] | null;
  total: number;
  page: number;
  page_size: number;
}

export const adminApi = {
  list(params: AdminListParams, signal?: AbortSignal) {
    return apiClient.get<AdminList>(accounts, { params: { ...params }, signal });
  },
  details(id: string, signal?: AbortSignal) {
    return apiClient.get<AdminAccount>(accounts + '/' + id, { signal });
  },
  create(data: { name: string; email: string; password: string; role: string }) {
    return apiClient.post<{ id: string }>(accounts, data);
  },
  changeRole(id: string, role: string) {
    return apiClient.patch<void>(`${accounts}/${id}/role`, { role });
  },
  remove(id: string) {
    return apiClient.delete<void>(accounts + '/' + id);
  },
  transfer(id: string, password: string) {
    return apiClient.post<void>(`${accounts}/${id}/transfer-ownership`, { password });
  },
  async roles(signal?: AbortSignal) {
    const data = await apiClient.get<{ roles: AdminRole[] | null }>(roles, { signal });
    return data.roles ?? [];
  },
  createRole(name: string) {
    return apiClient.post<{ name: string; created_at: string }>(roles, { name });
  },
  deleteRole(name: string) {
    return apiClient.delete<void>(roles + '/' + encodeURIComponent(name));
  },
};
