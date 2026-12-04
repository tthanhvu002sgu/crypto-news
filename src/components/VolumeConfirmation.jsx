import { memo, useEffect, useState } from 'react';
import { fetchVolumeHour, HOUR_MS, periodDays } from '../services/volumeConfirmation';
import './VolumeConfirmation.css';

const markets = ['spot', 'futures'];
const labels = ['Thị trường', 'Giá mở–đóng', 'Khối lượng (USDT)', 'RVOL', 'Delta chủ động', 'Nhận định'];
const signed = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const quantity = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const ratio = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const timestamp = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export default memo(function VolumeConfirmation({ hourStart, timeframe }) {
  const hourEnd = hourStart + HOUR_MS;
  const day = 24 * HOUR_MS;
  const end = periodDays[timeframe] ? Math.floor(hourEnd / day) * day : hourEnd;
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    for (const market of markets) {
      fetchVolumeHour(market, end, timeframe, controller.signal).catch(() => null).then(result => {
        if (controller.signal.aborted) return;
        setSnapshot(previous => ({
          ...(previous?.end === end && previous.timeframe === timeframe ? previous : {}),
          end, timeframe, [market]: result,
        }));
      });
    }
    return () => controller.abort();
  }, [end, timeframe]);

  return (
    <section className="volume-confirmation" aria-label="Xác nhận nhịp giá BTC">
      <h3>Khối lượng có xác nhận nhịp giá BTC?</h3>
      <p>Binance BTCUSDT · Kỳ {timeframe} kết thúc lúc {timestamp.format(end)} (UTC+7)</p>
      <table>
        <thead><tr>{labels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{markets.map(market => {
          const row = snapshot?.end === end && snapshot.timeframe === timeframe ? snapshot[market] : undefined;
          const values = row ? [signed.format(row.change) + '%', quantity.format(row.volume),
            ratio.format(row.rvol) + '×', signed.format(row.delta) + '%', row.verdict]
            : ['—', '—', '—', '—', row === undefined ? 'Đang tải…' : 'Thiếu dữ liệu'];
          return <tr key={market}>
            <th scope="row">{market === 'spot' ? 'Spot' : 'Futures'}</th>
            {values.map((value, i) => <td key={labels[i + 1]} data-label={labels[i + 1]}>{value}</td>)}
          </tr>;
        })}</tbody>
      </table>
      <details><summary>Cách đọc các chỉ số</summary>
        <p>RVOL so khối lượng USDT với trung vị 20 kỳ {timeframe} liền trước của cùng thị trường. Delta là chênh lệch mua trừ bán chủ động chia cho tổng khối lượng.</p>
        <p>Bảng ghi “Xác nhận mạnh” khi giá thay đổi ít nhất 0,1%, RVOL đạt từ 1,5× và delta cùng chiều đạt ít nhất 5% về độ lớn.</p>
      </details>
    </section>
  );
});
