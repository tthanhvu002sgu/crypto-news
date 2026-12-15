import snapshot from '../data/btcSupply.json' with { type: 'json' };
import { summarizeSupply } from './btcSupply.js';

export let btcSupply = summarizeSupply(snapshot.rows);

// Keep the initial bundled copy for offline use and Node exports. Open tabs
// read the deployed file once daily, allowing time for Actions and deployment.
export function watchSupply(onChange) {
  let timer;
  let stopped = false;
  const day = 86400000;
  async function refresh() {
    try {
      const res = await fetch(import.meta.env.BASE_URL + 'src/data/btcSupply.json', {
        cache: 'no-cache', signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(String(res.status));
      const next = summarizeSupply((await res.json()).rows);
      if (!stopped && next && (!btcSupply || next.date >= btcSupply.date)) {
        btcSupply = next;
      }
    } catch (error) {
      console.warn('Keeping cached BTC supply', error);
    }
    if (!stopped) {
      onChange({ supply: btcSupply, now: Date.now() });
      schedule();
    }
  }
  function schedule() {
    const now = Date.now();
    const noonVN = 5 * 3600000;
    timer = setTimeout(refresh, day - ((now - noonVN) % day));
  }
  schedule();
  return () => { stopped = true; clearTimeout(timer); };
}
