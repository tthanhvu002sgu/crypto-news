import fs from 'node:fs/promises';
import path from 'node:path';
import { barsPerYear, isGreenBubble, isRedBubble } from './engine.js';

export const DEFAULT_PROJECTION_BARS_BY_TF = Object.freeze({
  D: 180,
  W: 52,
  M: 12,
});

export const DEFAULT_PROJECT_UNTIL = '2031-12-31';

const msPerBar = (timeframe) => {
  if (timeframe === 'D') return 24 * 3600 * 1000;
  if (timeframe === 'M') return 30.4375 * 24 * 3600 * 1000;
  return 7 * 24 * 3600 * 1000;
};

const safeFinite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/**
 * Compute future valuation channel extrapolation (log-linear Fair Value + Z-score bands)
 * and historical forward-return probability fan chart anchored at the latest closed bar.
 *
 * Note: This is a scenario/statistical projection assuming current drift & scale,
 * NOT a deterministic price forecast.
 */
export function computeMacroProjection(report, { projectionBars = null, projectUntil = DEFAULT_PROJECT_UNTIL } = {}) {
  const { series, meta, currentSnapshot, forwardStudies } = report;
  const tf = meta?.settings?.timeframe || 'W';
  const defaultBars = DEFAULT_PROJECTION_BARS_BY_TF[tf] ?? 52;
  const stepMs = msPerBar(tf);

  const anchor = currentSnapshot || series[series.length - 1];
  const anchorTimeMs = anchor.time instanceof Date
    ? anchor.time.getTime()
    : new Date(anchor.time).getTime();

  let bars;
  if (projectionBars != null) {
    bars = Math.max(0, Math.trunc(projectionBars));
  } else if (projectUntil) {
    const targetMs = new Date(`${String(projectUntil).slice(0, 10)}T23:59:59.999Z`).getTime();
    if (Number.isFinite(targetMs) && targetMs > anchorTimeMs) {
      bars = Math.min(3000, Math.ceil((targetMs - anchorTimeMs) / stepMs));
    } else {
      bars = defaultBars;
    }
  } else {
    bars = defaultBars;
  }

  const anchorPrice = safeFinite(anchor.price ?? anchor.close, 0);
  const anchorFairValue = safeFinite(anchor.fairValue, anchorPrice);
  const sigma = Math.max(safeFinite(anchor.sigma, 0), 0);
  const cagrPct = safeFinite(anchor.impliedCagr, 0);
  const bpy = barsPerYear(tf);
  const cagrRatio = 1 + cagrPct / 100;
  const logSlopePerBar = cagrRatio > 0 ? Math.log(cagrRatio) / bpy : 0;

  const settings = meta?.settings || {};
  const bandK = safeFinite(settings.bandK, 1);
  const valGift = safeFinite(settings.valGift, -1.5);
  const valCheap = safeFinite(settings.valCheap, -0.8);
  const valExpensive = safeFinite(settings.valExpensive, 0.8);
  const valBubble = safeFinite(settings.valBubble, 1.5);

  const bands = [];
  for (let k = 1; k <= bars; k += 1) {
    const t = new Date(anchorTimeMs + k * stepMs).toISOString();
    const fv = anchorFairValue * Math.exp(logSlopePerBar * k);
    bands.push({
      step: k,
      time: t,
      fairValue: fv,
      bandUpper: fv * Math.exp(bandK * sigma),
      bandLower: fv * Math.exp(-bandK * sigma),
      gift: fv * Math.exp(valGift * sigma),
      cheap: fv * Math.exp(valCheap * sigma),
      expensive: fv * Math.exp(valExpensive * sigma),
      bubble: fv * Math.exp(valBubble * sigma),
    });
  }

  // Build historical forward-return fan chart from current decision (or fallback to valZone)
  const horizons = Array.isArray(meta?.horizons) ? meta.horizons : [];
  const decisionRow = (forwardStudies?.byDecision || []).find((r) => r.key === anchor.decision);
  const valZoneRow = (forwardStudies?.byValZone || []).find((r) => r.key === anchor.valZone);
  const hasUsableDecision = decisionRow && horizons.some((h) => (decisionRow.horizons?.[h]?.count || 0) >= 3);
  const fanSourceRow = hasUsableDecision ? decisionRow : (valZoneRow || decisionRow || null);
  const fanSourceType = hasUsableDecision ? 'decision' : (valZoneRow ? 'valZone' : 'decision');

  const fanPoints = [];
  // Anchor the fan on the live unclosed candle when available so it starts at the real spot price.
  const live = report.liveCandle;
  const liveMs = live ? (live.time instanceof Date ? live.time : new Date(live.time)).getTime() : null;
  const fanAnchorMs = Number.isFinite(liveMs) && liveMs > anchorTimeMs ? liveMs : anchorTimeMs;
  const fanAnchorPrice = fanAnchorMs === liveMs && live.close > 0 ? live.close : anchorPrice;

  if (fanSourceRow && fanAnchorPrice > 0 && bars > 0) {
    for (const h of horizons) {
      const stats = fanSourceRow.horizons?.[h];
      if (!stats || !(stats.count > 0)) continue;
      const toPrice = (pct) => (Number.isFinite(pct) ? fanAnchorPrice * (1 + pct / 100) : null);
      fanPoints.push({
        horizonBars: h,
        time: new Date(fanAnchorMs + h * stepMs).toISOString(),
        count: stats.count,
        winRatePct: stats.winRatePct,
        p25Pct: stats.p25Pct,
        medianPct: stats.medianPct,
        p75Pct: stats.p75Pct,
        p25Price: toPrice(stats.p25Pct),
        medianPrice: toPrice(stats.medianPct),
        p75Price: toPrice(stats.p75Pct),
      });
    }
    fanPoints.sort((a, b) => a.horizonBars - b.horizonBars);
  }

  // Collect yearly projection milestones (last projected bar of each calendar year)
  const yearlyByYear = new Map();
  for (const b of bands) {
    const yr = b.time.slice(0, 4);
    yearlyByYear.set(yr, b);
  }
  const yearlyMilestones = Array.from(yearlyByYear.entries()).map(([year, b]) => ({
    year: Number(year),
    date: b.time.slice(0, 10),
    fairValue: b.fairValue,
    gift: b.gift,
    cheap: b.cheap,
    expensive: b.expensive,
    bubble: b.bubble,
  }));

  return {
    timeframe: tf,
    projectionBars: bars,
    projectUntil: bands.length ? bands[bands.length - 1].time.slice(0, 10) : null,
    anchorTime: new Date(anchorTimeMs).toISOString(),
    anchorPrice,
    fanAnchor: { time: new Date(fanAnchorMs).toISOString(), price: fanAnchorPrice },
    anchorFairValue,
    impliedCagrPct: cagrPct,
    sigma,
    fanSource: fanSourceRow ? { type: fanSourceType, key: fanSourceRow.key, signals: fanSourceRow.signals } : null,
    bands,
    yearlyMilestones,
    fanPoints,
  };
}

