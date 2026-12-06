import { useEffect, useState } from 'react';

export function useMarketRiskData(isActive, load, refreshMs) {
  const [result, setResult] = useState();
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    let timeout;
    async function refresh() {
      const value = await load().catch(() => null);
      if (cancelled) return;
      setResult({ load, value });
      timeout = window.setTimeout(refresh, refreshMs);
    }
    refresh();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [isActive, load, refreshMs]);
  return result?.load === load ? result.value : undefined;
}
