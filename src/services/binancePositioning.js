const HOUR = 3_600_000;

export const POSITIONING_RANGES = {
  '24H': { period: '1h', limit: 24, stepMs: HOUR, ttl: 300_000 },
  '7D': { period: '1h', limit: 168, stepMs: HOUR, ttl: 900_000 },
  '30D': { period: '1d', limit: 30, stepMs: 24 * HOUR, ttl: HOUR },
};

export const LONG_SHORT_RANGES = {
  ...POSITIONING_RANGES,
  '90D': { ...POSITIONING_RANGES['30D'], limit: 90 },
};

const dailyFormatter = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });
const formatters = {
  '24H': new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }),
  '7D': new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
  '30D': dailyFormatter,
  '90D': dailyFormatter,
};

export function positioningWindow(points, range, now) {
  const { stepMs, limit } = LONG_SHORT_RANGES[range];
  return points.filter(({ timestamp }) => timestamp > now - limit * stepMs && timestamp <= now);
}

export function buildChartData(range, history, series, now) {
  const { stepMs, limit } = LONG_SHORT_RANGES[range];
  const lastBucket = Math.floor(now / stepMs) * stepMs;
  const slots = Array.from({ length: limit }, (_, index) => lastBucket - (limit - 1 - index) * stepMs);
  const datasets = series.flatMap(({ key, ...dataset }) => {
    const points = new Map(positioningWindow(history[key] ?? [], range, now)
      .map(({ timestamp, value }) => [Math.round(timestamp / stepMs) * stepMs, value]));
    const data = slots.map((slot) => points.get(slot) ?? null);
    return data.some((value) => value !== null) ? [{ ...dataset, data }] : [];
  });
  if (!datasets.length) return null;
  return { labels: slots.map((slot) => formatters[range].format(slot)), datasets };
}

export function mergeDailyPositioning(archive, recent) {
  const day = POSITIONING_RANGES['30D'].stepMs;
  const byDay = new Map([...archive, ...recent].map((point) => [
    Math.floor(point.timestamp / day) * day, point,
  ]));
  return [...byDay.values()].sort((a, b) => a.timestamp - b.timestamp);
}
