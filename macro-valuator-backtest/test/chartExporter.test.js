import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { exportBacktestArtifacts, runBacktest } from '../src/backtester.js';
import { computeMacroProjection, renderBacktestChartHtml } from '../src/chartExporter.js';

const makeCycleCandles = (length = 360) => Array.from({ length }, (_, i) => {
  const close = 10000 * Math.exp(0.004 * i + 0.55 * Math.sin(i / 15));
  return {
    time: new Date(Date.UTC(2018, 0, 1 + i * 7)),
    open: close * 0.995,
    high: close * 1.04,
    low: close * 0.96,
    close,
    volume: 5000 + i * 25,
    isClosed: true,
  };
});

test('computeMacroProjection extrapolates log-linear bands and historical fan accurately', () => {
  const candles = makeCycleCandles(360);
  const report = runBacktest(candles, { warmupBars: 120, projectionBars: 26 });
  const { projection } = report;

  assert.equal(projection.projectionBars, 26);
  assert.equal(projection.bands.length, 26);

  // Verify band ordering at every step: gift < cheap < fairValue < expensive < bubble
  for (const band of projection.bands) {
    assert.ok(band.gift < band.cheap);
    assert.ok(band.cheap < band.fairValue);
    assert.ok(band.fairValue < band.expensive);
    assert.ok(band.expensive < band.bubble);
    assert.ok(band.bandLower < band.fairValue && band.fairValue < band.bandUpper);
  }

  // Verify 52-week CAGR growth consistency on a 52-bar projection
  const proj52 = computeMacroProjection(report, { projectionBars: 52 });
  const expected52Fv = proj52.anchorFairValue * (1 + proj52.impliedCagrPct / 100);
  const actual52Fv = proj52.bands[51].fairValue;
  assert.ok(Math.abs(actual52Fv - expected52Fv) / expected52Fv < 1e-6);

  // Verify historical forward-return fan chart points exist and map prices monotonically (p25 <= median <= p75)
  assert.ok(projection.fanPoints.length > 0);
  for (const pt of projection.fanPoints) {
    assert.ok(pt.p25Price <= pt.medianPrice + 1e-6);
    assert.ok(pt.medianPrice <= pt.p75Price + 1e-6);
  }
});

test('computeMacroProjection supports projectionBars = 0 without emitting future points', () => {
  const candles = makeCycleCandles(360);
  const report = runBacktest(candles, { warmupBars: 120, projectionBars: 0 });
  assert.equal(report.projection.bands.length, 0);
  assert.equal(report.projection.fanPoints.length, 0);
});

test('renderBacktestChartHtml produces self-contained offline HTML and escapes unsafe tokens', () => {
  const candles = makeCycleCandles(360);
  const report = runBacktest(candles, { warmupBars: 120, projectionBars: 12 });
  const html = renderBacktestChartHtml(report, { symbol: 'BTC<script>alert(1)</script>' });

  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/<link[^>]+href=/i.test(html));
  assert.ok(!html.includes('https://cdn.'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('BTC&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('p.impliedCagrPct'));
  assert.ok(html.includes('id="mainChart"'));
  assert.ok(html.includes('id="equityChart"'));
  assert.ok(html.includes('NOW → PROJECTION'));
});

test('exportBacktestArtifacts writes chart.html by default and respects exportChart: false', async () => {
  const candles = makeCycleCandles(360);
  const report = runBacktest(candles, { warmupBars: 120 });

  const tmpDir1 = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-chart-on-'));
  await exportBacktestArtifacts(tmpDir1, report, { symbol: 'BTCUSDT' });
  const files1 = await fs.readdir(tmpDir1);
  assert.ok(files1.includes('chart.html'));
  assert.ok(files1.includes('summary.json'));
  const summaryJson = JSON.parse(await fs.readFile(path.join(tmpDir1, 'summary.json'), 'utf8'));
  assert.ok(summaryJson.projection && summaryJson.projection.bands.length > 52);
  assert.ok(summaryJson.projection.projectUntil.startsWith('2031-') || summaryJson.projection.projectUntil.startsWith('2032-'));
  assert.ok(summaryJson.projection.yearlyMilestones.some((m) => m.year === 2031));
  await fs.rm(tmpDir1, { recursive: true, force: true });

  const tmpDir2 = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-chart-off-'));
  await exportBacktestArtifacts(tmpDir2, report, { exportChart: false });
  const files2 = await fs.readdir(tmpDir2);
  assert.ok(!files2.includes('chart.html'));
  await fs.rm(tmpDir2, { recursive: true, force: true });
});

test('runBacktest preserves trailing live unclosed candle for chart while keeping closed-bar evaluation', () => {
  const candles = makeCycleCandles(360);
  const last = candles[candles.length - 1];
  candles.push({
    time: new Date(last.time.getTime() + 7 * 86400000),
    closeTime: last.time.getTime() + 14 * 86400000 - 1,
    open: last.close,
    high: last.close * 1.02,
    low: last.close * 0.85,
    close: last.close * 0.88,
    volume: 1000,
    isClosed: false,
  });

  const report = runBacktest(candles, { warmupBars: 120, closedOnly: true });
  assert.equal(report.meta.totalBars, 360);
  assert.ok(report.liveCandle);
  assert.equal(report.liveCandle.isClosed, false);
  assert.ok(Math.abs(report.liveCandle.close - last.close * 0.88) < 1e-6);
  assert.ok(Math.abs(report.projection.fanAnchor.price - last.close * 0.88) < 1e-6);

  const html = renderBacktestChartHtml(report, { symbol: 'BTCUSDT' });
  assert.ok(html.includes('Live Spot (Unclosed'));
  assert.ok(html.includes('LIVE UNCLOSED'));
});
