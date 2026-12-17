import { useState, type ReactNode } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface Props {
  title: string;
  submitLabel: string;
  destructive?: boolean;
  children: ReactNode;
  onClose: () => void;
  onSubmit: (data: FormData) => Promise<void>;
}

export function ActionDialog({ title, submitLabel, destructive, children, onClose, onSubmit }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <Modal isOpen title={title} onClose={() => !pending && onClose()}>
      <form className="space-y-5 text-sm" onSubmit={async event => {
        event.preventDefault();
        if (pending) return;
        const data = new FormData(event.currentTarget);
        setPending(true);
        setError('');
        try {
          await onSubmit(data);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Could not save this change.');
        } finally {
          setPending(false);
        }
      }}>
        <fieldset className="space-y-4" disabled={pending}>{children}</fieldset>
        {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={destructive ? 'destructive' : 'primary'} isLoading={pending}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
