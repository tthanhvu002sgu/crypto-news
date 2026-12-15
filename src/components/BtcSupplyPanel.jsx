import { memo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import ModuleMenu from './ModuleMenu';
import { InfoTip } from './Tooltip';
import './BtcSupplyPanel.css';

const pct = n => n.toFixed(2) + '%';
const amount = n => Math.round(n).toLocaleString('en-US') + ' BTC';
const delta = n => n == null ? '—' : (n > 0 ? '+' : '') + n.toFixed(2);
const ranges = { '90D': 90, '1Y': 365, '4Y': Infinity };

function BtcSupplyPanel({ theme, supply, now }) {
  const [range, setRange] = useState('4Y');
  if (!supply) return <section className="glass-panel panel-padded">Chưa có dữ liệu nguồn cung BTC.</section>;
  const { date, profit, loss, pct: share, percentile, ratio, changes, history } = supply;
  const rows = history.slice(-ranges[range]);
  const ink = theme === 'light' ? '#475569' : '#a8b3c4';
  const chart = {
    labels: rows.map(r => r.date),
    datasets: [
      { label: 'Lãi', data: rows.map(r => r.pct), borderColor: '#16b878' },
      { label: 'Lỗ', data: rows.map(r => 100 - r.pct), borderColor: '#ed626c' },
    ],
  };
  const options = {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: { intersect: false, mode: 'index' },
    elements: { point: { radius: 0, hoverRadius: 3 }, line: { borderWidth: 1.6 } },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: ctx => {
        const r = rows[ctx.dataIndex];
        return `${ctx.dataset.label}: ${pct(ctx.parsed.y)} · ${amount(ctx.datasetIndex ? r.loss : r.profit)}`;
      } } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: ink, maxTicksLimit: 6, maxRotation: 0,
        callback: i => range === '90D' ? rows[i].date.slice(5) : rows[i].date.slice(0, 7) } },
      y: { min: 0, max: 100, grid: { color: '#8793a62b' },
        ticks: { color: ink, stepSize: 25, callback: v => v + '%' } },
    },
  };

  return <section className="glass-panel panel-padded btc-supply">
    <div className="chart-header">
      <div className="panel-title-with-tip">
        <h3 className="chart-title">BTC Supply in Profit &amp; Loss</h3>
        <InfoTip metricKey="btcSupplyProfit" label="Cách tính nguồn cung BTC lãi và lỗ" />
      </div>
      <ModuleMenu moduleId="dash_btc_supply" />
    </div>
    <div className="btc-supply-source">
      <a href="https://charts.bgeometrics.com/supply_in_profit.html" target="_blank" rel="noreferrer">BGeometrics</a>
      {' · '}{date} UTC · Cập nhật hằng ngày
      {now - Date.parse(date) > 3 * 86400000 && <strong> · Dữ liệu chậm</strong>}
    </div>
    <div className="btc-supply-body">
      <div>
        <div className="btc-supply-split">
          <div>Đang lãi<b>{pct(share)}</b>{amount(profit)}</div>
          <div>Đang lỗ<b>{pct(100-share)}</b>{amount(loss)}</div>
        </div>
        <div className="btc-supply-bar"><div style={{ width: pct(share) }} /></div>
        <div className="btc-supply-grid">
          <span>Điểm %</span><span>24h</span><span>7D</span><span>30D</span>
          <strong>Lãi</strong>{changes.map((n,i) => <span key={i}>{delta(n)}</span>)}
          <strong>Lỗ</strong>{changes.map((n,i) => <span key={i}>{delta(n == null ? null : -n)}</span>)}
        </div>
        <div className="btc-supply-row">Tỷ số BTC lãi / lỗ <b>{ratio == null ? '—' : ratio.toFixed(2) + '×'}</b></div>
        <div className="btc-supply-row">Phân vị tỷ lệ lãi · 4 năm <b>{percentile.toFixed(2)} / 100</b></div>
      </div>
      <div>
        <div className="btc-supply-row">Tỷ lệ nguồn cung
          <div>{Object.keys(ranges).map(key => <button type="button" key={key}
            aria-pressed={key === range} onClick={() => setRange(key)}>{key}</button>)}</div>
        </div>
        <div className="btc-supply-chart"><Line data={chart} options={options} aria-label="Lịch sử tỷ lệ BTC lãi và lỗ" /></div>
      </div>
    </div>
  </section>;
}

export default memo(BtcSupplyPanel);
