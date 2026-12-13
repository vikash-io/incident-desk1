import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads data with `fetcher` whenever `key` changes.
 * Keeps the previous data while reloading (no flicker when paging or filtering).
 *
 *   const { data, error, loading, reload } = useApi(() => incidentsApi.list(query), JSON.stringify(query));
 */
export default function useApi(fetcher, key = "") {
  const fetcherRef = useRef(fetcher);
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState({ requestKey: null, data: null, error: null });
  const requestKey = `${key}#${nonce}`;

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    let active = true;
    fetcherRef
      .current()
      .then((data) => active && setResult({ requestKey, data, error: null }))
      .catch((error) => active && setResult((prev) => ({ requestKey, data: prev.data, error })));
    return () => {
      active = false;
    };
  }, [requestKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater) => {
    setResult((prev) => ({ ...prev, data: typeof updater === "function" ? updater(prev.data) : updater }));
  }, []);

  return {
    data: result.data,
    error: result.requestKey === requestKey ? result.error : null,
    loading: result.requestKey !== requestKey,
    reload,
    setData,
  };
}
