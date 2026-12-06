import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  loadScannerManifest,
  loadDailySnapshot,
  findPriorSnapshotDates,
  hydrateAssetsWithTracking,
  exportScannerCsv,
  exportScannerJson,
  triggerFileDownload,
  isSnapshotStale,
  WINDOWS,
  DEFAULT_WINDOW,
  WINDOW_LABELS,
  WINDOW_TITLES,
  PILLAR_WEIGHTS,
  PILLAR_LABELS,
  FLOW_LABELS,
  FLOW_LABEL_TEXTS,
  FLOW_LABEL_DESCRIPTIONS,
  SECTOR_OPTIONS,
  STATUS_OPTIONS,
  SORT_FIELDS,
  METHODOLOGY_DISCLAIMERS,
  SCANNER_VERSION,
  CONFIG_VERSION,
} from '../services/coinScanner';
import {
  RefreshCw, Zap, ExternalLink, TrendingUp, TrendingDown,
  Clock, ChevronDown, ChevronUp, AlertTriangle, HelpCircle,
  X, Check, Layers, BarChart2, ShieldCheck, Download,
  Filter, Search, ArrowUpDown, Info, Sparkles, Activity,
} from 'lucide-react';
import DataOriginBadge, { DataOriginLegend } from './DataOriginBadge';
import SupplyOverhangPanel from './SupplyOverhangPanel';
import { useModuleVisibility } from '../context/ModuleVisibilityContext';

// ── FORMATTING HELPERS ────────────────────────────────────────────────────────

const fmtCvd = (n) => {
  if (n == null || !Number.isFinite(Number(n))) return '---';
  const num = Number(n);
  const sign = num > 0 ? '+' : num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
};

