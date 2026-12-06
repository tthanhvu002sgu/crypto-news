import { useEffect, useState } from 'react';
import { InfoTip } from './Tooltip';
import { summarizeCarryContext } from '../services/cryptoCarryEngine';
import { CRYPTO_CARRY_REFRESH_MS, getCryptoCarry } from '../services/cryptoCarryService';

const timestampFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const utcDateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });
const wholeNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const usdPrice = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 2,
});
const signed = (value) => value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
const formatDate = (date) => utcDateFormat.format(new Date(`${date}T00:00:00Z`));
const clampPct = (value) => Math.max(0, Math.min(100, value));

const STATUSES = {
  BASIS_UNWIND_RISK: ['BASIS UNWIND RISK', 'text-amber'],
  CARRY_ABOVE_THRESHOLD: ['CARRY TRÊN NGƯỠNG', 'text-emerald'],
  INSUFFICIENT_DATA: ['THIẾU DỮ LIỆU', ''],
};

export default function CryptoCarryPanel({ isActive, cot, etfHistory }) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    const refresh = async () => {
      const result = await getCryptoCarry();
      if (!cancelled) setSnapshot(result);
    };
    refresh();
    const timer = window.setInterval(refresh, CRYPTO_CARRY_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isActive]);

  const { basis, treasury, carrySpreadPp, status, asOf } = snapshot ?? {};
  const [label, tone] = STATUSES[status ?? 'INSUFFICIENT_DATA'];
  const { positioning, etf } = snapshot ? summarizeCarryContext(cot, etfHistory, asOf) : {};
  const consistent = status === 'BASIS_UNWIND_RISK' && positioning?.net < 0 && positioning?.shortChange < 0 &&
    etf?.netFlowM < 0;

  // Map carry spread (-4pp .. +12pp) to 0..100% bar; +1pp threshold sits at 31.25%
  const carryMeterPct = carrySpreadPp != null ? clampPct(((carrySpreadPp + 4) / 16) * 100) : null;
  const carryTone = carrySpreadPp == null ? '' : carrySpreadPp <= 1 ? 'tone-amber' : '';

  return (
    <section className="crypto-carry" aria-label="Crypto Carry và Basis Unwind">
      <div className="chart-header">
        <div className="panel-title-with-tip">
          <h4 className="chart-title">Crypto Carry (Basis Trade vs. T-Bill 3M)</h4>
          <InfoTip metricKey="cryptoCarry" label="Giải thích Crypto Carry" />
        </div>
        <span className={`chart-badge font-mono ${tone}`} role="status">{snapshot ? label : 'ĐANG TẢI'}</span>
      </div>

      <dl className="leverage-metrics leverage-metrics-3col">
        <div>
          <dt><span>Basis BTC futures quy năm</span></dt>
          <dd>{basis ? `${signed(basis.basisPct)}%` : '—'}</dd>
          {basis && (
            <div className="risk-meter">
              <div className="risk-meter-fill tone-cyan" style={{ width: `${clampPct((basis.basisPct / 20) * 100)}%` }} />
            </div>
          )}
          <small>{basis ? `Deribit ${basis.instrument} · ${basis.dte.toFixed(1)} ngày` : 'Deribit · BTC/USD 60–120D'}</small>
        </div>
        <div>
          <dt><span>Treasury Mỹ 3 tháng</span></dt>
          <dd>{treasury ? `${treasury.rate.toFixed(2)}%` : '—'}</dd>
          {treasury && (
            <div className="risk-meter">
              <div className="risk-meter-fill tone-slate" style={{ width: `${clampPct((treasury.rate / 10) * 100)}%` }} />
            </div>
          )}
          <small>{treasury ? `FRED · ${formatDate(treasury.date)}` : 'FRED · DGS3MO'}</small>
        </div>
        <div>
          <dt><span>Carry sau lãi suất Treasury</span></dt>
          <dd className={carrySpreadPp != null && carrySpreadPp <= 1 ? 'text-amber' : carrySpreadPp > 1 ? 'text-emerald' : undefined}>
            {carrySpreadPp == null ? '—' : `${signed(carrySpreadPp)} điểm %`}
          </dd>
          {carryMeterPct !== null && (
            <div className="risk-meter" title="Ngưỡng theo dõi tháo basis: ≤ +1 điểm %">
              <div className={`risk-meter-fill ${carryTone}`} style={{ width: `${carryMeterPct}%` }} />
              <span className="risk-meter-tick" style={{ left: '31.25%' }} />
            </div>
          )}
          <small>Ngưỡng theo dõi ≤ +1 điểm %</small>
        </div>
      </dl>

      <div className="carry-context-strip">
        <span>
          CME Leveraged Funds:{' '}
          <strong>{positioning ? `${wholeNumber.format(positioning.net)} hđ` : '—'}</strong>
          {positioning?.shortChange != null && (
            <> · Δ short tuần <strong className={positioning.shortChange < 0 ? 'text-amber' : undefined}>{positioning.shortChange > 0 ? '+' : ''}{wholeNumber.format(positioning.shortChange)}</strong></>
          )}
        </span>
        <span>
          Spot ETF 5 phiên:{' '}
          <strong className={etf?.netFlowM < 0 ? 'text-rose' : etf?.netFlowM > 0 ? 'text-emerald' : undefined}>
            {etf ? `${signed(etf.netFlowM)}M USD` : '—'}
          </strong>
          {etf && ` (đến ${formatDate(etf.date)})`}
        </span>
      </div>

      {consistent && (
        <p className="carry-corroboration-alert">
          Carry thấp, short gộp CME giảm và ETF rút ròng cùng củng cố giả thuyết tháo basis trade cơ học.
        </p>
      )}

      <details className="leverage-method">
        <summary>Nguồn và cách tính Crypto Carry</summary>
        <p>
          Basis dùng giá giữa bid/ask và chỉ số BTC/USD từ cùng snapshot Deribit (chọn kỳ hạn gần 90 ngày nhất trong dải 60–120 ngày, spread ≤ 0,5%),
          quy năm và trừ DGS3MO. Đây là carry gộp trước phí; ngưỡng cảnh báo chưa được backtest và COT/ETF chỉ là bằng chứng gián tiếp.
        </p>
        {basis && (
          <p>
            Futures {usdPrice.format(basis.future)} · chỉ số {usdPrice.format(basis.spot)} · ảnh chụp {timestampFormat.format(basis.timestamp)} ICT.
          </p>
        )}
      </details>
    </section>
  );
}
