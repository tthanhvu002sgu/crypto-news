import React, { useState, useRef, useEffect, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

export const METRIC_METADATA = {
  btcPrice: {
    api: 'Binance WebSocket (btcusdt@ticker)',
    def: 'Giá giao dịch tức thời của Bitcoin trên sàn Binance Futures, cập nhật thời gian thực qua WebSocket.'
  },
  fng: {
    api: 'Alternative.me API (REST)',
    def: 'Chỉ số Sợ hãi & Tham lam đo lường tâm lý chung của thị trường từ 0 (Cực kỳ sợ hãi) đến 100 (Cực kỳ tham lam).'
  },
  funding: {
    api: 'Binance WebSocket (btcusdt@markPrice@1s)',
    def: 'Phí định kỳ trao đổi giữa bên Long và Short để giữ giá Futures cân bằng với Spot. Funding dương: Long trả Short; Funding âm: Short trả Long.',
    formula: 'Funding = (Premium Index + clamp(Interest Rate - Premium Index, -0.05%, 0.05%))'
  },
  oi: {
    api: 'Binance Futures API (REST)',
    def: 'Tổng số vị thế mua/bán phái sinh đang mở trên sàn Binance Futures, chưa được thanh toán hoặc đóng lại.'
  },
  lsRatio: {
    api: 'Binance Futures API (REST)',
    def: 'Tỷ lệ tài khoản giữ vị thế Long vs Short của nhà giao dịch cá nhân. L/S > 1.0 biểu thị đa số đang mua lên.'
  },
  btcDom: {
    api: 'CoinGecko API (REST)',
    def: 'Thị phần vốn hóa của Bitcoin so với tổng vốn hóa của toàn bộ thị trường tiền điện tử.'
  },
  stablecoin: {
    api: 'CoinGecko API (REST)',
    def: 'Tổng vốn hóa của hai stablecoin lớn nhất (USDT + USDC) làm chỉ số đại diện cho dòng vốn dự trữ ("thuốc súng") trên chuỗi.'
  },
  totalMcap: {
    api: 'CoinGecko API (REST)',
    def: 'Tổng giá trị vốn hóa thị trường của tất cả các đồng tiền điện tử đang lưu hành.'
  },
  volume24h: {
    api: 'Binance WebSocket (btcusdt@ticker)',
    def: 'Tổng giá trị giao dịch của BTC bằng đồng USDT trong vòng 24 giờ qua trên sàn Binance.'
  },
  range24h: {
    api: 'Binance WebSocket (btcusdt@ticker)',
    def: 'Mức giá thấp nhất (Low) và cao nhất (High) của BTC trong vòng 24 giờ qua.'
  },
  hashRate: {
    api: 'Blockchain.info API (REST)',
    def: 'Tổng năng lượng tính toán (sức mạnh khai thác) đang bảo mật cho mạng lưới blockchain Bitcoin.'
  },
  difficulty: {
    api: 'Blockchain.info API (REST)',
    def: 'Độ khó thuật toán đào block mới của Bitcoin, tự động điều chỉnh sau mỗi 2016 block để duy trì thời gian ra block khoảng 10 phút.'
  },
  txCount: {
    api: 'Blockchain.info API (REST)',
    def: 'Tổng số giao dịch thành công trên chuỗi Bitcoin trong vòng 24 giờ qua.'
  },
  blockTime: {
    api: 'Blockchain.info API (REST)',
    def: 'Thời gian trung bình để khai thác một khối block Bitcoin mới trong 24 giờ qua.'
  },
  activeAddr: {
    api: 'CoinMetrics Community API (REST)',
    def: 'Số lượng địa chỉ ví độc nhất có phát sinh giao dịch gửi hoặc nhận BTC trên mạng lưới blockchain trong ngày.'
  },
  productionCost: {
    api: 'Blockchain.info (Tính toán dựa trên Độ khó Mạng lưới)',
    def: 'Khoảng ước tính chi phí điện (+ opex thô) để khai thác 1 BTC mới quanh baseline cố định (26 J/TH @ $0.05/kWh + 10% opex). Biên chỉ là sai số model −5% / +10% so với mid — không phải min–max toàn ngành mining. Không gồm pool fee, CapEx ASIC đầy đủ hay transaction fees.',
    formula: 'mid = energy model; low = mid×0.95; high = mid×1.10'
  },
  mvrv: {
    api: 'CoinMetrics Community API (REST)',
    def: 'Tỷ lệ giữa Vốn hóa thị trường vs Vốn hóa thực tế. MVRV > 3.5 báo hiệu đỉnh bong bóng; MVRV < 1.0 báo hiệu vùng tích lũy đáy rẻ.',
    formula: 'MVRV = Market Cap / Realized Cap'
  },
  ethMvrv: {
    api: 'CoinMetrics Community API (REST)',
    def: 'MVRV Ratio của Ethereum. Tương tự BTC, phản ánh mức độ định giá quá cao hoặc quá thấp của mạng lưới ETH so với giá trị thực tế.',
    formula: 'MVRV = Market Cap / Realized Cap'
  },
  btcNupl: {
    api: 'CoinMetrics (Tính toán từ MVRV)',
    def: 'Net Unrealized Profit/Loss của Bitcoin. Đo lường tỷ lệ phần trăm vốn hóa thị trường đang ở trạng thái lãi hoặc lỗ chưa thực hiện. NUPL < 0: Đầu hàng; > 0.75: Hưng phấn tột độ.',
    formula: 'NUPL = 1 - (1 / MVRV)'
  },
  ethNupl: {
    api: 'CoinMetrics (Tính toán từ MVRV)',
    def: 'Net Unrealized Profit/Loss của Ethereum. Đo lường tỷ lệ phần trăm vốn hóa ETH đang ở trạng thái lãi hoặc lỗ chưa thực hiện.',
    formula: 'NUPL = 1 - (1 / MVRV)'
  },
  btcSupplyProfit: {
    api: 'Mô hình ước tính từ MVRV',
    def: 'Ước tính Tỷ lệ % nguồn cung Bitcoin đang có lời (Percent Supply in Profit) dựa trên mô hình hồi quy toán học từ MVRV được hiệu chuẩn theo dữ liệu lịch sử.',
    formula: 'SupplyInProfit ≈ -10 + 52 × MVRV - 1.5 × MVRV²'
  },
  ethSupplyProfit: {
    api: 'Mô hình ước tính từ MVRV',
    def: 'Ước tính Tỷ lệ % nguồn cung Ethereum đang có lời (Percent Supply in Profit) dựa trên mô hình hồi quy toán học từ MVRV.',
    formula: 'SupplyInProfit ≈ -10 + 52 × MVRV - 1.5 × MVRV²'
  },
  ssr: {
    api: 'Glassnode SSR Oscillator (Z-Score)',
    def: 'Đo lường sức mua của Stablecoin so với Vốn hóa BTC.\nThay vì dùng SSR tĩnh, mô hình sử dụng Z-Score (độ lệch chuẩn) so với Đường trung bình 200 ngày (SMA200) để xác định vùng quá mua/quá bán.\n• Z < -2: Sức mua dồi dào (Oversold)\n• Z > +2: Sức mua cạn kiệt (Overheated)',
    formula: 'Z-Score = (SSR - SMA200) / Standard_Deviation'
  },
  cvd: {
    api: 'Binance REST Kline + WebSocket (Futures & Spot)',
    def: 'Cumulative Volume Delta (CVD) với mốc neo cố định UTC Anchor (2020-01-01) cho biểu đồ lịch sử bất biến, và Net Delta độc lập cho từng khung thời gian (24H/7D/30D).',
    formula: 'CVD = Σ(Taker Buy Vol) - Σ(Taker Sell Vol) từ mốc UTC Anchor 2020',
  },
  whaleWalls: {
    api: 'Binance Futures API (REST - 1000 levels)',
    def: 'Mật độ các lệnh giới hạn (Limit Orders) có giá trị cực lớn (≥ $500K) đang chờ khớp, đóng vai trò như các vùng nam châm thanh khoản.',
    formula: 'Support/Resistance Walls ≥ $500K'
  },
  obi: {
    api: 'Binance / Bybit / OKX / Bitget / Coinbase (REST Depth)',
    def: 'Chênh lệch khối lượng giữa tổng lệnh mua chờ (Bids) và bán chờ (Asks) tách riêng cho Futures OBI và Spot OBI. So sánh 2 mục giúp phát hiện Spot kê đỡ giá hoặc Futures kéo bid ảo.',
    formula: 'OBI = (ΣBidVol - ΣAskVol) / (ΣBidVol + ΣAskVol)'
  },
  leverageStress: {
    api: 'Binance, Bybit, OKX, Bitget, Hyperliquid (Public REST)',
    def: 'Đo mức độ phình đòn bẩy toàn thị trường phái sinh BTC độc lập với hướng Bull/Bear. Khi phân vị OI 30D cao, tỷ lệ OI/Spot lớn và Funding lệch cực đoan, rủi ro thanh lý dây chuyền tăng vọt.',
    formula: 'HEATED: Pctl ≥ 75% | OI/Spot ≥ 1.5× | Funding ≥ +0.025% / ≤ -0.015%'
  },
  oiPercentile30d: {
    api: 'Multi-Exchange OI History (30D UTC Cohort)',
    def: 'Xếp hạng tổng OI BTC hiện tại so với 30 ngày gần nhất trên đúng cùng nhóm sàn có đủ dữ liệu. Phân vị ≥ 75% báo hiệu đòn bẩy nóng; ≥ 90% là vùng dễ nổ biến động lớn.',
    formula: 'Percentile = (Số ngày OI < hiện tại + 0.5 × bằng) / Số ngày chung × 100'
  },
  oiDrawdown30d: {
    api: 'Multi-Exchange OI History (30D UTC Cohort)',
    def: 'Mức sụt giảm OI hiện tại so với đỉnh 30 ngày. Drawdown sâu (20%–50%+) cho thấy thị trường vừa trải qua pha rũ bỏ đòn bẩy (deleveraging).',
    formula: 'Drawdown = max(0, (1 - OI_now / OI_peak_30D) × 100%)'
  },
  oiWeightedFunding: {
    api: '5-Exchange Funding Rates (Normalized to 8H)',
    def: 'Phí funding trung bình gia quyền theo quy mô OI USD của từng sàn (quy đổi về kỳ 8 giờ). Phản ánh chi phí duy trì vị thế của dòng tiền lớn thay vì trung bình cộng đơn thuần.',
    formula: 'Σ(Funding_8h_i × OI_USD_i) / Σ(OI_USD_i)'
  },
  oiToSpot: {
    api: 'Multi-Exchange Perp OI / 24H Spot Volume',
    def: 'So sánh quy mô hợp đồng mở phái sinh với thanh khoản giao ngay 24h trên cùng nhóm sàn. Tỷ lệ ≥ 1.5×–2.0× cho thấy phái sinh đang phình lớn hơn nền Spot, dễ trượt giá mạnh.',
    formula: 'OI / Spot = Σ(Perp OI USD) / Σ(Spot Vol 24H USD)'
  },
  marketFragility: {
    api: 'Perp Order Books (±2%) + 15m OI + Coinalyze Liquidations',
    def: 'Đo độ mong manh sổ lệnh (Slippage-at-Risk) và dòng lệnh cưỡng bức (Forced Flow). Phân biệt 3 trạng thái: Dễ vỡ (đòn bẩy dày trên sổ lệnh mỏng), Đang Cascade (OI tụt + thanh lý bùng nổ), và Đã giảm đòn bẩy.',
    formula: 'FRAGILE: Pctl ≥ 75% & OI/Depth(±2%) ≥ 100×'
  },
  depthBand2Pct: {
    api: 'Binance, Bybit, OKX, Bitget Perp Order Books',
    def: 'Tổng thanh khoản lệnh giới hạn Bid (đỡ giá) và Ask (chặn giá) nằm trong biên ±2% quanh giá trung bình. Chỉ tính các sàn trả về sổ lệnh đủ chạm biên ±2%.',
    formula: 'Bid/Ask USD trong [Mid × 0.98, Mid × 1.02]'
  },
  oiToDepth: {
    api: 'Matched-Venue Perp OI / ±2% Book Depth',
    def: 'Tỷ số giữa tổng OI phái sinh và độ sâu sổ lệnh ±2% trên cùng nhóm sàn (proxy cho Slippage-at-Risk). Tỷ số ≥ 100× báo hiệu sổ lệnh quá mỏng so với lượng đòn bẩy đang treo.',
    formula: 'Pressure = max(OI / BidDepth_2%, OI / AskDepth_2%)'
  },
  forcedFlow15m: {
    api: 'Public 15m OI + Coinalyze 15m Liquidations',
    def: 'Biến động OI theo BTC và khối lượng thanh lý đa sàn trong khung 15 phút đã đóng gần nhất. Giúp nhận biết thị trường đang giữa cú quét thanh lý hay đã hạ nhiệt.',
    formula: 'CASCADING: ΔOI_15m ≤ -0.5% & Liq_15m ≥ $1M (≥ 2× TB 2 khung trước)'
  },
  adlStress: {
    api: 'Multi-Exchange Perp Basis + 24H OI Delta',
    def: 'Cảnh báo gián tiếp áp lực Auto-Deleveraging (ADL) — cơ chế sàn tự cắt vị thế có lãi khi sổ lệnh & quỹ bảo hiểm không gánh nổi lệnh thanh lý phá sản.',
    formula: 'ADL_STRESS: Basis ≤ -1.0% đồng thời ΔOI 24h ≤ -10% trên cùng 1 sàn'
  },
  oiBaseline90d: {
    api: 'Bybit & OKX 90D Daily OI History',
    def: 'Đặt OI hiện tại vào bối cảnh trung hạn 90 ngày (1 quý) để tránh bị đánh lừa bởi vùng đỉnh/đáy cục bộ của khung 30 ngày.',
    formula: 'Percentile & Drawdown trên ≥ 81/90 ngày UTC chung'
  },
  cryptoCarry: {
    api: 'Deribit Dated Futures (60–120D) & FRED DGS3MO',
    def: 'Đo lợi suất Cash-and-Carry (mua Spot/ETF, bán Futures có kỳ hạn) sau khi trừ lãi suất trái phiếu Mỹ 3 tháng. Khi Carry Spread nén xuống ≤ +1 điểm %, các quỹ phòng hộ có xu hướng tháo lệnh arbitrage và bán Spot ETF.',
    formula: 'Carry Spread = ((Fut - Spot)/Spot × 365/DTE × 100%) - US_3M_Treasury'
  },
  stablecoinSupplyDelta: {
    api: 'DefiLlama Stablecoins API (Circulating USD-Pegged)',
    def: 'Biến động ròng vốn hóa stablecoin neo USD trong 30D và 90D, tách hoàn toàn khỏi biến động giá BTC. Cung co hẹp cho thấy thanh khoản đang rút thực sự khỏi hệ sinh thái crypto (hiệu ứng thắt chặt tiền tệ).',
    formula: 'ΔSupply = Supply(t) - Supply(t - N ngày UTC)'
  },
  datMnav: {
    api: 'CoinGecko Corporate Treasuries (MSTR, BMNR)',
    def: 'Hệ số mNAV = Giá trị doanh nghiệp (EV) chia cho giá trị kho crypto nắm giữ. Khi mNAV > 1.0×, công ty có thể phát hành cổ phiếu mua thêm coin (vòng phản xạ tăng); khi mNAV nén về ~1.0×, động cơ mua tự động tắt.',
    formula: 'mNAV = Enterprise Value / Crypto Treasury Value'
  },
  vpinToxicity: {
    api: 'Binance Futures WebSocket (btcusdt@aggTrade)',
    def: 'Volume-Synchronized Probability of Informed Trading (VPIN) đo xác suất dòng lệnh một chiều (toxic flow) theo các bucket cùng khối lượng. Khi VPIN ≥ 0.70, market maker dễ bị chọn lọc bất lợi và rút thanh khoản khỏi sổ lệnh.',
    formula: 'VPIN = Σ|V_buy - V_sell| / (N × V_bucket) trên 50 bucket'
  },
  supplyOverhang: {
    api: 'CoinGecko Market Supply & FDV',
    def: 'Đo rủi ro pha loãng nguồn cung altcoin (Low Float / High FDV). Float thấp (≤ 35%) hoặc FDV/MC cao (≥ 3×) báo hiệu lượng token khóa chờ mở khóa lớn, tạo áp lực xả cấu trúc.',
    formula: 'Float % = Circulating / Max Supply · Overhang cao khi Float ≤ 35% hoặc FDV/MC ≥ 3×'
  },
  coinbasePremium: {
    api: 'Coinbase Exchange (BTC-USD) vs Binance Spot (BTCUSDT)',
    def: 'Chênh lệch giá Spot trên Coinbase (dòng tiền USD / tổ chức Mỹ) so với Binance. Premium dương kéo dài khi giá tăng cho thấy lực cầu Spot thực từ thị trường Mỹ.',
    formula: 'Premium % = ((Coinbase BTC-USD - Binance BTCUSDT) / Binance BTCUSDT) × 100'
  },
  spotVolumeRatio: {
    api: 'Binance Spot & Futures Klines (Quote Volume)',
    def: 'Tỷ trọng khối lượng giao dịch Spot so với tổng thị trường (Spot + Futures). Tỷ trọng Spot tăng khi phá cản xác nhận dòng tiền thật tham gia thay vì chỉ đầu cơ đòn bẩy.',
    formula: 'Spot Share % = SpotVol / (SpotVol + FuturesVol) × 100'
  },
  multiExchangeCvd: {
    api: 'Binance, Bybit, OKX (Spot + Futures) & Coinbase (Spot)',
    def: 'Đối chiếu lực mua/bán chủ động (Taker Buy - Taker Sell) song song giữa Spot và Futures trên nhiều sàn để khắc phục điểm mù khi chỉ xem 1 sàn đơn lẻ.',
    formula: 'Net Delta = Σ(Taker Buy USD) - Σ(Taker Sell USD)'
  },
  dxy: {
    api: 'FRED API (REST)',
    def: 'Chỉ số sức mạnh đồng USD so với rổ tiền tệ lớn trên thế giới.'
  },
  fedRate: {
    api: 'FRED API (REST - Series FEDFUNDS)',
    def: 'Lãi suất liên bang do Ngân hàng Trung ương Mỹ (FED) ấn định.'
  },
  cpi: {
    api: 'FRED API (CPIAUCSL, transformation pc1)',
    def: 'Lạm phát CPI headline của Hoa Kỳ theo phần trăm thay đổi so với cùng kỳ năm trước. Giá trị này là CPI YoY, không phải mức chỉ số CPI 1982–1984=100.',
    formula: 'CPI YoY = (CPI hiện tại / CPI cùng kỳ năm trước - 1) × 100'
  },
  unrate: {
    api: 'FRED API (REST - Series UNRATE)',
    def: 'Tỷ lệ thất nghiệp của Hoa Kỳ, phần trăm lực lượng lao động không có việc làm.'
  },
  tenYearYield: {
    api: 'FRED API (REST - Series DGS10)',
    def: 'Lợi suất trái phiếu chính phủ Mỹ kỳ hạn 10 năm.'
  },
  sp500: {
    api: 'FRED API (REST - Series SP500)',
    def: 'Chỉ số chứng khoán S&P 500 đại diện cho 500 doanh nghiệp lớn nhất Hoa Kỳ.'
  },
  vix: {
    api: 'FRED API (REST - Series VIXCLS)',
    def: 'Chỉ số đo lường mức độ biến động dự kiến của thị trường chứng khoán (Fear Gauge).'
  },
  m2Supply: {
    api: 'FRED API (REST - Series M2SL)',
    def: 'Tổng cung tiền M2 của Hoa Kỳ (tính bằng tỷ USD), phản ánh mức độ thanh khoản cơ sở trong nền kinh tế.'
  },
  highYield: {
    api: 'FRED API (REST - Series BAMLH0A0HYM2EY)',
    def: 'Lợi suất chỉ số trái phiếu doanh nghiệp dưới mức đầu tư (High Yield / Junk Bonds) của Mỹ.'
  },
  qqq: {
    api: 'FRED API (REST - Series NASDAQ100)',
    def: 'Chỉ số chứng khoán Nasdaq 100 đại diện cho 100 công ty phi tài chính lớn nhất được giao dịch trên sàn Nasdaq.'
  },
  netLiquidity: {
    api: 'FRED API (REST)',
    def: 'Hệ thống thanh khoản ròng của Hoa Kỳ, đo lường lượng đô la thực tế lưu thông trong hệ thống tài chính sau khi loại trừ các tài khoản hút thanh khoản của Kho bạc và Fed.',
    formula: 'Net Liquidity = WALCL (Fed Assets) - WDTGAL (TGA) - RRPONTSYD (Reverse Repo)'
  },
  econCycle: {
    api: 'Khung lý thuyết Chu kỳ kinh tế (Macro Cycle Framework)',
    def: 'Kinh tế vận hành theo chu kỳ 4 giai đoạn: Nới lỏng -> Tăng trưởng -> Thắt chặt -> Suy thoái. Xác định đúng chu kỳ giúp nhà đầu tư chuẩn bị vốn, kiến thức và hạn chế tâm lý FOMO mua theo đám đông.'
  }
};

const TooltipContext = createContext({
  tooltipsEnabled: true,
  setTooltipsEnabled: () => {},
  lastSyncTime: null,
  setLastSyncTime: () => {}
});

export function TooltipProvider({ children }) {
  const [enabled, setEnabled] = useState(() => {
    return localStorage.getItem('tooltips-enabled') !== 'false';
  });
  const [lastSyncTime, setLastSyncTime] = useState(null);

  useEffect(() => {
    localStorage.setItem('tooltips-enabled', String(enabled));
  }, [enabled]);

  // Alt + T shortcut to toggle tooltips globally
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setEnabled(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <TooltipContext.Provider value={{ 
      tooltipsEnabled: enabled, 
      setTooltipsEnabled: setEnabled,
      lastSyncTime,
      setLastSyncTime
    }}>
      {children}
    </TooltipContext.Provider>
  );
}

export function useTooltipSettings() {
  return useContext(TooltipContext);
}

export default function Tooltip({ content, lastUpdated, children }) {
  const [visible, setVisible] = useState(false);
  const { tooltipsEnabled, lastSyncTime } = useTooltipSettings();
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!tooltipsEnabled) {
      setVisible(false);
    }
  }, [tooltipsEnabled]);

  const handleMouseEnter = () => {
    if (!tooltipsEnabled) return;
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.top + window.scrollY,
        left: rect.left + rect.width / 2 + window.scrollX,
      });
    }
    setVisible(true);
  };

  const handleMouseLeave = () => {
    setVisible(false);
  };

  // Adjust left dynamically to prevent clipping on the viewport edges
  let leftPos = coords.left;
  const halfWidth = 130;
  if (leftPos - halfWidth < 10) {
    leftPos = halfWidth + 10;
  }
  if (leftPos + halfWidth > window.innerWidth - 10) {
    leftPos = window.innerWidth - halfWidth - 10;
  }

  const isRealTime = content.api && (
    content.api.toLowerCase().includes('websocket') || 
    content.api.toLowerCase().includes('realtime') || 
    content.api.toLowerCase().includes('real-time')
  );
  const displayTime = lastUpdated || (isRealTime ? 'Thời gian thực' : lastSyncTime);

  return (
    <div 
      className="tooltip-wrapper"
      ref={triggerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{ position: 'relative', display: 'inline-block' }}
    >
      {children}
      {visible && content && createPortal(
        <div className="tooltip-box font-mono" style={{
          position: 'absolute',
          top: `${coords.top}px`,
          left: `${leftPos}px`,
          transform: 'translateX(-50%) translateY(-100%) translateY(-8px)',
          zIndex: 9999,
          width: '260px',
          padding: '10px',
          background: 'var(--bg-tooltip)',
          border: '1px solid var(--border-tooltip)',
          borderRadius: '6px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
          color: 'var(--text-tooltip-body)',
          fontSize: '0.6rem',
          lineHeight: '1.4',
          pointerEvents: 'none'
        }}>
          {content.api && (
            <div style={{ borderBottom: '1px solid var(--border-panel)', paddingBottom: '4px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', gap: '4px' }}>
              <span style={{ color: 'var(--text-tooltip-title)' }}>API Source:</span>
              <span className="text-emerald" style={{ fontWeight: 700 }}>{content.api}</span>
            </div>
          )}
          {content.formula && (
            <div style={{ marginBottom: '6px', background: 'rgba(0,0,0,0.1)', padding: '4px', borderRadius: '3px' }}>
              <span style={{ color: 'var(--text-tooltip-title)', display: 'block', fontSize: '0.52rem', fontWeight: 'bold' }}>CÔNG THỨC:</span>
              <code style={{ fontSize: '0.55rem', wordBreak: 'break-all' }}>{content.formula}</code>
            </div>
          )}
          <p style={{ margin: 0 }}>{content.def}</p>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px', marginBottom: '2px' }}>
            {isRealTime && (
              <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '3px 6px', borderRadius: '4px', fontSize: '0.55rem', display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                🟢 Liên tục
              </span>
            )}
            {content.sessionOnly && (
              <span style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', padding: '3px 6px', borderRadius: '4px', fontSize: '0.55rem', display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                ⏳ Tính từ lúc tải trang
              </span>
            )}
            {!isRealTime && (
              <span style={{ background: 'rgba(148, 163, 184, 0.15)', color: 'var(--text-slate-400)', padding: '3px 6px', borderRadius: '4px', fontSize: '0.55rem', display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(148, 163, 184, 0.3)' }}>
                🔄 Cập nhật định kỳ
              </span>
            )}
          </div>
          {displayTime && (
            <div style={{ borderTop: '1px solid var(--border-panel)', paddingTop: '6px', marginTop: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-tooltip-title)' }}>Cập nhật:</span>
              <span className="text-emerald" style={{ fontWeight: 700 }}>{displayTime}</span>
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}

export function InfoTip({ metricKey, label = 'Giải thích chỉ số' }) {
  const content = METRIC_METADATA[metricKey];
  if (!content) return null;
  return (
    <Tooltip content={content}>
      <button type="button" className="metric-info-tip" aria-label={label}>?</button>
    </Tooltip>
  );
}
