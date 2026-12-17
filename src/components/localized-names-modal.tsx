'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { languageTag } from '@/lib/utils/language-tag';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Modal } from './ui/modal';

interface LocalizedName {
  language: string;
  name: string;
}

interface Props {
  resource: 'author' | 'category';
  item: { id: string; name: string };
  onClose: () => void;
}

export function LocalizedNamesModal({ resource, item, onClose }: Props) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const query = useDebounce(search.trim(), 300);
  const [editing, setEditing] = useState<LocalizedName>();
  const [removing, setRemoving] = useState<LocalizedName>();
  const [language, setLanguage] = useState('');
  const [name, setName] = useState('');
  const path = `/admin/api/${resource}/${item.id}/names`;
  const pageSize = 5;
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: [path, query, page],
    queryFn: ({ signal }) => apiClient.get<{ names: LocalizedName[] | null; total: number }>(
      path, { params: { page, page_size: pageSize, search: query || undefined }, signal }
    ),
  });
  const rows = data?.names ?? [];
  const save = useMutation({
    mutationFn: async (action: 'save' | 'remove') => {
      const tag = removing?.language ?? editing?.language ?? languageTag(language);
      if (!tag) throw new Error('Enter a valid language tag such as am, om or en-US.');
      const endpoint = path + '/' + encodeURIComponent(tag);
      if (action === 'remove') {
        await apiClient.delete(endpoint);
      } else {
        if (!name.trim()) throw new Error('Enter a name.');
        await apiClient.put(endpoint, { name: name.trim() });
      }
    },
    onSuccess: (_, action) => {
      client.invalidateQueries({ queryKey: [path] });
      client.invalidateQueries({ queryKey: [resource === 'author' ? 'authors' : 'categories'] });
      client.invalidateQueries({ queryKey: ['books'] });
      if (resource === 'author') {
        client.invalidateQueries({ queryKey: ['series-books'] });
        client.invalidateQueries({ queryKey: ['reports', 'top-sellers'] });
      }
      if (action === 'remove' && rows.length === 1 && page > 1) setPage(page - 1);
      toast.success(action === 'remove' ? 'Localized name removed.' : 'Localized name saved.');
      reset();
    },
  });

  function reset(row?: LocalizedName) {
    save.reset();
    setRemoving(undefined);
    setEditing(row);
    setLanguage(row?.language ?? '');
    setName(row?.name ?? '');
  }

  return (
    <Modal isOpen title="Localized names" subtitle={item.name} maxWidth="lg"
      onClose={() => !save.isPending && onClose()}>
      <div className="space-y-4 text-sm">
        {removing ? (
          <>
            <p>Remove “{removing.name}” ({removing.language}) from {item.name}?</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={save.isPending} onClick={() => reset()}>Cancel</Button>
              <Button variant="destructive" isLoading={save.isPending} onClick={() => save.mutate('remove')}>
                Remove name
              </Button>
            </div>
          </>
        ) : (
          <>
            <form className="space-y-3" onSubmit={event => {
              event.preventDefault();
              save.mutate('save');
            }}>
              <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
                <Input label="Language tag" placeholder="e.g. am" required value={language}
                  disabled={!!editing || save.isPending} onChange={event => setLanguage(event.target.value)} />
                <Input label="Localized name" dir="auto" required maxLength={128} value={name}
                  disabled={save.isPending} onChange={event => setName(event.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                {editing && <Button type="button" variant="secondary" disabled={save.isPending}
                  onClick={() => reset()}>Cancel edit</Button>}
                <Button type="submit" isLoading={save.isPending}>Save name</Button>
              </div>
              <p className="text-xs text-slate-500">Saving replaces any existing name for this language.</p>
            </form>
            <Input type="search" aria-label="Search localized names" placeholder="Search localized names"
              value={search} onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }} />
            {isLoading && <p>Loading names…</p>}
            {error && <p role="alert">{error.message} <button onClick={() => refetch()}>Retry</button></p>}
            {data && !rows.length && <p>{query ? 'No matching names.' : 'No localized names yet.'}</p>}
            <ul className="divide-y divide-slate-200 dark:divide-slate-700">
              {rows.map(row => (
                <li key={row.language} className="flex items-center gap-2 py-2">
                  <span className="text-xs text-slate-500">{row.language}</span>
                  <bdi className="min-w-0 flex-1 break-words">{row.name}</bdi>
                  <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => reset(row)}>Edit</Button>
                  <Button size="sm" variant="ghost" className="text-red-600" disabled={save.isPending}
                    onClick={() => {
                      save.reset();
                      setRemoving(row);
                    }}>Remove</Button>
                </li>
              ))}
            </ul>
            {data && data.total > pageSize && (
              <div className="flex items-center justify-between">
                <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span>{page} / {Math.ceil(data.total / pageSize)}</span>
                <Button size="sm" variant="secondary" disabled={page * pageSize >= data.total}
                  onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
        {save.error && <p role="alert" className="text-red-600 dark:text-red-400">{save.error.message}</p>}
      </div>
    </Modal>
  );
}