const fmtPct = (n, withSign = true, decimals = 2) => {
  if (n == null || !Number.isFinite(Number(n))) return '---';
  const val = Number(n);
  const sign = withSign && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}%`;
};

const fmtPrice = (n) => {
  if (n == null || !Number.isFinite(Number(n))) return '---';
  const val = Number(n);
  if (val < 0.0001) return `$${val.toFixed(6)}`;
  if (val < 1) return `$${val.toFixed(4)}`;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const fmtScore = (n) => {
  if (n == null || !Number.isFinite(Number(n))) return '---';
  return Number(n).toFixed(1);
};

// ── METHODOLOGY DRAWER COMPONENT ──────────────────────────────────────────────

function ScannerMethodologyDrawer({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="scanner-drawer-overlay" onClick={onClose}>
      <div className="scanner-drawer-modal" onClick={e => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-title-wrap">
            <h3 className="drawer-title">Phương pháp luận Altcoin Scanner {SCANNER_VERSION}</h3>
          </div>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-content">
          <div className="drawer-section">
            <h4 className="section-title">1. Mục tiêu và 4 trụ cột định lượng</h4>
            <p className="section-body">
              Scanner xếp hạng sức mạnh tài sản khách quan từ mạnh đến yếu (0 đến 100) dựa trên 4 trụ cột độc lập:
            </p>
            <div className="pillar-explainer-grid">
              <div className="pillar-item">
                <div className="pillar-head">
                  <TrendingUp size={15} className="text-emerald-400" />
                  <strong>Relative Strength (40%)</strong>
                </div>
                <p>
                  Trung bình percentile RS so với <strong>BTC</strong> và <strong>ETH</strong>. Tỷ giá ALT/BTC và ALT/ETH được ghép nối từ nến Spot USDT cùng mốc thời gian. RS dương nghĩa là vượt benchmark ngay cả khi giá USD giảm.
                </p>
              </div>

              <div className="pillar-item">
                <div className="pillar-head">
                  <Activity size={15} className="text-cyan-400" />
                  <strong>Dòng tiền và Phái sinh (25%)</strong>
                </div>
                <p>
                  Gồm <strong>70% percentile Spot CVD / Volume</strong> cộng <strong>30% điểm xác nhận phái sinh</strong> (Spot CVD &gt; 0, Futures CVD &gt; 0, Giá và OI base cùng tăng, Funding rate trung bình ngày &le; 0.03%).
                </p>
              </div>

              <div className="pillar-item">
                <div className="pillar-head">
                  <ShieldCheck size={15} className="text-indigo-400" />
                  <strong>Fundamentals theo nhóm ngành (25%)</strong>
                </div>
                <p>
                  Gồm <strong>60% định lượng sector</strong> (tăng trưởng 2 chỉ số cốt lõi so với cửa sổ liền trước, chỉ tính khi có từ 5 tài sản cùng nhóm trở lên) cộng <strong>40% qualitative rubric</strong> (Sản phẩm 50%, Token accrual 50%, hạn 90 ngày).
                </p>
              </div>

              <div className="pillar-item">
                <div className="pillar-head">
                  <BarChart2 size={15} className="text-amber-400" />
                  <strong>Thanh khoản và Độ ổn định (10%)</strong>
                </div>
                <p>
                  Trung bình percentile quote volume trong cửa sổ và percentile nghịch đảo hệ số biến thiên volume 30 ngày (1 / CV_vol30d) nhằm ưu tiên thanh khoản bền vững.
                </p>
              </div>
            </div>
          </div>

          <div className="drawer-section">
            <h4 className="section-title">2. Quy tắc phân loại nhãn dòng tiền</h4>
            <div className="status-explainer-list">
              <div className="status-exp-row">
                <span className="conclusion-badge badge-emerald">Spot hỗ trợ</span>
                <span>Giá tăng kèm Spot CVD dương; dòng tiền giao ngay tích lũy chủ động.</span>
              </div>
              <div className="status-exp-row">
                <span className="conclusion-badge badge-cyan">Phái sinh chi phối</span>
                <span>Giá tăng, Futures CVD và OI tăng nhưng Spot CVD không dương; vị thế phái sinh chi phối.</span>
              </div>
              <div className="status-exp-row">
                <span className="conclusion-badge badge-indigo">Short covering</span>
                <span>Giá tăng, Futures CVD dương nhưng OI giảm; phe bán đóng lệnh cắt lỗ hoặc chốt lời.</span>
              </div>
              <div className="status-exp-row">
                <span className="conclusion-badge badge-slate">Hỗn hợp / Chưa đủ dữ liệu</span>
                <span>Dòng tiền chưa đồng thuận, giá giảm hoặc thiếu một trong các chỉ số cần thiết.</span>
              </div>
            </div>
          </div>

          <div className="drawer-section">
            <h4 className="section-title">3. Nguyên tắc dữ liệu và tính minh bạch</h4>
            <ul className="drawer-notes-list">
              {METHODOLOGY_DISCLAIMERS.map((disc, idx) => (
                <li key={idx}>{disc}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn-drawer-close" onClick={onClose}>Đã hiểu</button>
        </div>
      </div>
    </div>
  );
}

// ── EXPANDED ROW DETAILS ──────────────────────────────────────────────────────

const AssetRowDetails = React.memo(function AssetRowDetails({ asset, selectedWindow }) {
  const win = asset.windows?.[selectedWindow] || {};
  const metrics = win.metrics || {};
  const scores = win.scores || {};
  const comp = win.completeness || {};
  const rubric = asset.rubric || {};

  const tvChartUrl = `https://www.tradingview.com/chart/?symbol=BINANCE:${asset.symbol}`;
  const binanceSpotUrl = `https://www.binance.com/en/trade/${asset.baseAsset}_USDT`;
  const binanceFuturesUrl = asset.hasFutures ? `https://www.binance.com/en/futures/${asset.baseAsset}USDT` : null;
  const defillamaUrl = asset.defillamaSlug ? `https://defillama.com/protocol/${asset.defillamaSlug}` : null;

  return (
    <div className="scanner-details-panel">
      {/* 1. Score Breakdown Decomposition (4 Pillars) */}
      <div className="details-section">
        <div className="breakdown-header">
          <h4 className="details-subhead">Phân rã 4 trụ cột điểm số ({WINDOW_LABELS[selectedWindow]})</h4>
          <div className="total-score-callout">
            <span className="details-meta-label">Điểm tổng</span>
            <strong className="details-total-score">{fmtScore(scores.totalScore)}</strong>
            <span className="details-meta-label">/ 100</span>
          </div>
        </div>

        <div className="pillars-score-grid">
          <div className="pillar-score-item">
            <div className="pillar-card-head">
              <span className="pillar-name">Relative Strength (40%)</span>
              <strong className="pillar-val">{fmtScore(scores.rsPillar)}</strong>
            </div>
            <div className="pillar-card-body">
              <div className="metric-subrow">
                <span>RS vs BTC</span>
                <strong className={metrics.rsBtc > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  P{win.percentiles?.rsBtc != null ? Math.round(win.percentiles.rsBtc) : '-'} ({fmtPct(metrics.rsBtc)})
                </strong>
              </div>
              <div className="metric-subrow">
                <span>RS vs ETH</span>
                <strong className={metrics.rsEth > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  P{win.percentiles?.rsEth != null ? Math.round(win.percentiles.rsEth) : '-'} ({fmtPct(metrics.rsEth)})
                </strong>
              </div>
            </div>
          </div>

          <div className="pillar-score-item">
            <div className="pillar-card-head">
              <span className="pillar-name">Dòng tiền &amp; Phái sinh (25%)</span>
              <strong className="pillar-val">{fmtScore(scores.flowPillar)}</strong>
            </div>
            <div className="pillar-card-body">
              <div className="metric-subrow">
                <span>Spot pressure (70%)</span>
                <strong className={metrics.spotCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  P{win.percentiles?.spotFlowPressure != null ? Math.round(win.percentiles.spotFlowPressure) : '-'} ({fmtPct(metrics.spotFlowPressure * 100)})
                </strong>
              </div>
              <div className="metric-subrow">
                <span>Xác nhận phái sinh (30%)</span>
                <strong className="text-cyan-400">
                  {scores.flowMode === 'spot_fallback'
                    ? 'Spot-only'
                    : `${scores.derivativesConfirmationScore || 0}/100${asset.futuresSource === 'okx' ? ' (OKX)' : asset.futuresSource === 'binance' ? ' (Binance)' : ''}`}
                </strong>
              </div>
            </div>
          </div>

          <div className="pillar-score-item">
            <div className="pillar-card-head">
              <span className="pillar-name">Fundamentals (25%)</span>
              <strong className="pillar-val">{fmtScore(scores.fundPillar)}</strong>
            </div>
            <div className="pillar-card-body">
              <div className="metric-subrow">
                <span>Định lượng sector (60%)</span>
                <strong>
                  {fmtScore(scores.quantSectorScore)}
                  {scores.quantPeerScope === 'universe_fallback' ? ' (Universe)' : ''}
                </strong>
              </div>
              <div className="metric-subrow">
                <span>Qualitative rubric (40%)</span>
                <strong>{fmtScore(scores.rubricScore)}</strong>
              </div>
            </div>
          </div>

          <div className="pillar-score-item">
            <div className="pillar-card-head">
              <span className="pillar-name">Thanh khoản (10%)</span>
              <strong className="pillar-val">{fmtScore(scores.liqPillar)}</strong>
            </div>
            <div className="pillar-card-body">
              <div className="metric-subrow">
                <span>Volume cửa sổ (50%)</span>
                <strong>{fmtScore(win.percentiles?.windowVolume)}</strong>
              </div>
              <div className="metric-subrow">
                <span>Độ ổn định 30D (50%)</span>
                <strong>{fmtScore(win.percentiles?.volumeStability)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Three-Window Comparison & Rubric Split */}
      <div className="details-split-grid">
        <div className="details-section">
          <h4 className="details-subhead">Đối chiếu chỉ số 3 cửa sổ</h4>
          <table className="windows-comparison-table">
            <thead>
              <tr>
                <th>Chỉ số</th>
                <th>24H</th>
                <th>7D</th>
                <th>30D</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Biến động giá USD</td>
                <td className={asset.windows?.['24h']?.metrics?.priceChangePct > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['24h']?.metrics?.priceChangePct)}
                </td>
                <td className={asset.windows?.['7d']?.metrics?.priceChangePct > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['7d']?.metrics?.priceChangePct)}
                </td>
                <td className={asset.windows?.['30d']?.metrics?.priceChangePct > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['30d']?.metrics?.priceChangePct)}
                </td>
              </tr>
              <tr>
                <td>RS vs BTC</td>
                <td className={asset.windows?.['24h']?.metrics?.rsBtc > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['24h']?.metrics?.rsBtc)}
                </td>
                <td className={asset.windows?.['7d']?.metrics?.rsBtc > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['7d']?.metrics?.rsBtc)}
                </td>
                <td className={asset.windows?.['30d']?.metrics?.rsBtc > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['30d']?.metrics?.rsBtc)}
                </td>
              </tr>
              <tr>
                <td>RS vs ETH</td>
                <td className={asset.windows?.['24h']?.metrics?.rsEth > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['24h']?.metrics?.rsEth)}
                </td>
                <td className={asset.windows?.['7d']?.metrics?.rsEth > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['7d']?.metrics?.rsEth)}
                </td>
                <td className={asset.windows?.['30d']?.metrics?.rsEth > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtPct(asset.windows?.['30d']?.metrics?.rsEth)}
                </td>
              </tr>
              <tr>
                <td>Spot CVD (Binance)</td>
                <td className={asset.windows?.['24h']?.metrics?.spotCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['24h']?.metrics?.spotCvd)}
                </td>
                <td className={asset.windows?.['7d']?.metrics?.spotCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['7d']?.metrics?.spotCvd)}
                </td>
                <td className={asset.windows?.['30d']?.metrics?.spotCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['30d']?.metrics?.spotCvd)}
                </td>
              </tr>
              <tr>
                <td>Futures CVD (Binance)</td>
                <td className={asset.windows?.['24h']?.metrics?.futuresCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['24h']?.metrics?.futuresCvd)}
                </td>
                <td className={asset.windows?.['7d']?.metrics?.futuresCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['7d']?.metrics?.futuresCvd)}
                </td>
                <td className={asset.windows?.['30d']?.metrics?.futuresCvd > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {fmtCvd(asset.windows?.['30d']?.metrics?.futuresCvd)}
                </td>
              </tr>
              <tr>
                <td>ΔOI Base (Coin)</td>
                <td>{fmtPct(asset.windows?.['24h']?.metrics?.deltaOiBasePct)}</td>
                <td>{fmtPct(asset.windows?.['7d']?.metrics?.deltaOiBasePct)}</td>
                <td>{fmtPct(asset.windows?.['30d']?.metrics?.deltaOiBasePct)}</td>
              </tr>
              <tr>
                <td>Funding trung bình ngày</td>
                <td>{fmtPct((asset.windows?.['24h']?.metrics?.fundingAvgDaily || 0) * 100, true, 4)}</td>
                <td>{fmtPct((asset.windows?.['7d']?.metrics?.fundingAvgDaily || 0) * 100, true, 4)}</td>
                <td>{fmtPct((asset.windows?.['30d']?.metrics?.fundingAvgDaily || 0) * 100, true, 4)}</td>
              </tr>
              <tr>
                <td>Nhãn dòng tiền</td>
                <td>{asset.windows?.['24h']?.metrics?.flowLabelText || '---'}</td>
                <td>{asset.windows?.['7d']?.metrics?.flowLabelText || '---'}</td>
                <td>{asset.windows?.['30d']?.metrics?.flowLabelText || '---'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3. Qualitative Rubric & Evidence Breakdown */}
        <div className="details-section">
          <h4 className="details-subhead">Hồ sơ Fundamentals &amp; Rubric (hạn 90 ngày)</h4>
          <div className="rubric-stack">
            <div className="rubric-item">
              <div className="rubric-box-head">
                <span className="pillar-name">Sản phẩm (50%)</span>
                <strong className="pillar-val">{rubric.productScore ?? '---'} / 100</strong>
              </div>
              <p className="rubric-evidence-text">{rubric.productEvidence || 'Chưa có bằng chứng hoạt động trả phí.'}</p>
            </div>

            <div className="rubric-item">
              <div className="rubric-box-head">
                <span className="pillar-name">Giá trị cho token (50%)</span>
                <strong className="pillar-val">{rubric.tokenAccrualScore ?? '---'} / 100</strong>
              </div>
              <p className="rubric-evidence-text">{rubric.tokenAccrualEvidence || 'Chưa có cơ chế token accrual được ghi nhận.'}</p>
            </div>
          </div>

          <div className="rubric-meta-row">
            <span>Đánh giá: <strong>{rubric.evaluatedAt ? rubric.evaluatedAt.slice(0, 10) : '---'}</strong></span>
            <span>Hết hạn: <strong>{rubric.expiresAt ? rubric.expiresAt.slice(0, 10) : '---'}</strong></span>
            {rubric.sourceUrl && (
              <a href={rubric.sourceUrl} target="_blank" rel="noreferrer" className="rubric-source-link">
                Nguồn chính thức <ExternalLink size={12} />
              </a>
            )}
          </div>

          {/* 4. External Links Footer */}
          <div className="details-footer-links">
            <a href={binanceSpotUrl} target="_blank" rel="noreferrer" className="details-link-btn">
              Binance Spot <ExternalLink size={12} />
            </a>
            {binanceFuturesUrl && (
              <a href={binanceFuturesUrl} target="_blank" rel="noreferrer" className="details-link-btn">
                Binance Futures <ExternalLink size={12} />
              </a>
            )}
            <a href={tvChartUrl} target="_blank" rel="noreferrer" className="details-link-btn">
              TradingView <ExternalLink size={12} />
            </a>
            {defillamaUrl && (
              <a href={defillamaUrl} target="_blank" rel="noreferrer" className="details-link-btn">
                DefiLlama <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

// ── MAIN SCANNER COMPONENT ───────────────────────────────────────────────────

export default function ScannerTab({ isActive }) {
  const { isModuleHidden } = useModuleVisibility();
  const [manifest, setManifest] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedWindow, setSelectedWindow] = useState(DEFAULT_WINDOW);
  const [currentSnapshot, setCurrentSnapshot] = useState(null);
  const [priorSnapshot1d, setPriorSnapshot1d] = useState(null);
  const [priorSnapshot7d, setPriorSnapshot7d] = useState(null);
  const [priorSnapshot30d, setPriorSnapshot30d] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedRow, setExpandedRow] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Filters & Sorting
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState(SORT_FIELDS.SCORE);
  const [sortDirection, setSortDirection] = useState('desc'); // 'asc' | 'desc'

  // Load Manifest on Mount
  useEffect(() => {
    let isMounted = true;
    async function init() {
      setIsLoading(true);
      const man = await loadScannerManifest();
      if (isMounted && man) {
        setManifest(man);
        const latest = man.latestDate || man.snapshots?.[0]?.date;
        setSelectedDate(latest);
      }
    }
    init();
    return () => { isMounted = false; };
  }, []);

  // Load Snapshot when selectedDate changes
  const fetchSnapshotData = useCallback(async (date, activeManifest = manifest, forceRefresh = false) => {
    if (!date) return;
    setIsLoading(true);
    try {
      const snap = await loadDailySnapshot(date, activeManifest, forceRefresh);
      setCurrentSnapshot(snap);

      // Try loading prior 1d, 7d, and 30d snapshots for delta tracking
      if (activeManifest?.snapshots) {
        const { date1d, date7d, date30d } = findPriorSnapshotDates(activeManifest, date);
        const [snap1d, snap7d, snap30d] = await Promise.all([
          date1d ? loadDailySnapshot(date1d, activeManifest, forceRefresh) : Promise.resolve(null),
          date7d ? loadDailySnapshot(date7d, activeManifest, forceRefresh) : Promise.resolve(null),
          date30d ? loadDailySnapshot(date30d, activeManifest, forceRefresh) : Promise.resolve(null),
        ]);
        setPriorSnapshot1d(snap1d);
        setPriorSnapshot7d(snap7d);
        setPriorSnapshot30d(snap30d);
      } else {
        setPriorSnapshot1d(null);
        setPriorSnapshot7d(null);
        setPriorSnapshot30d(null);
      }
    } catch (e) {
      console.error('[ScannerTab] Failed to load snapshot:', e);
    } finally {
      setIsLoading(false);
    }
  }, [manifest]);

  useEffect(() => {
    if (selectedDate) {
      fetchSnapshotData(selectedDate);
    }
  }, [selectedDate, fetchSnapshotData]);

  // Hydrate assets with tracking deltas
  const hydratedAssets = useMemo(() => {
    if (!currentSnapshot) return [];
    return hydrateAssetsWithTracking(currentSnapshot, priorSnapshot1d, priorSnapshot7d, priorSnapshot30d, selectedWindow);
  }, [currentSnapshot, priorSnapshot1d, priorSnapshot7d, priorSnapshot30d, selectedWindow]);

  // Filter and Sort Assets
  const filteredAssets = useMemo(() => {
    return hydratedAssets.filter(asset => {
      // Sector filter
      if (sectorFilter !== 'ALL' && asset.sector !== sectorFilter) {
        return false;
      }

      // Status filter (Completeness)
      const isComp = asset.windows?.[selectedWindow]?.completeness?.isComplete;
      if (statusFilter === 'COMPLETE' && !isComp) return false;
      if (statusFilter === 'INCOMPLETE' && isComp) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const sym = (asset.symbol || '').toLowerCase();
        const name = (asset.name || '').toLowerCase();
        const base = (asset.baseAsset || '').toLowerCase();
        if (!sym.includes(query) && !name.includes(query) && !base.includes(query)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const winA = a.windows?.[selectedWindow] || {};
      const winB = b.windows?.[selectedWindow] || {};
      const diffKey = selectedWindow === '24h' ? 'diff1d' : `diff${selectedWindow}`;

      let valA = null;
      let valB = null;

      switch (sortField) {
        case SORT_FIELDS.RANK:
          valA = winA.rank != null ? winA.rank : 9999;
          valB = winB.rank != null ? winB.rank : 9999;
          return sortDirection === 'asc' ? valA - valB : valB - valA;

        case SORT_FIELDS.SCORE:
          valA = winA.scores?.totalScore != null ? winA.scores.totalScore : -9999;
          valB = winB.scores?.totalScore != null ? winB.scores.totalScore : -9999;
          break;

        case SORT_FIELDS.DELTA_SCORE:
          valA = a.tracking?.[diffKey]?.deltaScore != null ? a.tracking[diffKey].deltaScore : -9999;
          valB = b.tracking?.[diffKey]?.deltaScore != null ? b.tracking[diffKey].deltaScore : -9999;
          break;

        case SORT_FIELDS.DELTA_RANK:
          valA = a.tracking?.[diffKey]?.deltaRank != null ? a.tracking[diffKey].deltaRank : -9999;
          valB = b.tracking?.[diffKey]?.deltaRank != null ? b.tracking[diffKey].deltaRank : -9999;
          break;

        case SORT_FIELDS.RS_BTC:
          valA = winA.metrics?.rsBtc != null ? winA.metrics.rsBtc : -9999;
          valB = winB.metrics?.rsBtc != null ? winB.metrics.rsBtc : -9999;
          break;

        case SORT_FIELDS.RS_ETH:
          valA = winA.metrics?.rsEth != null ? winA.metrics.rsEth : -9999;
          valB = winB.metrics?.rsEth != null ? winB.metrics.rsEth : -9999;
          break;

        case SORT_FIELDS.SPOT_FLOW:
          valA = winA.metrics?.spotCvd != null ? winA.metrics.spotCvd : -999999999;
          valB = winB.metrics?.spotCvd != null ? winB.metrics.spotCvd : -999999999;
          break;

        case SORT_FIELDS.VOLUME:
          valA = winA.metrics?.quoteVolume != null ? winA.metrics.quoteVolume : -9999;
          valB = winB.metrics?.quoteVolume != null ? winB.metrics.quoteVolume : -9999;
          break;

        default:
          valA = winA.scores?.totalScore != null ? winA.scores.totalScore : -9999;
          valB = winB.scores?.totalScore != null ? winB.scores.totalScore : -9999;
      }

      if (valA === valB) return 0;
      return sortDirection === 'asc' ? valA - valB : valB - valA;
    });
  }, [hydratedAssets, sectorFilter, statusFilter, searchQuery, sortField, sortDirection, selectedWindow]);

  // Handle Sort Toggle
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection(field === SORT_FIELDS.RANK ? 'asc' : 'desc');
    }
  };

  const isStale = isSnapshotStale(currentSnapshot?.asOf);
  const summary = currentSnapshot?.summary?.[selectedWindow] || null;

  const handleExportCsv = () => {
    if (!currentSnapshot) return;
    const exportSnap = { ...currentSnapshot, assets: hydratedAssets };
    const csv = exportScannerCsv(exportSnap, selectedWindow);
    const filename = `scanner_v9_${selectedDate}_${selectedWindow}.csv`;
    triggerFileDownload(csv, filename, 'text/csv');
  };

  const handleExportJson = () => {
    if (!currentSnapshot) return;
    const exportSnap = { ...currentSnapshot, assets: hydratedAssets };
    const jsonStr = exportScannerJson(exportSnap, selectedWindow);
    const filename = `scanner_v9_${selectedDate}_${selectedWindow}.json`;
    triggerFileDownload(jsonStr, filename, 'application/json');
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    const man = await loadScannerManifest(true);
    if (man) {
      setManifest(man);
      const targetDate = selectedDate || man.latestDate || man.snapshots?.[0]?.date;
      if (targetDate) {
        await fetchSnapshotData(targetDate, man, true);
      }
    }
    setIsLoading(false);
  };

  const renderSortIcon = (field) => {
    if (sortField !== field) {
      return <ArrowUpDown size={13} className="sort-icon-idle" />;
    }
    return sortDirection === 'asc'
      ? <ChevronUp size={14} className="sort-icon-active" />
      : <ChevronDown size={14} className="sort-icon-active" />;
  };

  return (
    <div className="scanner-tab-container">
      {/* ── 1. HEADER & CONTROL MASTHEAD ─────────────────────────────────── */}
      <header className="scanner-masthead">
        <div className="scanner-header-left">
          <div className="scanner-heading-group">
            <h2 className="scanner-main-title">Altcoin Scanner {SCANNER_VERSION}</h2>
            <DataOriginBadge origin="history" label="Snapshot ngày" compact />
          </div>
          <p className="scanner-subtitle">
            Xếp hạng 50 Altcoin thanh khoản Spot cao nhất theo 4 trụ cột: RS (40%), Dòng tiền (25%), Fundamentals (25%) và Thanh khoản (10%).
          </p>
        </div>

        <div className="scanner-header-right">
          <div className="scanner-control-group">
            <label className="scanner-control-label" htmlFor="scanner-date-select">
              <Clock size={14} /> Snapshot
            </label>
            <select
              id="scanner-date-select"
              className="scanner-select"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            >
              {(manifest?.snapshots || []).map(s => (
                <option key={s.date} value={s.date}>
                  {s.date} (UTC)
                </option>
              ))}
            </select>
          </div>

          <div className="segmented-control" role="group" aria-label="Khung thời gian">
            {WINDOWS.map(winKey => (
              <button
                type="button"
                key={winKey}
                className={`segmented-btn ${selectedWindow === winKey ? 'is-active' : ''}`}
                onClick={() => setSelectedWindow(winKey)}
              >
                {WINDOW_LABELS[winKey]}
              </button>
            ))}
          </div>

          <div className="scanner-actions-row">
            <button
              type="button"
              className="scanner-utility-btn"
              onClick={() => setIsDrawerOpen(true)}
              title="Xem phương pháp luận"
            >
              <Info size={14} /> <span>Phương pháp luận</span>
            </button>

            <div className="scanner-export-group" role="group" aria-label="Xuất dữ liệu">
              <button
                type="button"
                className="scanner-export-btn"
                onClick={handleExportCsv}
                title="Xuất CSV"
              >
                <Download size={13} /> CSV
              </button>
              <button
                type="button"
                className="scanner-export-btn"
                onClick={handleExportJson}
                title="Xuất JSON"
              >
                JSON
              </button>
            </div>

            <button
              type="button"
              className={`scanner-icon-btn ${isLoading ? 'is-loading' : ''}`}
              onClick={handleRefresh}
              title="Làm mới snapshot"
              aria-label="Làm mới snapshot"
            >
              <RefreshCw size={14} className={isLoading ? 'spinning' : ''} />
            </button>
          </div>
        </div>
      </header>

      {/* ── STALE WARNING BANNER ─────────────────────────────────────────── */}
      {isStale && (
        <div className="scanner-stale-banner" role="alert">
          <AlertTriangle size={16} className="text-amber-400 shrink-0" />
          <span>
            <strong>Cảnh báo snapshot cũ:</strong> Dữ liệu snapshot hiện tại được tạo hơn 36 giờ trước. Hệ thống tự động cập nhật hằng ngày lúc 08:15 VN (01:15 UTC).
          </span>
        </div>
      )}

      {/* ── 2. UNIFIED SUMMARY LEDGER STRIP ──────────────────────────────── */}
      {summary && (
        <section className="scanner-ledger-strip" aria-label="Tóm tắt snapshot">
          <div className="ledger-metric">
            <span className="stat-label">Độ đầy đủ dữ liệu</span>
            <div className="stat-val-group">
              <strong className="stat-primary-val">{summary.completeCount}</strong>
              <span className="stat-secondary-val">/ {summary.totalAssets} đủ 4 trụ</span>
            </div>
            <div className="stat-progress-bar">
              <div
                className="stat-progress-fill"
                style={{ width: `${(summary.completeCount / Math.max(summary.totalAssets, 1)) * 100}%` }}
              />
            </div>
            {summary.rankedCount != null && (
              <span className="stat-footnote">
                {summary.rankedCount}/{summary.totalAssets} tài sản có điểm xếp hạng
              </span>
            )}
          </div>

          <div className="ledger-metric">
            <span className="stat-label">Vượt benchmark (RS &gt; 0)</span>
            <div className="stat-benchmark-split">
              <span>
                <span className="stat-secondary-val">BTC </span>
                <strong className="stat-primary-val text-emerald-400">{fmtPct(summary.rsBtcPositiveRatio, false, 0)}</strong>
              </span>
              <span>
                <span className="stat-secondary-val">ETH </span>
                <strong className="stat-primary-val text-cyan-400">{fmtPct(summary.rsEthPositiveRatio, false, 0)}</strong>
              </span>
            </div>
            <span className="stat-footnote">
              Trung vị: BTC {fmtPct(summary.medianRsBtc)} / ETH {fmtPct(summary.medianRsEth)}
            </span>
          </div>

          <div className="ledger-metric">
            <span className="stat-label">Cơ cấu dòng tiền</span>
            <div className="stat-flow-inline">
              <span>Spot <strong className="text-emerald-400">{summary.flowDistribution?.SPOT_SUPPORTED || 0}</strong></span>
              <span className="stat-sep">/</span>
              <span>Phái sinh <strong className="text-cyan-400">{summary.flowDistribution?.DERIVATIVES_DOMINATED || 0}</strong></span>
              <span className="stat-sep">/</span>
              <span>Covering <strong className="text-indigo-400">{summary.flowDistribution?.SHORT_COVERING || 0}</strong></span>
            </div>
            <span className="stat-footnote">Phân bổ theo khung {WINDOW_LABELS[selectedWindow]}</span>
          </div>

          <div className="ledger-metric">
            <span className="stat-label">Benchmarks đóng nến UTC</span>
            <div className="stat-benchmark-split">
              <span>
                <span className="stat-secondary-val">BTC </span>
                <strong className="stat-primary-val">{fmtPrice(currentSnapshot?.benchmarks?.btc?.current)}</strong>
              </span>
              <span>
                <span className="stat-secondary-val">ETH </span>
                <strong className="stat-primary-val">{fmtPrice(currentSnapshot?.benchmarks?.eth?.current)}</strong>
              </span>
            </div>
            <span className="stat-footnote">
              Chốt mốc {currentSnapshot?.asOf ? currentSnapshot.asOf.slice(0, 10) : '---'} 00:00 UTC
            </span>
          </div>
        </section>
      )}

      {/* ── 3. INTEGRATED FILTER TOOLBAR + MAIN RANKING TABLE ────────────── */}
      <section className="scanner-table-surface" aria-label="Bảng xếp hạng Altcoin">
        <div className="scanner-filter-bar">
          <div className="filter-group">
            <label className="filter-label" htmlFor="scanner-sector-filter">Nhóm ngành</label>
            <select
              id="scanner-sector-filter"
              className="scanner-select"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
            >
              {SECTOR_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label className="filter-label" htmlFor="scanner-status-filter">Trạng thái</label>
            <select
              id="scanner-status-filter"
              className="scanner-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-search-wrap">
            <Search size={14} className="search-icon text-muted" />
            <input
              type="text"
              className="scanner-search-input"
              placeholder="Tìm theo mã hoặc tên tài sản..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="filter-count-summary">
            Hiển thị <strong>{filteredAssets.length}</strong> / {hydratedAssets.length} tài sản
          </div>
        </div>

        <div className="scanner-table-scroll">
          {isLoading ? (
            <div className="scanner-loading-state">
              <RefreshCw size={22} className="animate-spin text-amber-400 mb-2" />
              <p>Đang tải dữ liệu snapshot...</p>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="scanner-empty-state">
              <Info size={22} className="text-muted mb-2" />
              <p className="text-contrast">Không tìm thấy tài sản nào phù hợp với bộ lọc.</p>
              <button
                type="button"
                className="scanner-utility-btn mt-3"
                onClick={() => { setSectorFilter('ALL'); setStatusFilter('ALL'); setSearchQuery(''); }}
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <table className="scanner-table">
              <thead>
                <tr>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.RANK ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.RANK)}
                  >
                    <div className="th-wrap">
                      <span>Tài sản</span>
                      {renderSortIcon(SORT_FIELDS.RANK)}
                    </div>
                  </th>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.SCORE ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.SCORE)}
                  >
                    <div className="th-wrap">
                      <span>Điểm tổng</span>
                      {renderSortIcon(SORT_FIELDS.SCORE)}
                    </div>
                  </th>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.DELTA_RANK ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.DELTA_RANK)}
                  >
                    <div className="th-wrap">
                      <span>Biến động hạng</span>
                      {renderSortIcon(SORT_FIELDS.DELTA_RANK)}
                    </div>
                  </th>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.RS_BTC ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.RS_BTC)}
                  >
                    <div className="th-wrap">
                      <span>RS vs BTC</span>
                      {renderSortIcon(SORT_FIELDS.RS_BTC)}
                    </div>
                  </th>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.RS_ETH ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.RS_ETH)}
                  >
                    <div className="th-wrap">
                      <span>RS vs ETH</span>
                      {renderSortIcon(SORT_FIELDS.RS_ETH)}
                    </div>
                  </th>
                  <th
                    className={`th-clickable ${sortField === SORT_FIELDS.SPOT_FLOW ? 'is-sorted' : ''}`}
                    onClick={() => handleSort(SORT_FIELDS.SPOT_FLOW)}
                  >
                    <div className="th-wrap">
                      <span>Dòng tiền Spot</span>
                      {renderSortIcon(SORT_FIELDS.SPOT_FLOW)}
                    </div>
                  </th>
                  <th>Phái sinh (Flow / OI / Funding)</th>
                  <th>Độ đầy đủ</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssets.map((asset) => {
                  const win = asset.windows?.[selectedWindow] || {};
                  const metrics = win.metrics || {};
                  const scores = win.scores || {};
                  const comp = win.completeness || {};
                  const tracking = asset.tracking || {};
                  const isExpanded = expandedRow === asset.symbol;

                  const rank = win.rank;
                  const totalScore = scores.totalScore;
                  
                  const diffKey = selectedWindow === '24h' ? 'diff1d' : `diff${selectedWindow}`;
                  const deltaScore = tracking[diffKey]?.deltaScore;
                  const deltaRank = tracking[diffKey]?.deltaRank;

                  return (
                    <React.Fragment key={asset.symbol}>
                      <tr
                        className={`scanner-row ${isExpanded ? 'is-expanded' : ''} ${!comp.isComplete ? 'is-incomplete' : ''}`}
                        onClick={() => setExpandedRow(isExpanded ? null : asset.symbol)}
                      >
                        {/* 1. Coin & Sector */}
                        <td>
                          <div className="asset-info-cell">
                            <span className="row-expand-chevron" aria-hidden="true">
                              {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </span>
                            <span className="asset-rank-num">
                              {rank != null ? `#${rank}` : '---'}
                            </span>
                            <div className="asset-names-group">
                              <div className="symbol-row">
                                <strong className="asset-symbol">{asset.baseAsset}</strong>
                                {tracking.isNewInUniverse && (
                                  <span className="new-coin-label">Mới</span>
                                )}
                              </div>
                              <span className="asset-submeta">
                                {asset.name}{asset.sector ? ` · ${asset.sector}` : ''}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Total Score (0-100) & Delta */}
                        <td>
                          <div className="score-cell-group">
                            {totalScore != null ? (
                              <>
                                <div className="score-badge-wrap">
                                  <strong className="score-number">{fmtScore(totalScore)}</strong>
                                  {deltaScore != null && (
                                    <span className={`score-delta-text ${deltaScore >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      {fmtPct(deltaScore, true, 1)}
                                    </span>
                                  )}
                                  {!comp.isComplete && (
                                    <span
                                      className="score-coverage-note text-amber-400"
                                      title={comp.missingReasons?.join(', ') || 'Xếp hạng một phần'}
                                    >
                                      {comp.coveragePct ?? ''}%
                                    </span>
                                  )}
                                </div>
                                <div className="score-micro-bar">
                                  <div className="score-micro-fill" style={{ width: `${Math.min(100, Math.max(0, totalScore))}%` }} />
                                </div>
                              </>
                            ) : (
                              <div className="score-incomplete-tag" title={comp.missingReasons?.join(', ') || 'Thiếu dữ liệu'}>
                                <span className="text-muted">---</span>
                                <span className="score-coverage-note text-amber-400">Thiếu {comp.missingPillars?.length || 1} trụ</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* 3. Delta Rank */}
                        <td>
                          <div className="delta-rank-cell">
                            {deltaRank != null ? (
                              deltaRank > 0 ? (
                                <span className="rank-delta text-emerald-400">
                                  <TrendingUp size={13} /> +{deltaRank}
                                </span>
                              ) : deltaRank < 0 ? (
                                <span className="rank-delta text-rose-400">
                                  <TrendingDown size={13} /> {deltaRank}
                                </span>
                              ) : (
                                <span className="text-muted">0</span>
                              )
                            ) : (
                              <span className="text-muted">---</span>
                            )}
                          </div>
                        </td>

                        {/* 4. RS / BTC */}
                        <td>
                          <div className="metric-stack-cell">
                            <strong className={metrics.rsBtc > 0 ? 'text-emerald-400' : metrics.rsBtc < 0 ? 'text-rose-400' : 'text-muted'}>
                              {fmtPct(metrics.rsBtc)}
                            </strong>
                            {win.percentiles?.rsBtc != null && (
                              <span className="cell-subtext">P{Math.round(win.percentiles.rsBtc)}</span>
                            )}
                          </div>
                        </td>

                        {/* 5. RS / ETH */}
                        <td>
                          <div className="metric-stack-cell">
                            <strong className={metrics.rsEth > 0 ? 'text-cyan-400' : metrics.rsEth < 0 ? 'text-rose-400' : 'text-muted'}>
                              {fmtPct(metrics.rsEth)}
                            </strong>
                            {win.percentiles?.rsEth != null && (
                              <span className="cell-subtext">P{Math.round(win.percentiles.rsEth)}</span>
                            )}
                          </div>
                        </td>

                        {/* 6. Spot Flow */}
                        <td>
                          <div className="metric-stack-cell">
                            <strong className={metrics.spotCvd > 0 ? 'text-emerald-400' : metrics.spotCvd < 0 ? 'text-rose-400' : 'text-muted'}>
                              {fmtCvd(metrics.spotCvd)}
                            </strong>
                            {metrics.spotFlowPressure != null && (
                              <span className="cell-subtext">
                                {fmtPct(metrics.spotFlowPressure * 100)} / vol
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 7. Derivatives (Flow / OI / Funding) */}
                        <td>
                          <div className="derivatives-cell">
                            <span className={`conclusion-badge badge-${
                              metrics.flowLabel === FLOW_LABELS.SPOT_SUPPORTED ? 'emerald' :
                              metrics.flowLabel === FLOW_LABELS.DERIVATIVES_DOMINATED ? 'cyan' :
                              metrics.flowLabel === FLOW_LABELS.SHORT_COVERING ? 'indigo' : 'slate'
                            }`}>
                              {metrics.flowLabelText || 'Hỗn hợp'}
                            </span>
                            {asset.hasFutures === true ? (
                              <span className="cell-subtext">
                                ΔOI {fmtPct(metrics.deltaOiBasePct)} · Fund {fmtPct((metrics.fundingAvgDaily || 0) * 100, true, 3)}/d
                                {asset.futuresSource === 'okx' ? ' · OKX' : ''}
                              </span>
                            ) : asset.hasFutures === null || asset.futuresSource === 'error' ? (
                              <span className="cell-subtext text-amber-400">Lỗi tải dữ liệu Futures</span>
                            ) : (
                              <span className="cell-subtext">Chỉ có Spot</span>
                            )}
                          </div>
                        </td>

                        {/* 8. Data Completeness */}
                        <td>
                          <div className="completeness-cell">
                            {comp.isComplete ? (
                              <span className="completeness-text text-emerald-400">
                                <ShieldCheck size={14} /> Đủ 4 trụ
                              </span>
                            ) : totalScore != null ? (
                              <span className="completeness-text text-amber-400" title={comp.missingReasons?.join(', ')}>
                                <AlertTriangle size={14} /> Một phần ({(comp.missingPillars?.length ? comp.missingPillars : comp.degradedComponents)?.join('+')})
                              </span>
                            ) : (
                              <span className="completeness-text text-amber-400" title={comp.missingReasons?.join(', ')}>
                                <AlertTriangle size={14} /> Thiếu ({comp.missingPillars?.join('+')})
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Row Details */}
                      {isExpanded && (
                        <tr className="scanner-details-row">
                          <td colSpan={8}>
                            <AssetRowDetails asset={asset} selectedWindow={selectedWindow} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* ── 4. COMPANION SUPPLY OVERHANG PANEL (BELOW PRIMARY TABLE) ─────── */}
      {!isModuleHidden('scanner_supply_overhang') && (
        <SupplyOverhangPanel isActive={isActive} assets={hydratedAssets} />
      )}

      {/* ── METHODOLOGY DRAWER MODAL ─────────────────────────────────────── */}
      <ScannerMethodologyDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}
