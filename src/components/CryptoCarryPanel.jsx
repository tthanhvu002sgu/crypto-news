import { useEffect, useState } from 'react';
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

const STATUSES = {
  BASIS_UNWIND_RISK: ['BASIS UNWIND RISK', 'text-amber'],
  CARRY_ABOVE_THRESHOLD: ['CARRY TRÊN NGƯỠNG', ''],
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

  return (
    <section className="crypto-carry" aria-label="Crypto Carry và Basis Unwind">
      <div className="chart-header">
        <h4 className="chart-title">Crypto Carry</h4>
        <span className={`chart-badge font-mono ${tone}`} role="status">{snapshot ? label : 'ĐANG TẢI'}</span>
      </div>
      <dl className="leverage-metrics">
        <div>
          <dt>Basis BTC futures quy năm</dt>
          <dd>{basis ? `${signed(basis.basisPct)}%` : '—'}</dd>
          <small>{basis ? `Deribit ${basis.instrument} · ${basis.dte.toFixed(1)} ngày` : 'Deribit · BTC/USD có kỳ hạn'}</small>
        </div>
        <div>
          <dt>Treasury Mỹ 3 tháng</dt>
          <dd>{treasury ? `${treasury.rate.toFixed(2)}%` : '—'}</dd>
          <small>{treasury ? `FRED · ${formatDate(treasury.date)}` : 'FRED · DGS3MO'}</small>
        </div>
        <div>
          <dt>Carry sau lãi suất Treasury</dt>
          <dd>{carrySpreadPp == null ? '—' : `${signed(carrySpreadPp)} điểm %`}</dd>
          <small>Ngưỡng theo dõi ≤ +1 điểm %</small>
        </div>
      </dl>
      <p className="leverage-note">
        {positioning ? `COT ${formatDate(positioning.date)} · Leveraged Funds ròng ${wholeNumber.format(positioning.net)} hợp đồng` : 'COT gần nhất chưa đủ dữ liệu'}
        {positioning?.shortChange != null && ` · Δ short gộp tuần ${positioning.shortChange > 0 ? '+' : ''}${wholeNumber.format(positioning.shortChange)}`}
        {' · '}
        {etf ? `ETF ròng 5 phiên ${signed(etf.netFlowM)} triệu USD đến ${formatDate(etf.date)}` : 'ETF ròng 5 phiên chưa đủ dữ liệu'}
      </p>
      {consistent && <p className="leverage-note">Carry thấp, short gộp CME giảm và ETF rút ròng cùng ủng hộ giả thuyết tháo basis trade.</p>}
      <details className="leverage-method">
        <summary>Nguồn và cách tính Crypto Carry</summary>
        <p>
          Basis dùng giá giữa bid/ask và chỉ số BTC/USD từ cùng snapshot Deribit. Chọn kỳ hạn gần 90 ngày nhất
          trong dải 60–120 ngày có spread bid/ask tối đa 0,5%. Quy năm bằng chênh lệch futures/spot nhân
          365 chia số ngày còn lại, sau đó trừ DGS3MO. Đây là carry gộp trước phí. Deribit là nguồn tham chiếu
          cho thẻ CME COT. Ngưỡng cảnh báo chưa được backtest và COT/ETF chỉ cung cấp bằng chứng gián tiếp.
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
