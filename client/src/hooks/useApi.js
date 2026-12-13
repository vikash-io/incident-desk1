import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads data with `fetcher` whenever `key` changes.
 *
 * By default, data from a previous key is NOT shown for a new key (correct for
 * detail pages: never show incident A while incident B loads). Pass
 * `{ keepPreviousData: true }` for list views, where showing the previous
 * results while the next page/filter loads avoids flicker. Cancellation and
 * stale-response protection (request id + AbortController) apply either way.
 *
 *   const { data, error, loading, reload } = useApi(
 *     () => incidentsApi.list(query), JSON.stringify(query), { keepPreviousData: true });
 */
export default function useApi(fetcher, key = "", { keepPreviousData = false } = {}) {
  const fetcherRef = useRef(fetcher);
  const keepPreviousDataRef = useRef(keepPreviousData);
  const requestIdRef = useRef(0);
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState({ key: null, requestKey: null, data: null, error: null });
  const requestKey = `${key}#${nonce}`;

  useEffect(() => {
    fetcherRef.current = fetcher;
    keepPreviousDataRef.current = keepPreviousData;
  });

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++requestIdRef.current;

    Promise.resolve()
      .then(() => fetcherRef.current(controller.signal))
      .then((data) => {
        if (requestId !== requestIdRef.current || controller.signal.aborted) return;
        setResult({ key, requestKey, data, error: null });
      })
      .catch((error) => {
        if (requestId !== requestIdRef.current || controller.signal.aborted || error?.name === "AbortError") {
          return;
        }
        setResult((prev) => ({
          key,
          requestKey,
          data: prev.key === key || keepPreviousDataRef.current ? prev.data : null,
          error,
        }));
      });

    return () => {
      controller.abort();
    };
  }, [key, requestKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater) => {
    setResult((prev) => ({ ...prev, data: typeof updater === "function" ? updater(prev.data) : updater }));
  }, []);

  const data = result.key === key || keepPreviousData ? result.data : null;

  return {
    data,
    error: result.requestKey === requestKey ? result.error : null,
    loading: result.requestKey !== requestKey,
    reload,
    setData,
  };
}
