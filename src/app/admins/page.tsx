'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AdminShell } from '@/components/layout/admin-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Pagination } from '@/components/tables/pagination';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/providers/auth-provider';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { adminApi } from '@/features/admin/api';
import { AdminAvatar } from '@/features/admin/admin-avatar';
import { AccountDialog, AdminAction } from '@/features/admin/account-dialog';
import type { UserProfile } from '@/types/domain';

export default function AdminsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user && user.role !== 'owner') router.replace('/dashboard');
  }, [isLoading, user, router]);

  return (
    <AdminShell>
      {!isLoading && user?.role === 'owner' && <Directory key={user.id} user={user} />}
    </AdminShell>
  );
}

function Directory({ user }: { user: UserProfile }) {
  const [tab, setTab] = useState<'Accounts' | 'Roles'>('Accounts');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState('');
  const [action, setAction] = useState<AdminAction>();
  const term = useDebounce(search.trim(), 300);
  const params = { search: term || undefined, role: role || undefined, page, page_size: pageSize };
  const roles = useQuery({
    queryKey: ['admin-roles'],
    queryFn: ({ signal }) => adminApi.roles(signal),
  });
  const accounts = useQuery({
    queryKey: ['admins', params],
    queryFn: ({ signal }) => adminApi.list(params, signal),
    enabled: tab === 'Accounts',
  });
  const detail = useQuery({
    queryKey: ['admins', selected],
    queryFn: ({ signal }) => adminApi.details(selected, signal),
    enabled: !!selected,
    staleTime: 0,
  });
  const account = detail.data;
  const active = tab === 'Accounts' ? accounts : roles;
  const canAssign = roles.data?.some(item => item.name !== 'owner');
  const rows = accounts.data?.admins ?? [];

  return (
    <>
      <PageHeader title="Admins & roles" breadcrumbs={[{ label: 'Administration' }, { label: tab }]}
        actions={
          <Button size="sm" disabled={!!active.error || (tab === 'Accounts' && !canAssign)}
            onClick={() => setAction({ kind: tab === 'Accounts' ? 'create' : 'createRole' })}>
            {tab === 'Accounts' ? 'Add admin' : 'Create role'}
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(['Accounts', 'Roles'] as const).map(label => (
          <Button key={label} size="sm" aria-pressed={tab === label}
            variant={tab === label ? 'primary' : 'secondary'} onClick={() => setTab(label)}>
            {label}
          </Button>
        ))}
      </div>
      <Card className="overflow-hidden">
        {tab === 'Accounts' && (
          <div className="flex flex-wrap items-center gap-3 p-4">
            <div className="w-full sm:max-w-sm">
              <Input type="search" placeholder="Search by name or email" aria-label="Search admins"
                value={search} onChange={event => {
                  setSearch(event.target.value);
                  setPage(1);
                }} />
            </div>
            <select aria-label="Filter by role" value={role}
              className="h-10 max-w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              onChange={event => {
                setRole(event.target.value);
                setPage(1);
              }}>
              <option value="">All roles</option>
              {roles.data?.map(item => <option key={item.name}>{item.name}</option>)}
            </select>
            {roles.error && <button className="text-sm underline" onClick={() => roles.refetch()}>Retry loading roles</button>}
            {roles.isSuccess && !canAssign && <p className="text-sm">Create a role before adding an admin.</p>}
          </div>
        )}
        {active.isLoading ? (
          <div className="flex justify-center p-10"><Spinner /></div>
        ) : active.error ? (
          <ErrorState title={`Could not load ${tab.toLowerCase()}`} message={active.error.message}
            onRetry={() => active.refetch()} />
        ) : tab === 'Accounts' ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-500/5 text-xs uppercase text-slate-500">
                  <tr><th className="p-4">Admin</th><th>Role</th><th>Email status</th><th>Joined</th><th /></tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rows.map(item => (
                    <tr key={item.id}>
                      <td className="flex items-center gap-3 p-4">
                        <AdminAvatar account={item} />
                        <div>
                          <button className="font-semibold hover:underline" onClick={() => setSelected(item.id)}>
                            {item.name || item.email}{item.id === user.id && ' (you)'}
                          </button>
                          <p className="text-xs text-slate-500">{item.email}</p>
                        </div>
                      </td>
                      <td className="pr-5">{item.role}</td>
                      <td className="pr-5">{item.verified_at ? 'Verified' : 'Unverified'}</td>
                      <td>{new Date(item.created_at).toLocaleDateString()}</td>
                      <td className="p-4 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setSelected(item.id)}>View</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <p className="p-8 text-center text-sm">No matching accounts.</p>}
            </div>
            {!!accounts.data?.total && (
              <Pagination currentPage={page} pageSize={pageSize} totalItems={accounts.data.total}
                itemLabel="admins" onPageChange={setPage} onPageSizeChange={size => {
                  setPageSize(size);
                  setPage(1);
                }} />
            )}
          </>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {roles.data?.map(item => (
              <li key={item.name} className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
                <div>
                  <strong className="break-all">{item.name}</strong>
                  <p className="text-xs text-slate-500">
                    {item.admin_count} assigned · Created {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
                {item.name === 'owner' ? <span>Protected</span> : (
                  <Button size="sm" variant="secondary" disabled={item.admin_count > 0}
                    title={item.admin_count ? 'Reassign these admins first' : 'Delete role'}
                    onClick={() => setAction({ kind: 'deleteRole', role: item.name })}>Delete role</Button>
                )}
              </li>
            ))}
            {!roles.data?.length && <li className="p-6">No roles yet.</li>}
          </ul>
        )}
      </Card>
      {selected && !action && (
        <Modal title="Admin account" isOpen onClose={() => setSelected('')}>
          {detail.isLoading && <Spinner />}
          {detail.error && <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} />}
          {account && !detail.error && (
            <div className="space-y-5 text-sm">
              <div className="flex items-center gap-3">
                <AdminAvatar account={account} large />
                <div className="min-w-0 break-words">
                  <strong>{account.name || account.email}</strong>
                  <p>{account.email}</p>
                  <p className="capitalize">{account.role}</p>
                </div>
              </div>
              <p>{account.verified_at ? 'Email verified' : 'Email unverified'} · Joined {new Date(account.created_at).toLocaleDateString()}</p>
              {account.id !== user.id && account.role !== 'owner' && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={!canAssign}
                    onClick={() => setAction({ kind: 'assign', id: account.id, email: account.email })}>Change role</Button>
                  {user.role === 'owner' && (
                    <Button size="sm" variant="secondary"
                      onClick={() => setAction({ kind: 'transfer', id: account.id, email: account.email })}>Transfer ownership</Button>
                  )}
                  <Button size="sm" variant="destructive"
                    onClick={() => setAction({ kind: 'remove', id: account.id, email: account.email })}>Delete account</Button>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
      {action && (
        <AccountDialog action={action} roles={roles.data ?? []} onClose={() => setAction(undefined)}
          onSaved={() => {
            if (action.kind === 'remove' && rows.length === 1 && page > 1) setPage(page - 1);
            if (action.kind === 'deleteRole' && action.role === role) {
              setRole('');
              setPage(1);
            }
            if (action.kind !== 'assign') setSelected('');
            setAction(undefined);
          }} />
      )}
    </>
  );
}
