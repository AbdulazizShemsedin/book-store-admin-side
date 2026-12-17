import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { ActionDialog } from './action-dialog';
import { adminApi } from './api';
import type { AdminRole } from '@/types/domain';

export type AdminAction =
  | { kind: 'create' | 'createRole' }
  | { kind: 'deleteRole'; role: string }
  | { kind: 'assign' | 'remove' | 'transfer'; id: string; email: string };

interface Props {
  action: AdminAction;
  roles: AdminRole[];
  onClose: () => void;
  onSaved: () => void;
}

const labels = {
  create: 'Create admin',
  createRole: 'Create role',
  deleteRole: 'Delete role',
  assign: 'Change role',
  remove: 'Delete account',
  transfer: 'Transfer ownership',
};

export function AccountDialog({ action, roles, onClose, onSaved }: Props) {
  const router = useRouter();
  const client = useQueryClient();
  const kind = action.kind;
  const needsRole = kind === 'create' || kind === 'assign';
  const options = roles.filter(role => role.name !== 'owner');
  const destructive = kind === 'remove' || kind === 'transfer' || kind === 'deleteRole';

  async function submit(data: FormData) {
    const name = String(data.get('name') ?? '').trim();
    const role = String(data.get('role') ?? '');
    const password = String(data.get('password') ?? '');
    switch (action.kind) {
      case 'create':
        await adminApi.create({ name, role, password, email: String(data.get('email')).trim() });
        break;
      case 'createRole':
        await adminApi.createRole(name);
        break;
      case 'deleteRole':
        await adminApi.deleteRole(action.role);
        break;
      case 'assign':
        await adminApi.changeRole(action.id, role);
        break;
      case 'remove':
        await adminApi.remove(action.id);
        break;
      case 'transfer':
        await adminApi.transfer(action.id, password);
        break;
    }
    toast.success(kind === 'transfer' ? 'Ownership transferred.' : 'Changes saved.');
    if (kind === 'transfer') {
      // Resetting the profile dismisses the whole directory, including this dialog.
      // Closing just the dialog first would remount the account queries.
      const refresh = client.resetQueries({ queryKey: ['admin-profile'] });
      client.removeQueries({ queryKey: ['admins'] });
      client.removeQueries({ queryKey: ['admin-roles'] });
      router.replace('/dashboard');
      await refresh;
      return;
    }
    onSaved();
    client.invalidateQueries({ queryKey: ['admins'] });
    client.invalidateQueries({ queryKey: ['admin-roles'] });
  }

  return (
    <ActionDialog title={labels[kind]} submitLabel={labels[kind]} destructive={destructive}
      onSubmit={submit} onClose={onClose}>
      {kind === 'create' && (
        <>
          <Input name="name" label="Full name" required maxLength={128} pattern=".*\S.*" />
          <Input name="email" type="email" label="Email" autoComplete="off" required maxLength={255} />
          <Input name="password" type="password" autoComplete="new-password" label="Initial password"
            required minLength={8} helperText="At least 8 characters" />
        </>
      )}
      {action.kind === 'assign' && <p>Choose a new role for {action.email}.</p>}
      {needsRole && (
        <label className="block text-sm font-medium">
          Role
          <select required defaultValue="" name="role"
            className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
            <option value="" disabled>Select a role</option>
            {options.map(role => <option key={role.name} value={role.name}>{role.name}</option>)}
          </select>
          {!options.length && <span>Create a role before assigning it.</span>}
        </label>
      )}
      {kind === 'createRole' && (
        <Input label="Role name" name="name" required maxLength={255} pattern="[a-z0-9_\-]+"
          helperText="Use lowercase letters, numbers, hyphens and underscores." />
      )}
      {action.kind === 'deleteRole' && <p>Delete the role “{action.role}”?</p>}
      {action.kind === 'remove' && <p>Delete the admin account for {action.email}? They will lose sign-in access.</p>}
      {action.kind === 'transfer' && (
        <>
          <p>Make <strong>{action.email}</strong> the owner? You will give up your owner role.</p>
          <Input type="password" label="Your password" autoComplete="current-password" name="password" required minLength={8} />
        </>
      )}
    </ActionDialog>
  );
}
