import { getFredCsvObservation } from '../src/services/api.js';

export default async function treasury3m(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
    return;
  }
  try {
    const observation = await getFredCsvObservation('DGS3MO');
    if (observation) {
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800');
      res.end(JSON.stringify(observation));
      return;
    }
  } catch {
    // The browser can still display the futures basis during a FRED outage.
  }
  res.statusCode = 502;
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'TREASURY_UNAVAILABLE' }));
}
