const DAY = 86400000;
const iso = ms => new Date(ms).toISOString().slice(0, 10);

export function pairSupply(profits, losses, today) {
  const index = (rows, field) => {
    const values = new Map();
    for (const row of rows) {
      const date = row?.d;
      const value = row?.[field];
      if (!Number.isFinite(Date.parse(date)) || iso(Date.parse(date)) !== date || date >= today) continue;
      if (Number.isFinite(value) && value >= 0) values.set(date, value);
    }
    return values;
  };
  const profit = index(profits, 'supplyProfitBtc');
  const loss = index(losses, 'supplyLossBtc');
  return [...profit.keys()].sort().flatMap(date => {
    const p = profit.get(date);
    const l = loss.get(date);
    if (!(p + l > 0) || p + l > 21000000) return [];
    return [[date, p, l]];
  });
}

export function summarizeSupply(rows) {
  if (!rows.length) return null;
  const history = rows.map(([date, profit, loss]) => ({
    date, profit, loss, pct: 100 * profit / (profit + loss),
  }));
  const latest = history.at(-1);
  const byDate = new Map(history.map(r => [r.date, r.pct]));
  const changes = [1, 7, 30].map(days => {
    const old = byDate.get(iso(Date.parse(latest.date) - days * DAY));
    return old == null ? null : latest.pct - old;
  });
  const percentile = 100 * history.filter(r => r.pct <= latest.pct).length / history.length;
  return { ...latest, history, changes, percentile, ratio: latest.loss ? latest.profit / latest.loss : null };
}

export function supplyReport(s) {
  if (!s) return 'N/A';
  const fmt = n => n == null ? 'N/A' : n.toFixed(2);
  return `${fmt(s.pct)}% (${Math.round(s.profit)} BTC), Supply in Loss: ${fmt(100-s.pct)}% (${Math.round(s.loss)} BTC), P/L: ${fmt(s.ratio)}, Δ profit 1/7/30d (pp): ${s.changes.map(fmt).join('/')}, percentile: ${fmt(s.percentile)} (${s.history.length} days), BGeometrics ${s.date} UTC`;
}
