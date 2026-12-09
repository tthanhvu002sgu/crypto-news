import { LONG_SHORT_RANGES } from '../src/services/binancePositioning.js';
import { loadOkxPositioning } from '../src/services/okxPositioningSource.js';

export default async function okxPositioning(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
    return;
  }
  const range = new URL(req.url, 'http://localhost').searchParams.get('range');
  if (!Object.hasOwn(LONG_SHORT_RANGES, range)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'INVALID_RANGE' }));
    return;
  }

  const points = await loadOkxPositioning(range);
  if (points.length) {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
    res.end(JSON.stringify({ points }));
    return;
  }
  res.statusCode = 502;
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'OKX_UNAVAILABLE' }));
}
