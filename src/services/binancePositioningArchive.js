import axios from 'axios';
import { strFromU8, unzipSync } from 'fflate';
import { LONG_SHORT_RANGES, POSITIONING_RANGES } from './binancePositioning.js';
import { finiteNumber } from './leverageStressEngine.js';
import { fetchCached } from '../utils/cache.js';

const ARCHIVE_URL = 'https://data.binance.vision/data/futures/um/daily/metrics/BTCUSDT';
const DAY = POSITIONING_RANGES['30D'].stepMs;
const MAX_AGE = 120 * DAY;
const PARALLEL_DOWNLOADS = 8;
const pending = new Map();

export function parseBinancePositioningDay(bytes, date) {
  const name = `BTCUSDT-metrics-${date}.csv`;
  const file = unzipSync(new Uint8Array(bytes), { filter: (entry) => entry.name === name })[name];
  if (!file) return null;

  const [header, ...rows] = strFromU8(file).trim().split(/\r?\n/);
  const columns = header.replace(/^\uFEFF/, '').split(',');
  const timestampIndex = columns.indexOf('create_time');
  const symbolIndex = columns.indexOf('symbol');
  const accountsIndex = columns.indexOf('count_long_short_ratio');
  const positionsIndex = columns.indexOf('sum_toptrader_long_short_ratio');

  // Use the first valid snapshot within the UTC day. Some files include the next day's midnight.
  for (const row of rows) {
    const fields = row.split(',');
    const time = fields[timestampIndex];
    if (!time?.startsWith(`${date} `) || fields[symbolIndex] !== 'BTCUSDT') continue;
    const timestamp = Date.parse(`${time.replace(' ', 'T')}Z`);
    const accounts = finiteNumber(fields[accountsIndex]);
    const positions = finiteNumber(fields[positionsIndex]);
    if (!Number.isFinite(timestamp) || (accounts === null && positions === null)) continue;
    return { timestamp, accounts, positions };
  }
  return null;
}

async function downloadArchive(lastDay) {
  const firstDay = lastDay - (LONG_SHORT_RANGES['90D'].limit - 1) * DAY;
  const firstRestDay = lastDay - (POSITIONING_RANGES['30D'].limit - 1) * DAY;
  const dates = [];
  for (let day = firstDay; day < firstRestDay; day += DAY) {
    dates.push(new Date(day).toISOString().slice(0, 10));
  }

  const rows = [];
  for (let offset = 0; offset < dates.length; offset += PARALLEL_DOWNLOADS) {
    const batch = await Promise.all(dates.slice(offset, offset + PARALLEL_DOWNLOADS).map((date) => (
      fetchCached(`binance_positioning_archive_${date}`, async () => {
        const { data } = await axios.get(`${ARCHIVE_URL}/BTCUSDT-metrics-${date}.zip`, {
          responseType: 'arraybuffer', timeout: 6000,
        });
        return parseBinancePositioningDay(data, date);
      }, MAX_AGE, null, null, false, MAX_AGE)
    )));
    rows.push(...batch.filter(Boolean));
  }
  return rows;
}

export function getBinancePositioningArchive(now = Date.now()) {
  const lastDay = Math.floor(now / DAY) * DAY;
  const ongoing = pending.get(lastDay);
  if (ongoing) return ongoing;
  const request = downloadArchive(lastDay).finally(() => pending.delete(lastDay));
  pending.set(lastDay, request);
  return request;
}
