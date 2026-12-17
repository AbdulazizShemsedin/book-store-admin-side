'use client';

import { useState, type ReactNode } from 'react';
import { CalendarBlank, Camera, CheckCircle, Clock, EnvelopeSimple, LockKey, User } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminShell } from '@/components/layout/admin-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
        <Card className="flex min-w-0 flex-col overflow-hidden text-center">
          <ProfileBanner />
          <div className="relative -mt-10 flex flex-1 flex-col items-center px-4 pb-6">
            <div className="rounded-[1.25rem] bg-white p-1 shadow-md dark:bg-slate-900">
              <AdminAvatar account={user} large />
            </div>
            <h2 className="mt-4 max-w-full break-words text-xl font-bold tracking-tight">{user.name || user.email}</h2>
            <span className="mt-2 max-w-full break-words rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold capitalize text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-300">
              {user.role}
            </span>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" leftIcon={<Camera size={16} />} onClick={() => setAction('upload')}>
                {user.avatar ? 'Change photo' : 'Upload photo'}
              </Button>
              {user.avatar && (
                <Button size="sm" variant="ghost" className="hover:text-red-700 dark:hover:text-red-300"
                  onClick={() => setAction('remove')}>Remove photo</Button>
              )}
            </div>
          </div>
          {user.created_at && !Number.isNaN(Date.parse(user.created_at)) && (
            <p className="mx-5 flex items-center justify-center gap-2 border-t border-slate-200/80 py-5 text-xs text-slate-600 dark:border-white/10 dark:text-slate-400">
              <CalendarBlank size={16} aria-hidden="true" />
              <time dateTime={user.created_at}>
                Joined {new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </time>
            </p>
          )}
        </Card>

        <Card className="flex min-w-0 flex-col">
          <h2 className="border-b border-slate-200/80 px-5 py-5 text-base font-semibold dark:border-white/10 sm:px-7">
            Account settings
          </h2>
          <div className="flex flex-1 flex-col divide-y divide-slate-200/80 px-5 dark:divide-white/10 sm:px-7">
            <SettingRow icon={<User />} label="Display name" value={user.name || 'No name set'}
              action="Edit name" onClick={() => setAction('name')} />
            <SettingRow icon={<EnvelopeSimple />} label="Email address" value={user.email}
              action="Change email" onClick={() => setAction('email')}
              badge={user.verified_at ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <CheckCircle weight="fill" size={14} /> Verified
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-400/10 dark:text-amber-300">
                  Unverified
                </span>
              )}>
              {pending && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-950 dark:text-amber-200">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-medium"><Clock size={16} /> Verify your new email</p>
                    <p className="mt-1 break-words">We sent a code to <bdi>{pending}</bdi>.</p>
                  </div>
                  <Button size="sm" onClick={() => setAction('verify')}>Enter code</Button>
                </div>
              )}
            </SettingRow>
            <SettingRow icon={<LockKey />} label="Password" value="Changing your password signs you out on other devices."
              action="Change password" onClick={() => setAction('password')} />
          </div>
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

function SettingRow({ icon, label, value, action, onClick, badge, children }: {
  icon: ReactNode;
  label: string;
  value: string;
  action: string;
  onClick: () => void;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-1 flex-col justify-center py-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 flex-[1_1_14rem] items-start gap-3">
          <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-xl text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300 sm:grid">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{label}</h3>
              {badge}
            </div>
            <p dir="auto" className="mt-1 break-words text-sm leading-5 text-slate-600 dark:text-slate-400">{value}</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={onClick}>{action}</Button>
      </div>
      {children}
    </section>
  );
}

function ProfileBanner() {
  return (
    <div aria-hidden="true" className="h-24 bg-gradient-to-br from-[#114b41] via-[#116253] to-[#063a33]">
      <svg viewBox="0 0 360 96" preserveAspectRatio="none" className="h-full w-full" fill="none">
        {[0, 1].map(side => (
          <g key={side} transform={side ? 'translate(360 0) scale(-1 1)' : undefined}>
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={`M-10 ${-6 + i * 8} Q90 ${-10 + i * 6} 180 90`}
                stroke={i === 3 ? '#f3cf80' : '#9eead4'} strokeOpacity={i === 3 ? 0.65 : 0.22} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
