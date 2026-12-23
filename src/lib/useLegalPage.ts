import { useEffect, useState } from 'react';
import { fetchLegalPage } from '@/lib/queries';
import type { DbLegalPage } from '@/types/database';

export function useLegalPage(slug: string) {
  const [page, setPage] = useState<DbLegalPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { data, error } = await fetchLegalPage(slug);
        if (cancelled) return;
        if (error) setError(error.message);
        setPage(data ?? null);
      } catch (e) {
        // A dropped connection used to leave "Loading…" up for good; the
        // page now falls back to its built-in text, as for a read error.
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setPage(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return { page, loading, error };
}
