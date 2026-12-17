import { http, HttpResponse } from 'msw';
import type { AdminAccount, UserProfile } from '@/types/domain';

const now = new Date().toISOString();
const owner: UserProfile = {
  id: 'demo-owner', name: 'Demo Owner', email: 'admin@tewba.com', role: 'owner',
  avatar: null, pending_email: null, verified_at: now, created_at: now, updated_at: now,
};

function failure(detail: string, status = 422) {
  return HttpResponse.json({ detail, status }, { status });
}

function success() {
  return new HttpResponse(null, { status: 200 });
}

export function createAdminHandlers() {
  const profile = { ...owner };
  const accounts: AdminAccount[] = [profile];
  const roles = new Map([['owner', now], ['admin', now]]);
  const base = '*/admin/api';
  const accountPath = base + '/admin/:id';
  const find = (id: string) => accounts.find(account => account.id === id);

  return [
    http.post(base + '/signout', success),
    http.get(base + '/profile', () => HttpResponse.json(profile)),
    http.patch(base + '/profile', async ({ request }) => {
      const { name } = await request.json() as { name: string };
      profile.name = name;
      return success();
    }),
    http.post(base + '/profile/avatar', async ({ request }) => {
      const file = (await request.formData()).get('avatar');
      if (!file || typeof file === 'string') return failure('Select an image.');
      if (profile.avatar) URL.revokeObjectURL(profile.avatar);
      profile.avatar = URL.createObjectURL(file);
      return success();
    }),
    http.delete(base + '/profile/avatar', () => {
      if (profile.avatar) URL.revokeObjectURL(profile.avatar);
      profile.avatar = null;
      return success();
    }),
    http.patch(base + '/profile/password', success),
    http.post(base + '/profile/email', async ({ request }) => {
      const body = await request.json() as { new_email: string };
      profile.pending_email = body.new_email;
      return success();
    }),
    http.post(base + '/profile/email/verify', async ({ request }) => {
      const { code } = await request.json() as { code: string };
      if (!profile.pending_email || !/^[0-9]{6}$/.test(code)) return failure('Invalid code.');
      profile.email = profile.pending_email;
      profile.pending_email = null;
      return HttpResponse.json({ email: profile.email });
    }),
    http.get(base + '/role', () => HttpResponse.json({
      roles: Array.from(roles, ([name, created_at]) => ({
        name, created_at, admin_count: accounts.filter(account => account.role === name).length,
      })),
    })),
    http.post(base + '/role', async ({ request }) => {
      const { name } = await request.json() as { name: string };
      if (roles.has(name)) return failure('This role already exists.');
      const created_at = new Date().toISOString();
      roles.set(name, created_at);
      return HttpResponse.json({ name, created_at }, { status: 201 });
    }),
    http.delete(base + '/role/:name', ({ params }) => {
      const name = String(params.name);
      if (name === 'owner' || accounts.some(account => account.role === name)) {
        return failure('This role is protected or in use.');
      }
      roles.delete(name);
      return success();
    }),
    http.get(base + '/admin', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const page = Number(query.get('page') || 1);
      const page_size = Number(query.get('page_size') || 10);
      const term = query.get('search')?.toLowerCase() || '';
      const role = query.get('role');
      const matches = accounts.filter(account =>
        (!role || account.role === role) &&
        [account.name, account.email].some(value => value?.toLowerCase().includes(term))
      );
      return HttpResponse.json({
        page, page_size, total: matches.length, admins: matches.slice((page - 1) * page_size, page * page_size),
      });
    }),
    http.get(accountPath, ({ params }) => {
      const account = find(String(params.id));
      return account ? HttpResponse.json(account) : failure('Account not found.', 404);
    }),
    http.post(base + '/admin', async ({ request }) => {
      const { name, email, role } = await request.json() as AdminAccount;
      if (accounts.some(account => account.email === email)) return failure('Email already in use.');
      if (!roles.has(role) || role === 'owner') return failure('Choose an available role.');
      const id = crypto.randomUUID();
      const created_at = new Date().toISOString();
      accounts.push({ id, name, email, role, avatar: null, verified_at: null, created_at, updated_at: created_at });
      return HttpResponse.json({ id }, { status: 201 });
    }),
    http.patch(accountPath + '/role', async ({ params, request }) => {
      const account = find(String(params.id));
      const { role } = await request.json() as { role: string };
      if (!account || account.role === 'owner' || role === 'owner' || !roles.has(role)) {
        return failure('Cannot assign this role.');
      }
      account.role = role;
      return success();
    }),
    http.delete(accountPath, ({ params }) => {
      const account = find(String(params.id));
      if (!account || account === profile || account.role === 'owner') return failure('Cannot delete this account.');
      accounts.splice(accounts.indexOf(account), 1);
      return success();
    }),
    http.post(accountPath + '/transfer-ownership', ({ params }) => {
      const account = find(String(params.id));
      if (!account || account === profile || profile.role !== 'owner') return failure('Transfer unavailable.', 403);
      profile.role = account.role;
      account.role = 'owner';
      return success();
    }),
  ];
}
