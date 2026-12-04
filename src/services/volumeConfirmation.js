import axios from 'axios';
import { getBinanceKlinesUrl } from './cvdService.js';

export const HOUR_MS = 3_600_000;
const BASELINE = 20;

function numeric(value) {
  return typeof value === 'number' || (typeof value === 'string' && value.trim())
    ? Number(value) : NaN;
}

export function analyzeVolumeHour(rows, hourStart, now = Date.now(), duration = HOUR_MS) {
  if (!Array.isArray(rows) || rows.length !== BASELINE + 1 || hourStart + duration > now) return null;
  const volumes = [];
  for (const [index, row] of rows.entries()) {
    const start = hourStart - (BASELINE - index) * duration;
    const volume = numeric(row?.[7]);
    if (row?.[0] !== start || row[6] !== start + duration - 1 || !Number.isFinite(volume) || volume < 0) return null;
    volumes.push(volume);
  }
  const volume = volumes.pop();
  volumes.sort((a, b) => a - b);
  const median = (volumes[9] + volumes[10]) / 2;
  const candle = rows.at(-1);
  const open = numeric(candle[1]);
  const close = numeric(candle[4]);
  const buy = numeric(candle[10]);
  if (![open, close, buy].every(Number.isFinite) || open <= 0 || close <= 0 ||
      buy < 0 || buy > volume || volume === 0 || median === 0) return null;

  const change = (close - open) / open * 100;
  const delta = (2 * buy - volume) / volume * 100;
  const rvol = volume / median;
  // Compare at finer precision than the display to preserve decimal threshold equality.
  const magnitude = Number(Math.abs(change).toFixed(10));
  const deltaSize = Number(Math.abs(delta).toFixed(10));
  const strong = magnitude >= 0.1 && rvol >= 1.5 && deltaSize >= 5 && Math.sign(change) === Math.sign(delta);
  const priceText = magnitude < 0.1 ? 'Giá đóng gần giá mở' : change > 0 ? 'Giá tăng' : 'Giá giảm';
  let volumeText = 'khối lượng bằng trung vị';
  if (rvol >= 1.5) volumeText = 'khối lượng cao';
  else if (rvol > 1) volumeText = 'khối lượng trên trung vị';
  else if (rvol < 1) volumeText = 'khối lượng dưới trung vị';

  const side = delta > 0 ? 'mua' : 'bán';
  let flowText = 'mua và bán chủ động cân bằng';
  if (deltaSize > 0) {
    flowText = deltaSize >= 5 ? 'bên ' + side + ' chủ động chiếm ưu thế' : 'lực chủ động nghiêng nhẹ về bên ' + side;
  }
  const verdict = (strong ? 'Xác nhận mạnh — ' : '') + [priceText, volumeText, flowText].join(', ') + '.';
  return { change, volume, rvol, delta, verdict };
}

export const periodDays = { '24H': 1, '7D': 7, '30D': 30 };

export function aggregateVolumePeriods(rows, days, end) {
  const day = 24 * HOUR_MS;
  if (!Array.isArray(rows) || rows.length !== days * (BASELINE + 1)) return null;
  const periods = [];
  for (let i = 0; i < rows.length; i += days) {
    const group = rows.slice(i, i + days);
    let total = 0;
    let buy = 0;
    for (const [offset, row] of group.entries()) {
      const start = end - (rows.length - i - offset) * day;
      const vol = numeric(row?.[7]);
      const taker = numeric(row?.[10]);
      if (row?.[0] !== start || row[6] !== start + day - 1 ||
          !Number.isFinite(vol) || vol < 0 || !Number.isFinite(taker) || taker < 0 || taker > vol) return null;
      total += vol;
      buy += taker;
    }
    const candle = [...group[0]];
    candle[4] = group.at(-1)[4];
    candle[6] = group.at(-1)[6];
    candle[7] = total;
    candle[10] = buy;
    periods.push(candle);
  }
  return periods;
}

export async function fetchVolumeHour(market, end, timeframe, signal) {
  const days = periodDays[timeframe];
  const duration = days ? days * 24 * HOUR_MS : HOUR_MS;
  const limit = (days || 1) * (BASELINE + 1);
  const response = await axios.get(getBinanceKlinesUrl(market), {
    params: { symbol: 'BTCUSDT', interval: days ? '1d' : '1h', limit,
      startTime: end - duration * (BASELINE + 1), endTime: end - 1 },
    timeout: 10000,
    signal,
  });
  const rows = days ? aggregateVolumePeriods(response.data, days, end) : response.data;
  return analyzeVolumeHour(rows, end - duration, Date.now(), duration);
}
