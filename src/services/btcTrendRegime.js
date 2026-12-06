export function toFiniteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const parsed = Number.parseFloat(value.replace(/,/g, '').replace(/[$,%]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function clamp(value, min = -1, max = 1) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Calculates trend metrics, moving averages and realized volatility from daily candles
 */
export function calculateBtcTrendRegime(dailyKlines, currentPrice = null) {
  if (!Array.isArray(dailyKlines) || dailyKlines.length < 14) {
    return {
      hasData: false,
      signal: 0,
      status: 'No daily trend data',
      ma50: null,
      ma200: null,
      slope50: null,
      return7d: null,
      return30d: null,
      return90d: null,
      realizedVol30d: null,
      regimeLabel: 'UNKNOWN',
    };
  }

  const closes = dailyKlines
    .map((k) => (typeof k === 'object' && k !== null ? toFiniteNumber(k.close ?? k[4]) : toFiniteNumber(k)))
    .filter((v) => v != null && v > 0);

  if (closes.length < 14) {
    return {
      hasData: false,
      signal: 0,
      status: 'Insufficient closed candles',
      ma50: null,
      ma200: null,
      slope50: null,
      return7d: null,
      return30d: null,
      return90d: null,
      realizedVol30d: null,
      regimeLabel: 'UNKNOWN',
    };
  }

  const len = closes.length;
  const refPrice = toFiniteNumber(currentPrice) || closes[len - 1];

  // Moving averages
  const ma50Len = Math.min(50, len);
  const ma50Slice = closes.slice(len - ma50Len);
  const ma50 = ma50Slice.reduce((a, b) => a + b, 0) / ma50Len;

  let ma200 = null;
  if (len >= 100) {
    const ma200Len = Math.min(200, len);
    const ma200Slice = closes.slice(len - ma200Len);
    ma200 = ma200Slice.reduce((a, b) => a + b, 0) / ma200Len;
  }

  // MA50 slope (20 bars ago)
  let slope50 = 0;
  if (len >= 70) {
    const past50Slice = closes.slice(len - 70, len - 20);
    const pastMa50 = past50Slice.reduce((a, b) => a + b, 0) / 50;
    slope50 = pastMa50 > 0 ? ((ma50 - pastMa50) / pastMa50) * 100 : 0;
  }

  // Returns
  const price7dAgo = len >= 8 ? closes[len - 8] : closes[0];
  const return7d = price7dAgo > 0 ? ((refPrice - price7dAgo) / price7dAgo) * 100 : 0;

  const price30dAgo = len >= 31 ? closes[len - 31] : closes[0];
  const return30d = price30dAgo > 0 ? ((refPrice - price30dAgo) / price30dAgo) * 100 : 0;

  const price90dAgo = len >= 91 ? closes[len - 91] : null;
  const return90d = price90dAgo && price90dAgo > 0 ? ((refPrice - price90dAgo) / price90dAgo) * 100 : null;

  // 30D Realized Volatility (Annualized standard deviation of daily returns)
  let realizedVol30d = null;
  const volWindow = closes.slice(Math.max(0, len - 31));
  if (volWindow.length >= 10) {
    const dailyReturns = [];
    for (let i = 1; i < volWindow.length; i++) {
      if (volWindow[i - 1] > 0 && volWindow[i] > 0) {
        dailyReturns.push(Math.log(volWindow[i] / volWindow[i - 1]));
      }
    }
    if (dailyReturns.length >= 8) {
      const meanRet = dailyReturns.reduce((s, r) => s + r, 0) / dailyReturns.length;
      const variance = dailyReturns.reduce((s, r) => s + Math.pow(r - meanRet, 2), 0) / (dailyReturns.length - 1);
      realizedVol30d = Math.sqrt(Math.max(0, variance)) * Math.sqrt(365) * 100;
    }
  }

  // Determine structural trend signal (-1.0 to +1.0)
  let trendScore = 0;
  let regimeLabel = 'SIDEWAYS / RANGE';

  const above50 = refPrice > ma50;
  const above200 = ma200 != null ? refPrice > ma200 : above50;
  const goldenCross = ma200 != null ? ma50 > ma200 : true;

  if (above50 && above200 && goldenCross) {
    if (slope50 > 1.5 && return30d > 5) {
      trendScore = 1.0;
      regimeLabel = 'STRONG UPTREND';
    } else {
      trendScore = 0.7;
      regimeLabel = 'UPTREND';
    }
  } else if (above50 && !above200) {
    trendScore = 0.3;
    regimeLabel = 'EARLY RECOVERY';
  } else if (!above50 && above200) {
    trendScore = -0.3;
    regimeLabel = 'PULLBACK IN BULL';
  } else if (!above50 && !above200 && !goldenCross) {
    if (slope50 < -1.5 && return30d < -5) {
      trendScore = -1.0;
      regimeLabel = 'STRONG DOWNTREND';
    } else {
      trendScore = -0.7;
      regimeLabel = 'DOWNTREND';
    }
  } else {
    trendScore = clamp(return30d / 25);
    regimeLabel = 'SIDEWAYS / RANGE';
  }

  const ma200Str = ma200 != null ? ` | MA200: $${Math.round(ma200).toLocaleString()}` : '';
  const statusStr = `${regimeLabel} (Giá ${above50 ? '>' : '<'} MA50: $${Math.round(ma50).toLocaleString()}${ma200Str} • 30D: ${return30d >= 0 ? '+' : ''}${return30d.toFixed(1)}%)`;

  return {
    hasData: true,
    signal: trendScore,
    status: statusStr,
    ma50,
    ma200,
    slope50,
    return7d,
    return30d,
    return90d,
    realizedVol30d,
    regimeLabel,
  };
}
