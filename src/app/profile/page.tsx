'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminShell } from '@/components/layout/admin-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/providers/auth-provider';
import { profileApi } from '@/features/admin/api';
import { AdminAvatar } from '@/features/admin/admin-avatar';
import { ActionDialog } from '@/features/admin/action-dialog';
import type { UserProfile } from '@/types/domain';

const actions = {
  name: 'Edit name',
  upload: 'Upload photo',
  remove: 'Remove photo',
  password: 'Change password',
  email: 'Change email',
  verify: 'Verify email',
};

type Action = keyof typeof actions;

export default function ProfilePage() {
  const { user } = useAuth();
  return <AdminShell>{user && <Profile key={user.id} user={user} />}</AdminShell>;
}

function Profile({ user }: { user: UserProfile }) {
  const client = useQueryClient();
  const [action, setAction] = useState<Action>();
  const pending = user.pending_email;

  async function submit(data: FormData) {
    const password = String(data.get('password') ?? '');
    switch (action) {
      case 'name':
        await profileApi.rename(String(data.get('name')).trim());
        break;
      case 'upload':
        await profileApi.upload(data.get('avatar') as File);
        break;
      case 'remove':
        await profileApi.removeAvatar();
        break;
      case 'password': {
        const next = String(data.get('new_password'));
        if (next !== data.get('confirm')) throw new Error('The new passwords do not match.');
        await profileApi.changePassword(password, next);
        break;
      }
      case 'email': {
        const email = String(data.get('email')).trim();
        await profileApi.requestEmail(email, password);
        client.setQueryData(['admin-profile'], { ...user, pending_email: email });
        break;
      }
      case 'verify': {
        const result = await profileApi.verifyEmail(String(data.get('code')));
        client.setQueryData(['admin-profile'], { ...user, email: result.email, pending_email: null });
        break;
      }
    }
    setAction(action === 'email' ? 'verify' : undefined);
    toast.success(action === 'email' ? 'Verification code sent.' : 'Profile updated.');
    await client.invalidateQueries({ queryKey: ['admin-profile'] });
  }

  return (
    <>
      <PageHeader title="My profile" breadcrumbs={[{ label: 'Account' }, { label: 'My profile' }]} />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-5">
            <AdminAvatar account={user} large />
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl font-bold">{user.name || user.email}</h2>
              <p className="mt-1 text-sm capitalize text-emerald-800 dark:text-emerald-300">{user.role}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setAction('upload')}>Upload photo</Button>
                {user.avatar && <Button size="sm" variant="ghost" onClick={() => setAction('remove')}>Remove photo</Button>}
              </div>
            </div>
            <Button size="sm" onClick={() => setAction('name')}>Edit name</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Sign-in details" />
          <CardContent className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Email · {user.verified_at ? 'Verified' : 'Unverified'}</h3>
                <p className="break-all">{user.email}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setAction('email')}>Change email</Button>
            </div>
            {pending && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-500/10 p-3">
                <span className="break-all">Pending verification · {pending}</span>
                <Button size="sm" onClick={() => setAction('verify')}>Enter code</Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
              <h3 className="font-semibold">Password</h3>
              <Button size="sm" variant="secondary" onClick={() => setAction('password')}>Change password</Button>
            </div>
          </CardContent>
        </Card>
      </div>
      {action && (
        <ActionDialog key={action} title={actions[action]} onClose={() => setAction(undefined)}
          submitLabel={action === 'email' ? 'Send verification code' : action === 'name' ? 'Save name' : actions[action]}
          destructive={action === 'remove'} onSubmit={submit}>
          {action === 'name' && <Input label="Name" name="name" required pattern=".*\S.*" maxLength={128} defaultValue={user.name ?? ''} />}
          {action === 'upload' && <Input type="file" name="avatar" label="Profile photo" required accept="image/png,image/jpeg,image/webp" />}
          {action === 'remove' && <p>Remove your current profile photo?</p>}
          {action === 'email' && <Input label="New email" name="email" type="email" maxLength={255} required />}
          {(action === 'password' || action === 'email') && (
            <Input label="Current password" name="password" type="password" autoComplete="current-password" minLength={8} required />
          )}
          {action === 'password' && (
            <>
              <Input label="New password" name="new_password" type="password" autoComplete="new-password" required minLength={8} />
              <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
              <p>Changing your password signs you out on other devices.</p>
            </>
          )}
          {action === 'verify' && (
            <Input label="Six-digit code" name="code" inputMode="numeric" autoComplete="one-time-code"
              helperText={`Enter the code sent to ${pending}.`} pattern="[0-9]{6}" required maxLength={6} />
          )}
        </ActionDialog>
      )}
    </>
  );
}