const escapeJsonForScript = (obj) => JSON.stringify(obj)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/&/g, '\\u0026')
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029');

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

/**
 * Render a self-contained, offline-ready interactive HTML chart report.
 * Zero external dependencies or CDN links.
 */
export function renderBacktestChartHtml(report, { symbol = 'BTCUSDT', projectionBars = null, projectUntil = DEFAULT_PROJECT_UNTIL } = {}) {
  const projection = report.projection || computeMacroProjection(report, { projectionBars, projectUntil });
  const { meta, currentSnapshot, series, strategies, dcaComparison, greenBubbleDca, liveCandle } = report;
  const settings = meta.settings;
  const evalStart = Math.max(0, meta.startIndex || 0);
  const evalEnd = Math.min(series.length - 1, meta.endIndex ?? (series.length - 1));

  // Keep payload compact while preserving full fidelity for interactive hover
  const chartSeries = series.map((r, idx) => ({
    i: idx,
    t: (r.time instanceof Date ? r.time : new Date(r.time)).toISOString().slice(0, 10),
    ms: (r.time instanceof Date ? r.time : new Date(r.time)).getTime(),
    c: Number(r.close.toFixed(2)),
    fv: Number(r.fairValue.toFixed(2)),
    bu: Number(r.bandUpper.toFixed(2)),
    bl: Number(r.bandLower.toFixed(2)),
    zl: Number(r.valZLong.toFixed(3)),
    zs: Number(r.valZShort.toFixed(3)),
    s: Number(r.sigma.toFixed(4)),
    pct: Number(r.percentile.toFixed(1)),
    comp: r.composite,
    div: Boolean(r.divergence),
    vz: r.valZone,
    pz: r.pnlZone,
    dec: r.decision,
    gb: isGreenBubble(r) ? 1 : 0,
    rb: isRedBubble(r) ? 1 : 0,
    inEval: idx >= evalStart && idx <= evalEnd ? 1 : 0,
  }));

  const stratCurves = (strategies || []).map((st) => ({
    name: st.name,
    metrics: {
      finalEquity: Number(st.metrics.finalEquity.toFixed(2)),
      totalReturnPct: Number(st.metrics.totalReturnPct.toFixed(2)),
      cagrPct: Number(st.metrics.cagrPct.toFixed(2)),
      maxDrawdownPct: Number(st.metrics.maxDrawdownPct.toFixed(2)),
      sharpe: Number(st.metrics.sharpe.toFixed(2)),
      sortino: Number(st.metrics.sortino.toFixed(2)),
      timeInMarketPct: Number(st.metrics.timeInMarketPct.toFixed(1)),
      tradeCount: st.metrics.tradeCount,
      winRatePct: st.metrics.winRatePct != null ? Number(st.metrics.winRatePct.toFixed(1)) : null,
    },
    points: (st.equityCurve || []).map((pt) => ({
      t: (pt.time instanceof Date ? pt.time : new Date(pt.time)).toISOString().slice(0, 10),
      ms: (pt.time instanceof Date ? pt.time : new Date(pt.time)).getTime(),
      eq: Number(pt.equity.toFixed(2)),
    })),
  }));

  const dcaRows = [
    {
      name: 'Equal DCA (1.0x)',
      deployed: dcaComparison.equalDca.invested,
      cashReserve: 0,
      avgCost: dcaComparison.equalDca.avgCost,
      finalValue: dcaComparison.equalDca.finalValue,
      roiPct: dcaComparison.equalDca.roiPct,
    },
    {
      name: 'Value-Weighted DCA (0x..2x)',
      deployed: dcaComparison.valueWeightedDca.invested,
      cashReserve: dcaComparison.valueWeightedDca.cashReserve,
      avgCost: dcaComparison.valueWeightedDca.avgCost,
      finalValue: dcaComparison.valueWeightedDca.finalValue,
      roiPct: dcaComparison.valueWeightedDca.roiOnTotalBudgetPct,
    },
    ...(greenBubbleDca || []).map((row) => ({
      name: row.name,
      deployed: row.deployed,
      cashReserve: row.cashReserve,
      avgCost: row.avgCost,
      finalValue: row.finalValue,
      roiPct: row.roiPct,
    })),
  ];

  const payload = {
    symbol,
    meta: {
      timeframe: settings.timeframe,
      engineMode: settings.engineMode,
      costMethod: settings.costMethod,
      weightScheme: settings.weightScheme,
      zoneMethod: settings.zoneMethod,
      zMode: settings.zMode,
      evalStartTime: meta.evalStartTime.slice(0, 10),
      evalEndTime: meta.evalEndTime.slice(0, 10),
      evalBars: meta.evalBars,
      warmupBars: meta.warmupBars,
      initialCapital: meta.initialCapital,
      feeBps: meta.feeBps,
      executionMode: meta.executionMode,
      valGift: settings.valGift,
      valCheap: settings.valCheap,
      valExpensive: settings.valExpensive,
      valBubble: settings.valBubble,
    },
    current: {
      date: (currentSnapshot.time instanceof Date ? currentSnapshot.time : new Date(currentSnapshot.time)).toISOString().slice(0, 10),
      price: currentSnapshot.price,
      fairValue: currentSnapshot.fairValue,
      versusFairValue: currentSnapshot.versusFairValue,
      impliedCagr: currentSnapshot.impliedCagr,
      valZLong: currentSnapshot.valZLong,
      valZShort: currentSnapshot.valZShort,
      percentile: currentSnapshot.percentile,
      composite: currentSnapshot.composite,
      decision: currentSnapshot.decision,
      valZone: currentSnapshot.valZone,
      pnlZone: currentSnapshot.pnlZone,
      divergence: currentSnapshot.divergence,
    },
    liveCandle: liveCandle ? {
      t: (liveCandle.time instanceof Date ? liveCandle.time : new Date(liveCandle.time)).toISOString().slice(0, 10),
      ms: (liveCandle.time instanceof Date ? liveCandle.time : new Date(liveCandle.time)).getTime(),
      closeTime: liveCandle.closeTime ? new Date(liveCandle.closeTime).toISOString().slice(0, 10) : null,
      o: Number(liveCandle.open.toFixed(2)),
      h: Number(liveCandle.high.toFixed(2)),
      l: Number(liveCandle.low.toFixed(2)),
      c: Number(liveCandle.close.toFixed(2)),
      vsFv: currentSnapshot.fairValue > 0 ? ((liveCandle.close / currentSnapshot.fairValue - 1) * 100) : 0,
    } : null,
    series: chartSeries,
    projection: {
      ...projection,
      bands: projection.bands.map((b) => ({
        step: b.step,
        t: b.time.slice(0, 10),
        ms: new Date(b.time).getTime(),
        fv: Number(b.fairValue.toFixed(2)),
        bu: Number(b.bandUpper.toFixed(2)),
        bl: Number(b.bandLower.toFixed(2)),
        gift: Number(b.gift.toFixed(2)),
        cheap: Number(b.cheap.toFixed(2)),
        exp: Number(b.expensive.toFixed(2)),
        bubble: Number(b.bubble.toFixed(2)),
      })),
      fanPoints: projection.fanPoints.map((f) => ({
        ...f,
        t: f.time.slice(0, 10),
        ms: new Date(f.time).getTime(),
        p25Price: f.p25Price != null ? Number(f.p25Price.toFixed(2)) : null,
        medianPrice: f.medianPrice != null ? Number(f.medianPrice.toFixed(2)) : null,
        p75Price: f.p75Price != null ? Number(f.p75Price.toFixed(2)) : null,
      })),
    },
    strategies: stratCurves,
    dcaRows,
  };

  const title = `Macro Valuator Backtest & Projection · ${escapeHtml(symbol)} (${escapeHtml(settings.timeframe)})`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<style>
  :root {
    --bg: #0b0f17;
    --panel: #121826;
    --panel-2: #172033;
    --border: #243047;
    --text: #e6edf7;
    --muted: #8b9bb4;
    --accent: #38bdf8;
    --green: #22c55e;
    --red: #ef4444;
    --amber: #f59e0b;
    --purple: #a855f7;
    --cyan: #06b6d4;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    background: var(--bg);
    color: var(--text);
    font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
    line-height: 1.45;
  }
  .container { max-width: 1420px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .header {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px;
    background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 16px 20px;
  }
  .header h1 { margin: 0 0 4px 0; font-size: 20px; letter-spacing: 0.2px; }
  .sub { color: var(--muted); font-size: 13px; }
  .badge {
    display: inline-block; padding: 4px 10px; border-radius: 999px; font-weight: 700; font-size: 12px;
    letter-spacing: 0.4px; border: 1px solid transparent;
  }
  .badge.accum { background: rgba(34,197,94,0.16); color: #4ade80; border-color: rgba(34,197,94,0.35); }
  .badge.dist { background: rgba(239,68,68,0.16); color: #f87171; border-color: rgba(239,68,68,0.35); }
  .badge.neutral { background: rgba(148,163,184,0.16); color: #cbd5e1; border-color: rgba(148,163,184,0.3); }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; }
  .kpi {
    background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px;
  }
  .kpi .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: var(--muted); }
  .kpi .val { font-size: 18px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
  .kpi .hint { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px;
  }
  .card-head {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px;
  }
  .card-title { font-size: 14px; font-weight: 700; letter-spacing: 0.3px; }
  .controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; font-size: 12px; color: var(--muted); }
  .controls label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; user-select: none; }
  .controls input[type="checkbox"] { accent-color: var(--accent); cursor: pointer; }
  .legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--muted); margin-top: 8px; }
  .legend-item { display: inline-flex; align-items: center; gap: 6px; }
  .swatch { width: 12px; height: 3px; border-radius: 2px; display: inline-block; }
  .swatch.dot { width: 8px; height: 8px; border-radius: 999px; }
  .swatch.dashed { width: 16px; border-top: 3px dashed #94a3b8; height: 0; background: none !important; }
  .chart-wrap { position: relative; width: 100%; }
  svg { width: 100%; height: auto; display: block; overflow: visible; }
  .tooltip {
    position: fixed; pointer-events: none; z-index: 50; display: none;
    background: rgba(11, 15, 23, 0.96); border: 1px solid #334155; border-radius: 8px;
    padding: 10px 12px; font-size: 12px; color: var(--text); min-width: 210px;
    box-shadow: 0 12px 28px rgba(0,0,0,0.45); font-variant-numeric: tabular-nums;
  }
  .tooltip .tt-date { font-weight: 700; color: #f8fafc; margin-bottom: 6px; border-bottom: 1px solid #1e293b; padding-bottom: 4px; }
  .tooltip .tt-row { display: flex; justify-content: space-between; gap: 14px; margin: 2px 0; }
  .tooltip .tt-k { color: var(--muted); }
  .disclaimer {
    font-size: 12px; color: #cbd5e1; background: rgba(56,189,248,0.08);
    border: 1px solid rgba(56,189,248,0.25); border-radius: 8px; padding: 8px 12px;
  }
  .tables { display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--border); text-align: right; }
  th:first-child, td:first-child { text-align: left; }
  th { color: var(--muted); font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; }
  tr:hover td { background: rgba(255,255,255,0.02); }
  .pos { color: #4ade80; }
  .neg { color: #f87171; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div>
      <h1>${title}</h1>
      <div class="sub" id="metaLine"></div>
    </div>
    <div id="decisionBadge"></div>
  </div>

  <div class="kpi-grid" id="kpiGrid"></div>

  <div class="disclaimer" id="disclaimerBox"></div>

  <div class="card">
    <div class="card-head">
      <div class="card-title">1. Price, Macro Fair Value &amp; Future Projection Channels</div>
      <div class="controls">
        <label><input type="checkbox" id="chkLog" checked /> Log Scale</label>
        <label><input type="checkbox" id="chkLive" checked /> Live Unclosed Price</label>
        <label><input type="checkbox" id="chkProjBands" checked /> Projection Bands</label>
        <label><input type="checkbox" id="chkFan" checked /> Historical Forward Fan (p25–p75)</label>
        <label><input type="checkbox" id="chkSignals" checked /> Green / Red Bubbles</label>
        <label><input type="checkbox" id="chkEvalOnly" /> Eval Window Only</label>
      </div>
    </div>
    <div class="chart-wrap"><svg id="mainChart" viewBox="0 0 1320 470"></svg></div>
    <div class="legend" id="mainLegend"></div>
  </div>

  <div class="card">
    <div class="card-head">
      <div class="card-title">2. Composite Score (-4..+4) &amp; Valuation Z-Score (Long)</div>
    </div>
    <div class="chart-wrap"><svg id="oscChart" viewBox="0 0 1320 210"></svg></div>
  </div>

  <div class="card">
    <div class="card-head">
      <div class="card-title">3. Strategy Equity Curves (Log Scale)</div>
      <div class="controls">
        <label><input type="checkbox" id="chkEqLog" checked /> Log Equity</label>
      </div>
    </div>
    <div class="chart-wrap"><svg id="equityChart" viewBox="0 0 1320 300"></svg></div>
    <div class="legend" id="equityLegend"></div>
  </div>

  <div class="card" id="projTableCard">
    <div class="card-head">
      <div class="card-title">Yearly Valuation Projection Milestones (to 2031)</div>
    </div>
    <table id="projTable"></table>
  </div>

  <div class="tables">
    <div class="card">
      <div class="card-head"><div class="card-title">Strategy Performance Summary</div></div>
      <table id="stratTable"></table>
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">DCA Suite Comparison</div></div>
      <table id="dcaTable"></table>
    </div>
  </div>
</div>

<div class="tooltip" id="tooltip"></div>

<script>
const DATA = ${escapeJsonForScript(payload)};

const fmtUsd = (v) => (Number.isFinite(v) ? '$' + v.toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 0 : 2 }) : '---');
const fmtPct = (v, d = 1) => (Number.isFinite(v) ? (v >= 0 ? '+' : '') + v.toFixed(d) + '%' : '---');
const fmtNum = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '---');

const STRAT_COLORS = ['#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text != null) node.textContent = text;
  return node;
}

function renderHeaderAndKpis() {
  const m = DATA.meta;
  const c = DATA.current;
  const p = DATA.projection;
  document.getElementById('metaLine').textContent =
    'Engine: ' + m.engineMode + ' | Cost: ' + m.costMethod + ' | Weight: ' + m.weightScheme +
    ' | PnL: ' + m.zoneMethod + ' | Eval: ' + m.evalStartTime + ' → ' + m.evalEndTime +
    ' (' + m.evalBars + ' bars, fee ' + m.feeBps + ' bps, ' + m.executionMode + ')';

  const badgeCls = c.composite >= 1 ? 'accum' : (c.composite <= -1 ? 'dist' : 'neutral');
  document.getElementById('decisionBadge').innerHTML =
    '<span class="badge ' + badgeCls + '">' + c.decision + ' (Score ' + (c.composite >= 0 ? '+' : '') + c.composite + ')</span>';

  const lastProj = p.bands.length ? p.bands[p.bands.length - 1] : null;
  const live = DATA.liveCandle;
  const kpis = [
    ...(live ? [{
      label: 'Live Spot (Unclosed · ' + live.t + ')',
      val: fmtUsd(live.c),
      hint: 'vs FV: ' + fmtPct(live.vsFv) + ' · Closes ' + (live.closeTime || 'pending'),
    }] : []),
    { label: 'Last Closed (' + c.date + ')', val: fmtUsd(c.price), hint: 'vs FV: ' + fmtPct(c.versusFairValue) },
    { label: 'Current Fair Value', val: fmtUsd(c.fairValue), hint: 'Implied CAGR: ' + fmtPct(c.impliedCagr) + '/yr' },
    { label: 'Valuator / PnL Zone', val: c.valZone + ' · ' + c.pnlZone, hint: 'Z_L=' + fmtNum(c.valZLong) + ' | ' + fmtNum(c.percentile, 1) + '%ile' },
    {
      label: 'Projected FV (' + (lastProj ? lastProj.t.slice(0, 4) : 'Off') + ')',
      val: lastProj ? fmtUsd(lastProj.fv) : 'Disabled',
      hint: lastProj ? ('At ' + lastProj.t + ' (+' + p.projectionBars + m.timeframe + ')') : 'Run with --project-bars > 0',
    },
    {
      label: '2031 Gift / Bubble',
      val: lastProj ? (fmtUsd(lastProj.gift) + ' / ' + fmtUsd(lastProj.bubble)) : '---',
      hint: lastProj ? ('Band ±1σ: ' + fmtUsd(lastProj.bl) + ' – ' + fmtUsd(lastProj.bu)) : '',
    },
  ];
  document.getElementById('kpiGrid').innerHTML = kpis.map((k) =>
    '<div class="kpi"><div class="label">' + k.label + '</div><div class="val">' + k.val + '</div><div class="hint">' + k.hint + '</div></div>'
  ).join('');

  const fanTxt = p.fanSource
    ? (' Nón xác suất (p25–p75 & median) lấy từ phân phối lịch sử của nhóm ' + p.fanSource.type + '="' + p.fanSource.key + '" (n=' + p.fanSource.signals + ').')
    : '';
  document.getElementById('disclaimerBox').textContent =
    'Lưu ý định lượng: Vùng nét đứt bên phải mốc NOW là ngoại suy kênh định giá (Fair Value & các dải Z-score) theo độ dốc CAGR=' +
    fmtPct(p.impliedCagrPct) + '/năm và σ=' + fmtNum(p.sigma, 3) + ' hiện tại.' + fanTxt + ' Đây là kịch bản tham chiếu xác suất, không phải dự báo chắc chắn giá tương lai.';
}

const tooltip = document.getElementById('tooltip');
function showTooltip(evt, html) {
  tooltip.innerHTML = html;
  tooltip.style.display = 'block';
  const pad = 14;
  const w = tooltip.offsetWidth;
  const h = tooltip.offsetHeight;
  const left = (evt.clientX + pad + w > window.innerWidth) ? (evt.clientX - w - pad) : (evt.clientX + pad);
  const top = (evt.clientY + pad + h > window.innerHeight) ? (evt.clientY - h - pad) : (evt.clientY + pad);
  tooltip.style.left = Math.max(8, left) + 'px';
  tooltip.style.top = Math.max(8, top) + 'px';
}
function hideTooltip() { tooltip.style.display = 'none'; }

function buildLinePath(points, xFn, yFn) {
  let d = '';
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (pt == null || !Number.isFinite(pt.y)) continue;
    const x = xFn(pt.x);
    const y = yFn(pt.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    d += (d === '' ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
  }
  return d;
}

function buildAreaPath(upperPts, lowerPts, xFn, yFn) {
  if (!upperPts.length || !lowerPts.length) return '';
  let d = '';
  for (let i = 0; i < upperPts.length; i += 1) {
    d += (i === 0 ? 'M' : 'L') + xFn(upperPts[i].x).toFixed(1) + ',' + yFn(upperPts[i].y).toFixed(1);
  }
  for (let i = lowerPts.length - 1; i >= 0; i -= 1) {
    d += 'L' + xFn(lowerPts[i].x).toFixed(1) + ',' + yFn(lowerPts[i].y).toFixed(1);
  }
  return d + 'Z';
}

function renderMainAndOscCharts() {
  const useLog = document.getElementById('chkLog').checked;
  const showLive = document.getElementById('chkLive').checked && Boolean(DATA.liveCandle);
  const showProj = document.getElementById('chkProjBands').checked;
  const showFan = document.getElementById('chkFan').checked;
  const showSignals = document.getElementById('chkSignals').checked;
  const evalOnly = document.getElementById('chkEvalOnly').checked;

  const hist = evalOnly ? DATA.series.filter((r) => r.inEval) : DATA.series;
  const live = showLive ? DATA.liveCandle : null;
  const projBands = showProj ? DATA.projection.bands : [];
  const fanPts = showFan ? DATA.projection.fanPoints : [];
  const lastHist = hist[hist.length - 1];

  const svg = document.getElementById('mainChart');
  svg.innerHTML = '';
  const W = 1320, H = 470;
  const pad = { l: 74, r: 24, t: 18, b: 32 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const minMs = hist[0].ms;
  let maxMs = live ? Math.max(lastHist.ms, live.ms) : lastHist.ms;
  if (projBands.length) maxMs = Math.max(maxMs, projBands[projBands.length - 1].ms);
  if (fanPts.length) maxMs = Math.max(maxMs, fanPts[fanPts.length - 1].ms);
  const spanMs = Math.max(maxMs - minMs, 1);

  const vals = [];
  for (const r of hist) { vals.push(r.c, r.fv, r.bu, r.bl); }
  if (live) { vals.push(live.c, live.h, live.l); }
  for (const b of projBands) { vals.push(b.fv, b.gift, b.bubble); }
  for (const f of fanPts) {
    if (f.p25Price) vals.push(f.p25Price);
    if (f.p75Price) vals.push(f.p75Price);
  }
  const posVals = vals.filter((v) => Number.isFinite(v) && v > 0);
  const rawMin = Math.min(...posVals);
  const rawMax = Math.max(...posVals);
  const yMin = useLog ? Math.log(rawMin * 0.85) : rawMin * 0.9;
  const yMax = useLog ? Math.log(rawMax * 1.18) : rawMax * 1.08;

  const xFn = (ms) => pad.l + ((ms - minMs) / spanMs) * plotW;
  const yFn = (val) => {
    const v = useLog ? Math.log(Math.max(val, 1e-6)) : val;
    return pad.t + plotH - ((v - yMin) / Math.max(yMax - yMin, 1e-9)) * plotH;
  };

  // Grid & Y ticks
  const yTicks = 7;
  for (let i = 0; i <= yTicks; i += 1) {
    const frac = i / yTicks;
    const yVal = useLog ? Math.exp(yMin + frac * (yMax - yMin)) : (yMin + frac * (yMax - yMin));
    const y = yFn(yVal);
    svg.appendChild(el('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#1e293b', 'stroke-width': 1 }));
    svg.appendChild(el('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end', fill: '#8b9bb4', 'font-size': 11 }, fmtUsd(yVal)));
  }

  // X ticks (years)
  const startYear = new Date(minMs).getUTCFullYear();
  const endYear = new Date(maxMs).getUTCFullYear();
  for (let yr = startYear; yr <= endYear; yr += 1) {
    const ms = Date.UTC(yr, 0, 1);
    if (ms < minMs || ms > maxMs) continue;
    const x = xFn(ms);
    svg.appendChild(el('line', { x1: x, y1: pad.t, x2: x, y2: H - pad.b, stroke: '#1e293b', 'stroke-width': 1 }));
    svg.appendChild(el('text', { x, y: H - 10, 'text-anchor': 'middle', fill: '#8b9bb4', 'font-size': 11 }, String(yr)));
  }

  // Future background shading
  if (maxMs > lastHist.ms) {
    const nowX = xFn(lastHist.ms);
    svg.appendChild(el('rect', {
      x: nowX, y: pad.t, width: Math.max(0, W - pad.r - nowX), height: plotH,
      fill: 'rgba(56, 189, 248, 0.045)',
    }));
    svg.appendChild(el('line', {
      x1: nowX, y1: pad.t, x2: nowX, y2: H - pad.b,
      stroke: '#38bdf8', 'stroke-width': 1.2, 'stroke-dasharray': '4 4', opacity: 0.75,
    }));
    svg.appendChild(el('text', { x: nowX + 6, y: pad.t + 14, fill: '#38bdf8', 'font-size': 11, 'font-weight': 700 }, 'NOW → PROJECTION'));
  }

  // Historical ±bandKσ shaded area
  svg.appendChild(el('path', {
    d: buildAreaPath(
      hist.map((r) => ({ x: r.ms, y: r.bu })),
      hist.map((r) => ({ x: r.ms, y: r.bl })),
      xFn, yFn,
    ),
    fill: 'rgba(56, 189, 248, 0.10)',
  }));

  // Historical Fair Value & Bands
  svg.appendChild(el('path', { d: buildLinePath(hist.map((r) => ({ x: r.ms, y: r.fv })), xFn, yFn), fill: 'none', stroke: '#38bdf8', 'stroke-width': 1.8 }));
  svg.appendChild(el('path', { d: buildLinePath(hist.map((r) => ({ x: r.ms, y: r.bu })), xFn, yFn), fill: 'none', stroke: '#38bdf8', 'stroke-width': 1, opacity: 0.45 }));
  svg.appendChild(el('path', { d: buildLinePath(hist.map((r) => ({ x: r.ms, y: r.bl })), xFn, yFn), fill: 'none', stroke: '#38bdf8', 'stroke-width': 1, opacity: 0.45 }));

  // Projection Bands (extrapolated from latest bar)
  if (projBands.length) {
    const anchorFv = { x: lastHist.ms, y: lastHist.fv };
    const anchorGift = { x: lastHist.ms, y: lastHist.fv * Math.exp(DATA.meta.valGift * lastHist.s) };
    const anchorCheap = { x: lastHist.ms, y: lastHist.fv * Math.exp(DATA.meta.valCheap * lastHist.s) };
    const anchorExp = { x: lastHist.ms, y: lastHist.fv * Math.exp(DATA.meta.valExpensive * lastHist.s) };
    const anchorBubble = { x: lastHist.ms, y: lastHist.fv * Math.exp(DATA.meta.valBubble * lastHist.s) };

    const pFv = [anchorFv, ...projBands.map((b) => ({ x: b.ms, y: b.fv }))];
    const pGift = [anchorGift, ...projBands.map((b) => ({ x: b.ms, y: b.gift }))];
    const pCheap = [anchorCheap, ...projBands.map((b) => ({ x: b.ms, y: b.cheap }))];
    const pExp = [anchorExp, ...projBands.map((b) => ({ x: b.ms, y: b.exp }))];
    const pBubble = [anchorBubble, ...projBands.map((b) => ({ x: b.ms, y: b.bubble }))];

    svg.appendChild(el('path', { d: buildAreaPath(pBubble, pGift, xFn, yFn), fill: 'rgba(168, 85, 247, 0.06)' }));
    svg.appendChild(el('path', { d: buildLinePath(pFv, xFn, yFn), fill: 'none', stroke: '#38bdf8', 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }));
    svg.appendChild(el('path', { d: buildLinePath(pGift, xFn, yFn), fill: 'none', stroke: '#22c55e', 'stroke-width': 1.3, 'stroke-dasharray': '5 4', opacity: 0.85 }));
    svg.appendChild(el('path', { d: buildLinePath(pCheap, xFn, yFn), fill: 'none', stroke: '#4ade80', 'stroke-width': 1, 'stroke-dasharray': '3 4', opacity: 0.65 }));
    svg.appendChild(el('path', { d: buildLinePath(pExp, xFn, yFn), fill: 'none', stroke: '#fb923c', 'stroke-width': 1, 'stroke-dasharray': '3 4', opacity: 0.65 }));
    svg.appendChild(el('path', { d: buildLinePath(pBubble, xFn, yFn), fill: 'none', stroke: '#ef4444', 'stroke-width': 1.3, 'stroke-dasharray': '5 4', opacity: 0.85 }));
  }

  // Historical Forward-Return Fan Chart (p25 - median - p75)
  if (fanPts.length) {
    const fa = DATA.projection.fanAnchor;
    const anchorP = fa ? { x: new Date(fa.time).getTime(), y: fa.price } : { x: lastHist.ms, y: lastHist.c };
    const fUpper = [anchorP, ...fanPts.filter((f) => f.p75Price).map((f) => ({ x: f.ms, y: f.p75Price }))];
    const fLower = [anchorP, ...fanPts.filter((f) => f.p25Price).map((f) => ({ x: f.ms, y: f.p25Price }))];
    const fMed = [anchorP, ...fanPts.filter((f) => f.medianPrice).map((f) => ({ x: f.ms, y: f.medianPrice }))];
    if (fUpper.length > 1 && fLower.length > 1) {
      svg.appendChild(el('path', { d: buildAreaPath(fUpper, fLower, xFn, yFn), fill: 'rgba(245, 158, 11, 0.18)' }));
    }
    if (fMed.length > 1) {
      svg.appendChild(el('path', { d: buildLinePath(fMed, xFn, yFn), fill: 'none', stroke: '#f59e0b', 'stroke-width': 2.2, 'stroke-dasharray': '4 3' }));
      for (const f of fanPts) {
        if (!f.medianPrice) continue;
        svg.appendChild(el('circle', { cx: xFn(f.ms), cy: yFn(f.medianPrice), r: 3.5, fill: '#f59e0b', stroke: '#0b0f17', 'stroke-width': 1 }));
      }
    }
  }

  // Historical Price Line
  svg.appendChild(el('path', { d: buildLinePath(hist.map((r) => ({ x: r.ms, y: r.c })), xFn, yFn), fill: 'none', stroke: '#f8fafc', 'stroke-width': 2 }));

  // Live unclosed candle segment + marker (so spot price is never stale)
  if (live) {
    svg.appendChild(el('line', {
      x1: xFn(lastHist.ms), y1: yFn(lastHist.c),
      x2: xFn(live.ms), y2: yFn(live.c),
      stroke: '#22d3ee', 'stroke-width': 2, 'stroke-dasharray': '3 3',
    }));
    svg.appendChild(el('circle', {
      cx: xFn(live.ms), cy: yFn(live.c), r: 5.5,
      fill: '#0b0f17', stroke: '#22d3ee', 'stroke-width': 2.2,
    }));
    svg.appendChild(el('text', {
      x: xFn(live.ms) + 8, y: yFn(live.c) + 4,
      fill: '#22d3ee', 'font-size': 11, 'font-weight': 700,
    }, 'LIVE ' + fmtUsd(live.c)));
  }

  // Green & Red Bubble markers
  if (showSignals) {
    for (const r of hist) {
      if (r.gb) {
        svg.appendChild(el('circle', { cx: xFn(r.ms), cy: yFn(r.c), r: 4, fill: '#22c55e', stroke: '#052e16', 'stroke-width': 1 }));
      } else if (r.rb) {
        svg.appendChild(el('circle', { cx: xFn(r.ms), cy: yFn(r.c), r: 4, fill: '#ef4444', stroke: '#450a0a', 'stroke-width': 1 }));
      }
    }
  }

  // Interactive hover overlay (covers historical, live candle, and projection points)
  const combined = [
    ...hist.map((r) => ({ kind: 'hist', ms: r.ms, row: r })),
    ...(live ? [{ kind: 'live', ms: live.ms, row: live }] : []),
    ...projBands.map((b) => ({ kind: 'proj', ms: b.ms, row: b })),
  ];
  const crossV = el('line', { x1: 0, y1: pad.t, x2: 0, y2: H - pad.b, stroke: '#94a3b8', 'stroke-width': 1, 'stroke-dasharray': '3 3', visibility: 'hidden' });
  const crossDot = el('circle', { cx: 0, cy: 0, r: 4.5, fill: '#38bdf8', stroke: '#0b0f17', 'stroke-width': 1.5, visibility: 'hidden' });
  svg.appendChild(crossV);
  svg.appendChild(crossDot);

  const hit = el('rect', { x: pad.l, y: pad.t, width: plotW, height: plotH, fill: 'transparent', style: 'cursor:crosshair' });
  hit.addEventListener('mousemove', (evt) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((evt.clientX - rect.left) / rect.width) * W;
    const targetMs = minMs + ((sx - pad.l) / plotW) * spanMs;
    let best = combined[0];
    let bestDist = Infinity;
    for (const item of combined) {
      const d = Math.abs(item.ms - targetMs);
      if (d < bestDist) { bestDist = d; best = item; }
    }
    const cx = xFn(best.ms);
    const cy = yFn(best.kind === 'proj' ? best.row.fv : best.row.c);
    crossV.setAttribute('x1', cx); crossV.setAttribute('x2', cx); crossV.setAttribute('visibility', 'visible');
    crossDot.setAttribute('cx', cx); crossDot.setAttribute('cy', cy); crossDot.setAttribute('visibility', 'visible');

    if (best.kind === 'live') {
      const lv = best.row;
      showTooltip(evt,
        '<div class="tt-date">LIVE UNCLOSED (' + lv.t + ')</div>' +
        '<div class="tt-row"><span class="tt-k">Spot Price</span><strong>' + fmtUsd(lv.c) + '</strong></div>' +
        '<div class="tt-row"><span class="tt-k">Open / High / Low</span><span>' + fmtUsd(lv.o) + ' / ' + fmtUsd(lv.h) + ' / ' + fmtUsd(lv.l) + '</span></div>' +
        '<div class="tt-row"><span class="tt-k">vs Current FV</span><span>' + fmtPct(lv.vsFv) + '</span></div>' +
        '<div class="tt-row"><span class="tt-k">Closes</span><span>' + (lv.closeTime || 'Pending') + '</span></div>'
      );
    } else if (best.kind === 'hist') {
      const r = best.row;
      showTooltip(evt,
        '<div class="tt-date">' + r.t + ' · ' + r.dec + '</div>' +
        '<div class="tt-row"><span class="tt-k">Close</span><strong>' + fmtUsd(r.c) + '</strong></div>' +
        '<div class="tt-row"><span class="tt-k">Fair Value</span><span>' + fmtUsd(r.fv) + '</span></div>' +
        '<div class="tt-row"><span class="tt-k">Val Zone / Z_L</span><span>' + r.vz + ' (' + fmtNum(r.zl) + ')</span></div>' +
        '<div class="tt-row"><span class="tt-k">PnL Zone / %ile</span><span>' + r.pz + ' (' + fmtNum(r.pct, 1) + '%)</span></div>' +
        '<div class="tt-row"><span class="tt-k">Composite</span><span>' + (r.comp >= 0 ? '+' : '') + r.comp + (r.div ? ' (DIV)' : '') + '</span></div>'
      );
    } else {
      const b = best.row;
      const nearFan = fanPts.find((f) => Math.abs(f.ms - b.ms) <= 10 * 86400000);
      const fanHtml = nearFan
        ? '<div class="tt-row"><span class="tt-k">Hist Fan (+' + nearFan.horizonBars + 'b)</span><span>' + fmtUsd(nearFan.p25Price) + ' / <strong>' + fmtUsd(nearFan.medianPrice) + '</strong> / ' + fmtUsd(nearFan.p75Price) + '</span></div>'
        : '';
      showTooltip(evt,
        '<div class="tt-date">PROJECTION +' + b.step + DATA.meta.timeframe + ' (' + b.t + ')</div>' +
        '<div class="tt-row"><span class="tt-k">Proj Fair Value</span><strong>' + fmtUsd(b.fv) + '</strong></div>' +
        '<div class="tt-row"><span class="tt-k">GIFT / CHEAP</span><span class="pos">' + fmtUsd(b.gift) + ' / ' + fmtUsd(b.cheap) + '</span></div>' +
        '<div class="tt-row"><span class="tt-k">EXP / BUBBLE</span><span class="neg">' + fmtUsd(b.exp) + ' / ' + fmtUsd(b.bubble) + '</span></div>' +
        fanHtml
      );
    }
  });
  hit.addEventListener('mouseleave', () => {
    crossV.setAttribute('visibility', 'hidden');
    crossDot.setAttribute('visibility', 'hidden');
    hideTooltip();
  });
  svg.appendChild(hit);

  document.getElementById('mainLegend').innerHTML = [
    '<span class="legend-item"><span class="swatch" style="background:#f8fafc"></span>Close Price</span>',
    '<span class="legend-item"><span class="swatch" style="background:#38bdf8"></span>Fair Value &amp; ±1σ Band</span>',
    '<span class="legend-item"><span class="swatch dashed" style="border-top-color:#38bdf8"></span>Projected FV</span>',
    '<span class="legend-item"><span class="swatch dashed" style="border-top-color:#22c55e"></span>Projected GIFT (-1.5σ)</span>',
    '<span class="legend-item"><span class="swatch dashed" style="border-top-color:#ef4444"></span>Projected BUBBLE (+1.5σ)</span>',
    '<span class="legend-item"><span class="swatch dashed" style="border-top-color:#f59e0b"></span>Historical Forward Fan (p25–Med–p75)</span>',
    '<span class="legend-item"><span class="swatch dot" style="background:#22c55e"></span>Green Bubble</span>',
    '<span class="legend-item"><span class="swatch dot" style="background:#ef4444"></span>Red Bubble</span>',
  ].join('');

  renderOscillatorChart(hist, minMs, maxMs, pad, W);
}

