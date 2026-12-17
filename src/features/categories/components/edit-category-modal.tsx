import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { categoriesApi } from '../api/categories-api';
import { CATEGORIES_QUERY_KEY, useAllCategories } from '../hooks/use-categories';
import { buildCategoryTree, flattenCategoryTree } from '../utils/category-tree';

interface Props {
  id: string;
  onClose: () => void;
  onSaved: () => void;
}

export function EditCategoryModal({ id, onClose, onSaved }: Props) {
  const client = useQueryClient();
  const [parent, setParent] = useState<string>();
  const { data, error } = useQuery({
    queryKey: [CATEGORIES_QUERY_KEY, 'detail', id],
    queryFn: ({ signal }) => categoriesApi.getById(id, signal),
    gcTime: 0,
  });
  const tree = useAllCategories();
  const nodes = flattenCategoryTree(buildCategoryTree(tree.data ?? []));
  const excluded = new Set([id]);
  const parents = nodes.filter(node => {
    if (node.parentId && excluded.has(node.parentId)) excluded.add(node.id);
    return !excluded.has(node.id) && node.depth < 5;
  });

  const save = useMutation({
    mutationFn: (name: string) => {
      const changed = parent !== undefined && parent !== (data?.parent_id ?? '');
      return categoriesApi.update(id, name, changed ? parent || null : undefined);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: [CATEGORIES_QUERY_KEY] });
      toast.success('Category updated.');
      onSaved();
    },
  });

  return (
    <Modal isOpen title="Edit category" onClose={() => !save.isPending && onClose()}>
      {error && <p role="alert">{error.message}</p>}
      {!data && !error && <p>Loading category…</p>}
      {data && (
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          save.mutate(String(new FormData(event.currentTarget).get('name')));
        }}>
          <Input label="Category name" name="name" defaultValue={data.name} required
            maxLength={128} pattern=".*\S.*" disabled={save.isPending} />
          <label className="block text-sm font-medium">
            Parent category
            <select
              className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
              value={parent ?? data.parent_id ?? ''}
              onChange={event => setParent(event.target.value)}
              disabled={tree.isLoading || save.isPending}
            >
              <option value="">Root category</option>
              {data.parent_id && !parents.some(node => node.id === data.parent_id) && (
                <option value={data.parent_id}>{data.parent_name || 'Current parent'}</option>
              )}
              {parents.map(node => <option key={node.id} value={node.id}>{node.fullPath}</option>)}
            </select>
          </label>
          {tree.error && <p role="alert">{tree.error.message}</p>}
          {save.error && <p role="alert" className="text-sm text-red-600">{save.error.message}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={save.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>Save changes</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
