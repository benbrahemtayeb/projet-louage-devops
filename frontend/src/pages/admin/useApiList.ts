import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';

/** Loads a list from the API and lets the tab reload it after a change. */
export function useApiList<T>(path: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setItems(await api<T[]>(path));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  return { items, loading, error, reload };
}

export type Notice = { ok: boolean; text: string } | null;