function renderOscillatorChart(hist, minMs, maxMs, pad, W) {
  const svg = document.getElementById('oscChart');
  svg.innerHTML = '';
  const H = 210;
  const plotW = W - pad.l - pad.r;
  const plotH = H - 20 - 26;
  const spanMs = Math.max(maxMs - minMs, 1);
  const xFn = (ms) => pad.l + ((ms - minMs) / spanMs) * plotW;
  const yFn = (val) => 20 + plotH - ((val - (-4.5)) / 9) * plotH;

  for (const lv of [-4, -2, 0, 2, 4]) {
    const y = yFn(lv);
    svg.appendChild(el('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: lv === 0 ? '#475569' : '#1e293b', 'stroke-width': 1 }));
    svg.appendChild(el('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end', fill: '#8b9bb4', 'font-size': 11 }, String(lv)));
  }

  const barW = Math.max(1.5, Math.min(6, plotW / Math.max(hist.length, 1) * 0.72));
  const y0 = yFn(0);
  for (const r of hist) {
    const x = xFn(r.ms) - barW / 2;
    const y = yFn(r.comp);
    const fill = r.div ? '#64748b' : (r.comp >= 3 ? '#22c55e' : r.comp >= 1 ? '#4ade80' : r.comp <= -3 ? '#ef4444' : r.comp <= -1 ? '#f87171' : '#334155');
    svg.appendChild(el('rect', {
      x, y: Math.min(y, y0), width: barW, height: Math.max(1, Math.abs(y - y0)), fill, opacity: 0.7,
    }));
  }

  // Overlay valZLong scaled by 1.5x so ±1.5σ maps visually cleanly
  const zPath = buildLinePath(hist.map((r) => ({ x: r.ms, y: Math.max(-4.2, Math.min(4.2, r.zl * 1.5)) })), xFn, yFn);
  svg.appendChild(el('path', { d: zPath, fill: 'none', stroke: '#38bdf8', 'stroke-width': 1.5 }));
}

function renderEquityChart() {
  const useLog = document.getElementById('chkEqLog').checked;
  const svg = document.getElementById('equityChart');
  svg.innerHTML = '';
  const W = 1320, H = 300;
  const pad = { l: 74, r: 24, t: 16, b: 30 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const strats = DATA.strategies.filter((s) => s.points.length > 1);
  if (!strats.length) return;

  const minMs = strats[0].points[0].ms;
  const maxMs = strats[0].points[strats[0].points.length - 1].ms;
  const spanMs = Math.max(maxMs - minMs, 1);

  const allEq = [];
  for (const s of strats) for (const pt of s.points) if (pt.eq > 0) allEq.push(pt.eq);
  const rawMin = Math.min(...allEq);
  const rawMax = Math.max(...allEq);
  const yMin = useLog ? Math.log(rawMin * 0.9) : rawMin * 0.92;
  const yMax = useLog ? Math.log(rawMax * 1.12) : rawMax * 1.06;

  const xFn = (ms) => pad.l + ((ms - minMs) / spanMs) * plotW;
  const yFn = (val) => {
    const v = useLog ? Math.log(Math.max(val, 1e-6)) : val;
    return pad.t + plotH - ((v - yMin) / Math.max(yMax - yMin, 1e-9)) * plotH;
  };

  for (let i = 0; i <= 5; i += 1) {
    const frac = i / 5;
    const val = useLog ? Math.exp(yMin + frac * (yMax - yMin)) : (yMin + frac * (yMax - yMin));
    const y = yFn(val);
    svg.appendChild(el('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#1e293b', 'stroke-width': 1 }));
    svg.appendChild(el('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end', fill: '#8b9bb4', 'font-size': 11 }, fmtUsd(val)));
  }

  strats.forEach((s, idx) => {
    const color = STRAT_COLORS[idx % STRAT_COLORS.length];
    svg.appendChild(el('path', {
      d: buildLinePath(s.points.map((p) => ({ x: p.ms, y: p.eq })), xFn, yFn),
      fill: 'none', stroke: color, 'stroke-width': idx === 0 ? 2 : 1.6, opacity: idx === 0 ? 0.95 : 0.85,
    }));
  });

  document.getElementById('equityLegend').innerHTML = strats.map((s, idx) =>
    '<span class="legend-item"><span class="swatch" style="background:' + STRAT_COLORS[idx % STRAT_COLORS.length] + '"></span>' +
    s.name + ' (' + fmtPct(s.metrics.totalReturnPct) + ')</span>'
  ).join('');
}

function renderTables() {
  const milestones = DATA.projection.yearlyMilestones || [];
  const projCard = document.getElementById('projTableCard');
  if (milestones.length) {
    projCard.style.display = 'block';
    document.getElementById('projTable').innerHTML =
      '<thead><tr><th>Year</th><th>Date</th><th>GIFT (-1.5σ)</th><th>CHEAP (-0.8σ)</th><th>Fair Value</th><th>EXP (+0.8σ)</th><th>BUBBLE (+1.5σ)</th></tr></thead><tbody>' +
      milestones.map((m) =>
        '<tr><td><strong>' + m.year + '</strong></td><td>' + m.date + '</td><td class="pos">' + fmtUsd(m.gift) + '</td><td class="pos">' +
        fmtUsd(m.cheap) + '</td><td><strong>' + fmtUsd(m.fairValue) + '</strong></td><td class="neg">' + fmtUsd(m.expensive) + '</td><td class="neg">' +
        fmtUsd(m.bubble) + '</td></tr>'
      ).join('') + '</tbody>';
  } else {
    projCard.style.display = 'none';
  }

  document.getElementById('stratTable').innerHTML =
    '<thead><tr><th>Strategy</th><th>Final</th><th>Return</th><th>CAGR</th><th>MaxDD</th><th>Sharpe</th><th>Trades</th></tr></thead><tbody>' +
    DATA.strategies.map((s) =>
      '<tr><td>' + s.name + '</td><td>' + fmtUsd(s.metrics.finalEquity) + '</td><td class="' + (s.metrics.totalReturnPct >= 0 ? 'pos' : 'neg') + '">' +
      fmtPct(s.metrics.totalReturnPct) + '</td><td>' + fmtPct(s.metrics.cagrPct) + '</td><td class="neg">-' +
      s.metrics.maxDrawdownPct.toFixed(1) + '%</td><td>' + fmtNum(s.metrics.sharpe) + '</td><td>' + s.metrics.tradeCount + '</td></tr>'
    ).join('') + '</tbody>';

  document.getElementById('dcaTable').innerHTML =
    '<thead><tr><th>DCA Mode</th><th>Deployed</th><th>Cash Res.</th><th>Avg Cost</th><th>Final Val</th><th>ROI</th></tr></thead><tbody>' +
    DATA.dcaRows.map((d) =>
      '<tr><td>' + d.name + '</td><td>' + fmtUsd(d.deployed) + '</td><td>' + fmtUsd(d.cashReserve) + '</td><td>' +
      fmtUsd(d.avgCost) + '</td><td>' + fmtUsd(d.finalValue) + '</td><td class="' + (d.roiPct >= 0 ? 'pos' : 'neg') + '">' +
      fmtPct(d.roiPct) + '</td></tr>'
    ).join('') + '</tbody>';
}

renderHeaderAndKpis();
renderMainAndOscCharts();
renderEquityChart();
renderTables();

for (const id of ['chkLog', 'chkLive', 'chkProjBands', 'chkFan', 'chkSignals', 'chkEvalOnly']) {
  document.getElementById(id).addEventListener('change', renderMainAndOscCharts);
}
document.getElementById('chkEqLog').addEventListener('change', renderEquityChart);
</script>
</body>
</html>`;
}

export async function exportBacktestChart(outDir, report, options = {}) {
  await fs.mkdir(outDir, { recursive: true });
  const projection = report.projection || computeMacroProjection(report, options);
  const html = renderBacktestChartHtml({ ...report, projection }, options);
  const chartPath = path.join(outDir, 'chart.html');
  await fs.writeFile(chartPath, html, 'utf8');
  return { chartPath, projection };
}
