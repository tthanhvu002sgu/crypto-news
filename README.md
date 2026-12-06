# Crypto News & HFT Dashboard

**Stablecoin Supply Delta** là module riêng trên Overview. Thẻ dùng cung lưu hành stablecoin neo USD của DefiLlama theo mệnh giá 1 USD. So sánh ngày UTC đã đóng mới nhất với đúng mốc 30 và 90 ngày trước. Nếu thiếu mốc gốc, khung tương ứng hiển thị thiếu dữ liệu.

| Module | Vị trí và nguồn |
| --- | --- |
| ADL Stress Radar | **Overview**. Basis giá perp so với chỉ số ≤ −0,25% và OI BTC 24h giảm ≥ 5% trên cùng sàn Binance hoặc Bybit. Cờ là tín hiệu gián tiếp từ dữ liệu công khai. |
| BTC Open Interest Baseline 90D | **Overview**. Phân vị và drawdown theo cùng nhóm sàn trên ít nhất 81 ngày UTC. Bybit là nguồn công khai, OKX bổ sung khi có proxy. Một sàn được gắn nhãn độ phủ một sàn. |
| DAT mNAV Reflexivity | **Overview**. CoinGecko cung cấp mNAV, tổng giá trị kho crypto và BTC/ETH trên mỗi cổ phiếu của MSTR/BMNR. Khi lỗi tải, dữ liệu lưu tạm được gắn nhãn trong tối đa 45 phút kể từ lúc lấy. |
| VPIN · Order Flow Toxicity | **Order Flow**. Trung bình độ lệch mua/bán tuyệt đối của 50 bucket liên tiếp, mỗi bucket 5 BTC. Dùng phía taker từ luồng Binance BTCUSDT perpetual và khởi động lại mẫu khi đứt chuỗi. |
| Altcoin Supply Overhang | **Altcoin Scanner**. Float % và FDV/MC hiện tại từ CoinGecko cho danh sách tài sản của snapshot. Có bộ lọc mã và cảnh báo Float ≤ 30% hoặc FDV/MC ≥ 3×. |

## 1. Tổng quan các tính năng (Features Overview)
Dự án là một Dashboard tổng hợp dữ liệu On-chain, Phân tích kỹ thuật (Technical Analysis), Phân tích vĩ mô (Macroeconomics) và Phân tích dòng tiền tần suất cao (High-Frequency Trading - HFT) cho thị trường Crypto (chủ yếu là BTC, ETH, SOL).

**Các tính năng cốt lõi:**
- **Kiến Trúc Điều Hướng 5 Phân Hệ Chiến Lược (5 Strategic Workspaces):** Tái cấu trúc toàn bộ ứng dụng từ 7 tab phân mảnh thành 5 không gian làm việc theo luồng tác vụ giao dịch (Task-Centric Flow), bảo tồn 100% keep-alive không re-mount và tương thích ngược URL hash/localStorage:
  1. `OVERVIEW`: Trung tâm vĩ mô, chu kỳ, xu hướng chủ đạo & cấu trúc Options (Market Bias Engine, Macro Pulse, Lịch kinh tế 7 ngày, Thác thanh khoản 4 Tiers, Options Regime Deribit GEX & Max Pain, Dòng vốn ETF TradFi, Vị thế CME COT và Macro Valuator).
  2. `ORDER FLOW`: Bàn làm việc vi cấu trúc phái sinh thời gian thực (Capital Flow In/Out 24H, CVD Benchmark đa khung `1H/24H/7D/30D`, biểu đồ Long/Short Ratio 24H & Open Interest 24H đối chiếu trực tiếp, Move Tracker v2, Depth Orderbook OBI, Liquidity Walls và Whale Trades).
  3. `ALTCOIN SCANNER`: Hệ thống xếp hạng 50 Altcoin thanh khoản hàng đầu theo 4 Trụ cột định lượng (Relative Strength 40%, Dòng tiền & Phái sinh 25%, Cơ bản theo Sector 25%, Thanh khoản 10%), tracking đa khung thời gian (24H / 7D / 30D), snapshot daily lưu trữ JSON tự động qua GitHub Actions, loại bỏ hoàn toàn trade setup / LONG-SHORT / Entry-Stop-Target.
  4. `AI DECISION LAB`: Phản biện chiến lược điều hành (AI Report 3 personas, Evidence Summary Charts, Trade Plan Auditor).
  5. `SYSTEM & DOCS`: Trung tâm vận hành & cẩm nang (Thuật ngữ chuyên sâu, Nhật ký kết nối Crawler, Cài đặt API Keys, Google Sheets Webhook Sync).
- **Lịch Kinh Tế Vĩ Mô 7 Ngày (7-Day Economic Calendar):** Hiển thị lịch sự kiện vĩ mô toàn cầu (CPI, FOMC, NFP, GDP, PMI...) dưới dạng bento grid 7 ô vuông tương ứng 7 ngày trong tuần (cố định 1 hàng trên PC, cuộn ngang trên Mobile). Tích hợp Modal phân tích chuyên sâu **tác động của từng sự kiện đến thanh khoản Bitcoin & Crypto** với dữ liệu thời gian thực và curated fallback.
- **Market Bias Engine (Công Thức Bias Total & 3-Layer Regime):** Định lượng chỉ số xu hướng BTC tổng hợp từ 4 trụ cột (-100 đến +100): *Dòng tiền Định chế (40%)*, *On-Chain Fundamentals & Network (25%)*, *Vĩ mô & Thanh khoản Toàn cầu (20%)*, *Vi cấu trúc & BTC Trend Regime (15%)*. Spot/Futures CVD trong pillar vi cấu trúc sử dụng nguồn chuẩn **Binance Benchmark Proxy** có sổ cái bất biến từ 2020. Giao diện ưu tiên score và trạng thái hiện tại, kèm sparkline tối đa 30 snapshot realtime cùng delta để cung cấp ngữ cảnh hướng biến động mà không lấn át chỉ số chính.
- **Thác Thanh Khoản Vĩ Mô (Cascade Flow — 4 Tiers):** Sơ đồ lưu chuyển dòng tiền từ Thượng nguồn Fed/Net Liquidity/M2 → Van USD & Lãi suất thực → Kênh Hấp thụ Chứng khoán/Credit → Bể chứa Crypto & Altcoins. Được tích hợp trực tiếp vào phân hệ `OVERVIEW & REGIME` (loại bỏ nhãn cũ `[BƯỚC 3]`).
- **MOVE TRACKER Research v2:** Phát hiện nhịp biến động BTCUSDT realtime bằng champion ATR/Fixed USD, trong đó ATR(14) lấy từ **Binance Futures 5m đã đóng**. Mỗi event tách riêng snapshot tại trigger, snapshot cuối move và outcome `+15s/+30s/+60s/+5m/+15m`; shadow layer đo participation percentile và xác nhận executed flow Spot/Futures nhưng chưa lọc alert. Event được lưu IndexedDB 90 ngày, có thống kê theo detection horizon `15/30/60/120s`, context `5m/15m/1h`, và export CSV/JSON.
- **Thống kê ETF & Cấu trúc dòng tiền:** Biểu đồ dòng tiền (Inflow/Outflow) của các quỹ ETF Bitcoin, Ethereum, Solana và đối chiếu vị thế CME Futures COT.
- **Options Regime & Gamma Exposure (BTC Deribit):** Module phân tích vi cấu trúc cản tự nhiên phái sinh từ thị trường Bitcoin Options: Call Wall (kháng cự cứng), Put Wall (hỗ trợ cứng), Max Pain Strike (lực hút đáo hạn thứ Sáu 08:00 UTC), GEX Flip Level (ranh giới đảo chiều biến động) và Gamma Regime (+GEX hãm đà vs -GEX gia tốc squeeze). Trực quan hóa Strike Bar Profile đối xứng với bộ lọc kỳ hạn DTE (All, ≤ 7D, ≤ 30D), cache WARM 15 phút từ Deribit Public API.
- **HFT Radar (Phân tích dòng tiền Phái sinh & Vi cấu trúc):**
  - **Leverage Stress & Deleveraging Radar (Overview và Order Flow):** Tổng hợp OI một phía của BTC perpetual từ Binance, Bybit, OKX, Bitget và Hyperliquid bằng API công khai. Hiển thị OI theo BTC và USD ước tính, phân vị và mức giảm so với đỉnh OI 30D theo BTC, funding quy về 8 giờ có trọng số OI và OI/spot volume 24h trên các sàn có đủ hai vế. Nhãn `CALM / HEATED / CASCADE RISK` phụ thuộc độ phủ dữ liệu và các ngưỡng giám sát chưa được backtest.
  - **Độ phủ OI 30D:** Radar chọn nhóm lớn nhất có ít nhất 27 ngày OI chung. Hyperliquid đóng góp vào ảnh chụp hiện tại. Lịch sử OKX đi qua proxy của Vercel/Vite do API thiếu CORS, còn GitHub Pages dùng các nguồn lịch sử Binance, Bybit và Bitget. Radar kiểm tra timestamp của OI và giá quy đổi trong 5 phút, funding và spot trong 10 phút. Phần nguồn ghi riêng giờ nhận khi API thiếu timestamp quan sát.
  - **Market Fragility:** So OI với giá trị bid và ask trong dải ±2% quanh giá giữa của từng sàn. Chỉ cộng sổ lệnh phủ đủ hai biên và OI cùng sàn. Radar hiển thị `DỄ VỠ`, `ĐANG CASCADE` hoặc `ĐÃ GIẢM ĐÒN BẨY` theo các ngưỡng mô tả trong giao diện. Cascade và giảm đòn bẩy dùng ba khung 15 phút đã đóng với ΔOI theo BTC và thanh lý USD trên ít nhất hai hợp đồng BTC perpetual USDT khớp sàn. Dữ liệu thanh lý cần API key Coinalyze và proxy hiện có trên Vite/Vercel. Thiếu khung hoặc nguồn sẽ hiện trạng thái thiếu dữ liệu.
  - **ΔOI 15 phút độc lập:** Radar hiển thị thay đổi OI theo BTC từ API công khai ngay cả khi Coinalyze chưa sẵn sàng. Khi có dữ liệu thanh lý đủ, ΔOI hiển thị theo cùng nhóm sàn dùng để xác nhận pha.
- **Crypto Carry & Basis Unwind:** Trong thẻ CME COT, so basis quy năm của hợp đồng Deribit BTC/USD có ngày đáo hạn gần 90 ngày với lợi suất Treasury Mỹ 3 tháng (FRED DGS3MO). Ngưỡng theo dõi `BASIS UNWIND RISK` là carry spread ≤ +1 điểm phần trăm trước phí. Δ short gộp của CME Leveraged Funds và ETF ròng 5 phiên cung cấp ngữ cảnh. Vite và Vercel dùng chung endpoint `/api/treasury-3m` để lấy lợi suất FRED. GitHub Pages vẫn hiển thị basis Deribit khi có giá hợp lệ.
  - **Capital Flow In / Out (24H):** Module đầu tiên của tab ORDER FLOW phân rã trạng thái vốn phái sinh bằng Price + Futures CVD + ΔOI + Funding + Basis, đồng thời bổ sung đối chiếu độc lập **Spot CVD & Spot Alignment** (Confluence / Divergence). Engine tách `IN / OUT / ROTATION / NEUTRAL / UNKNOWN`, directional bias và mechanism (new position, short covering, long exit, absorption), đối chiếu dòng tiền Spot mà không gộp chung vào hợp đồng phái sinh, abstain khi thiếu dữ liệu lõi và không diễn giải Funding/Basis như dòng vốn trực tiếp.
  - **CVD & Order Flow (Binance Benchmark):** Giữ CVD đa khung (`1H`, `24H`, `7D`, `30D`) với UTC Anchor cố định (`2020-01-01`) và immutable daily snapshot ledger, loại bỏ hoàn toàn hiện tượng trôi dạt baseline. Flow Pressure Cards và Market Flow Verdict lấy hướng mua/bán từ Delta/Volume toàn khung, kèm strength đối xứng, z-score độc lập và momentum theo phía mua/bán; thiếu dữ liệu thì chưa kết luận đồng thuận. Tích hợp Volume Ratio và Estimated Volume-by-Price Footprint $100 gap. Helper Futures Positioning (Price–CVD–OI–Funding) chưa tích hợp vào thẻ CVD.
  - **Lịch sử phái sinh Binance:** Cặp biểu đồ L/S và OI trong Order Flow có bộ chọn `24H / 7D / 30D` với cùng mốc kết thúc. L/S hiển thị tỷ lệ toàn bộ tài khoản và tỷ lệ quy mô vị thế Top Trader. Khung 24H và 7D lấy mẫu theo giờ, khung 30D lấy mẫu theo ngày UTC. Khi làm mới lỗi, biểu đồ đánh dấu chuỗi lưu tạm và chỉ giữ các điểm còn trong khung, tối đa 15 phút, 45 phút hoặc 3 giờ kể từ lần tải thành công tương ứng.
  - **Live Whale Trades:** Phát hiện các lệnh Market lớn (trên $100k) theo thời gian thực.
  - **Advanced Price Action:** Biểu đồ TradingView linh hoạt đa khung thời gian (`1m` -> `4h`) tích hợp Volume Profile (POC, VAH, VAL), Limit Walls (Tường thanh khoản), Liquidity Zones (Vùng thanh lý đòn bẩy) và **Anomaly Volume Bubbles** (Đánh dấu khối lượng đột biến bằng Robust Z-Score & Taker Delta). Tường Mua (Limit Buy) bắt buộc nằm dưới giá hiện tại, Tường Bán (Limit Sell) bắt buộc nằm trên giá hiện tại.
  - **Order Book Imbalance (OBI):** Quét độ sâu sổ lệnh (Depth) từ nhiều sàn (Binance, Bybit, OKX, Bitget) để phân tích chênh lệch áp lực Mua/Bán (Bid/Ask Limit Walls).
- **AI Market Decision Lab:** Tích hợp Gemini để kiểm định giả thuyết vĩ mô/on-chain/flow/phái sinh/HFT, phân biệt quan sát với suy luận, phản biện narrative, chấm chất lượng bằng chứng và tạo playbook quyết định có trigger/invalidation. Hỗ trợ **Tiếng Việt / English** và 3 chế độ: Investment Committee / Skeptical Execution Desk / Socratic Market Mentor.
- **BTC Production Cost (range):** Ước tính chi phí khai thác 1 BTC mới dưới dạng **khoảng low → high** quanh baseline energy model (26 J/TH @ $0.05 + 10% opex), biên sai số **−5% / +10%**.
- **Scanner v9 — Xếp Hạng Altcoin & Tracking Đa Khung Thời Gian (24H / 7D / 30D):** Thay thế toàn diện mô hình Scanner v8 (dò setup giao dịch) bằng bộ lọc xếp hạng tài sản từ mạnh đến yếu (thang điểm 0–100) trên vũ trụ 50 altcoin Binance Spot có khối lượng 30 ngày lớn nhất. Kết hợp 4 trụ cột khách quan: (1) **Relative Strength (40%)** đo sức mạnh tương đối percentiles so với BTC và ETH từ tỷ giá chéo tổng hợp; (2) **Dòng tiền & Phái sinh (25%)** phân rã 70% Spot CVD percentile + 30% điểm xác nhận phái sinh (Spot CVD > 0, Futures CVD > 0, Price & Base OI mở rộng, funding rate trung bình ngày $|\text{funding}| \le 0.03\%$); (3) **Cơ bản theo Sector (25%)** gồm 60% tăng trưởng chỉ số định lượng sector (áp dụng điều kiện $\ge 5$ peer sample) + 40% rubric định tính có bằng chứng (Sản phẩm 50% + Giá trị Token 50%, hết hạn 90 ngày, chống look-ahead); (4) **Thanh khoản (10%)** gồm 50% volume percentile + 50% độ ổn định khối lượng (nghịch đảo hệ số biến thiên 30d CV). Hệ thống tự động snapshot hằng ngày lúc 08:15 VN (01:15 UTC) phân tích nến đóng 00:00 UTC, lưu trữ JSON trên nhánh `codex/scanner-data`, bảo toàn metric thô khi thiếu pillar (`totalScore = null`, `rank = null` mà không tái phân bổ trọng số ảo), giao diện Minimalist-UI tích hợp dải chỉ số tổng quan, bảng so sánh 3 khung thời gian, drawer phân rã 4 trụ cột và bộ kiểm chứng rubric.
- **Google Sheets Auto-Sync 3 Phiên (Á - Âu - Mỹ) & AI Prompt Staging:** Tự động tổng hợp và đồng bộ toàn bộ snapshot thị trường (Market Bias, On-Chain, Phái sinh, ETF, Macro Calendar, và Markdown Summary) lên file Google Sheets công khai thông qua Google Apps Script Webhook. Hoạt động tự động 24/7 theo 3 phiên giao dịch chính bằng GitHub Actions (08:00 Á, 14:00 Âu, 20:00 Mỹ) và hỗ trợ nút kích hoạt trực tiếp từ Settings Modal và tab System & Docs.

## 2. Kiến trúc hệ thống (System Architecture)
- **Frontend Framework:** React.js (Vite).
- **Thiết kế UI/UX System:** **Minimalist-UI Protocol** (Editorial typography, High-contrast monospace, Bento Grid 1px borders, zero emojis, adaptive Light/Dark Theme).
- **Biểu đồ (Charting):** `lightweight-charts` (nến / profile / wall primitive / volume bubble primitive), `chart.js` & `react-chartjs-2` (ETF, CVD, macro, spectrum meter).
- **Quản lý trạng thái:** React Hooks + Context (`ModuleVisibilityContext`, tooltip settings).
- **Nguồn dữ liệu:**
  - **REST API:** Binance, FairEconomy/ForexFactory (weekly calendar), CoinGecko, FRED, CoinMetrics, ETF/COT scrapers, news RSS, Yahoo/FRED equities.
  - **WebSocket:** Binance multi-ticker + `markPrice` (Funding, Mark, Index, Basis) + Binance Spot/USD-M aggTrades cho CVD & Volume realtime.
- **Đồng bộ REST theo tầng (tiered sync):**
  - **HOT** mỗi 5 phút — Binance REST (ticker/klines/L-S/funding/OI), TTL cache 2–5 phút.
  - **WARM** mỗi 15 phút — global mcap, stablecoin, news, equities/yields, CVD 24h/7d, Economic Calendar.
  - **COLD** mỗi 60 phút — FRED macro, on-chain, ETF, COT, Fear&Greed, CVD 30d, daily klines (TTL 2–12h).
  - Nút **SYNC NGAY** / auto 08:00 = full force (bỏ qua cache).
- **Tự động hóa đồng bộ Google Sheets 3 Phiên:**
  - **GitHub Actions Worker:** Cron 3 phiên Á (01:00 UTC = 08:00 VN), Âu (07:00 UTC = 14:00 VN), Mỹ (13:00 UTC = 20:00 VN) chạy ngầm serverless hoàn toàn độc lập với web hosting (Vercel).
  - **Google Apps Script Webhook:** Nhận payload JSON và ghi đè tự động 5 Tab: `OVERVIEW_BIAS`, `DERIVATIVES_FLOW`, `ETF_ONCHAIN`, `MACRO_CALENDAR`, `AI_PROMPT_SUMMARY`.
  - **Client-side Web Sync:** Cho phép gửi trực tiếp từ browser mà không lo lỗi CORS.
- **Lưu trữ cục bộ & Persistence Multi-layer:**
  - **0ms Synchronous Hydration:** `localStorage` giữ settings và preview MOVE TRACKER gần nhất (`hft_move_preview_v2`) cùng theme/module visibility.
  - **Scanner v9 Snapshot Engine & Branch Persistence (`codex/scanner-data`):** Sổ cái snapshot hằng ngày được tạo tự động qua GitHub Actions cron lúc 01:15 UTC (08:15 VN) hoặc CLI script, lưu trữ manifest `manifest.json` và file snapshot `YYYY-MM-DD.json` trên nhánh `codex/scanner-data`. Client tải snapshot bất biến kèm fallback local, kiểm tra trạng thái cảnh báo Stale (>36h) và tự động tính toán tracking deltas (thay đổi thứ hạng, điểm số, volume) đối chiếu với snapshot trước đó.
  - **Immutable Daily CVD Snapshot Ledger (`hft_cvd_daily_snapshots_v1`):** Lưu trữ sổ cái snapshot ngày đóng UTC bất biến của Spot và Futures từ mốc neo cố định `CVD_ANCHOR_UTC = '2020-01-01T00:00:00.000Z'`. Đảm bảo nến đang chạy được đánh dấu `isClosed: false` và chỉ khóa vào sổ cái một lần duy nhất khi kết thúc ngày UTC, loại bỏ hoàn toàn hiện tượng look-ahead và trôi dạt baseline.
  - **Versioned CVD Series Cache (`hft_cvd_series_*_v4`):** Cache đa khung thời gian 24h/7d/30d với Data Contract 3 lớp: `cumulativeFromAnchor` cho lưu trữ/audit bất biến, `cumulativeWithinWindow` cho biểu đồ rebase theo khung, và `windowNetDelta` cho Hero/các bộ tính toán chỉ báo/xuất dữ liệu.
  - **IndexedDB Research Storage:**
    - `MoveTrackerResearch` (store `events`): lưu event schema v2 trong 90 ngày; migration từ `hft_move_history_v1` và legacy `CryptoSignalLog`.
    - `CryptoScannerResearch` (store `scanner_events`): giữ snapshot READY, các trường latest và cờ `isInvalidated` riêng biệt; khôi phục khóa vô hiệu từ cờ hoặc trạng thái legacy. Lưu các setup có formedAt ngoài Top 5; cập nhật outcome bằng transaction riêng sau khi đọc lại bản ghi mới nhất. Outcome dùng nến cùng thị trường, từ cặp confirmationPrice/confirmedAt khi có đủ dữ liệu, nếu thiếu giá xác nhận dùng giá ban đầu/mốc phát hiện được cố định. Kết quả theo mốc xác nhận lịch sử không đại diện cho giao dịch thực thi lúc scanner phát hiện muộn.

## 3. Các thành phần chính (Components)
### Giao diện / Bố cục (UI/Layout)
- `App.jsx`: Component gốc quản lý Routing 5 tabs chiến lược (`overview`, `orderflow`, `scanner`, `ailab`, `system`), WebSocket manager, tính toán Market Bias, modal cài đặt API/Webhook và quản lý ẩn/hiện module.
- `DashboardTab.jsx`: Phân hệ `OVERVIEW & REGIME` được cấu trúc thành 3 khối nghiệp vụ rõ ràng:
  - *Khối 01: Vĩ mô & Thác Thanh Khoản:* Market Bias Engine, Macro Pulse cards, Lịch kinh tế 7 ngày, và Thác thanh khoản 4 Tiers (`CascadeTab`).
  - *Khối 02: Tổ Chức TradFi & Định Giá Chu Kỳ:* US Spot Bitcoin ETFs (Holdings & Net Flows), CME Futures COT và Macro Valuator PnL Matrix.
  - *Khối 03: Tin Tức & Dự Báo Phi Tập Trung:* News Feed slider và Polymarket Whale Tracker.
- `SignalScoreboardPanel.jsx`: Component thống kê tự động Hit-rate, Median Forward Return, IQR (P25–P75), Profit Factor cho 4 nhóm tín hiệu (Capital Flow, Bias Regime, Scanner Rank, Move Tracker) không look-ahead bias theo kỳ hạn (+1D, +3D, +7D) dựa trên cơ chế Hybrid walk-forward + live snapshots.
- `BiasComparisonChart.jsx`: Biểu đồ đối chiếu song song Market Bias Score vs BTC Price (7D/30D/Realtime), tích hợp Return Bars (+1D/+3D/+7D) và chế độ phân phối Forward Return theo 5 Bucket Bias chuẩn (-100..-30 Strong Bear, -30..-10 Bear, -10..+10 Neutral, +10..+30 Bull, +30..+100 Strong Bull).
- `EconomicCalendarPanel.jsx`: Component Lịch kinh tế 7 ngày trong tuần với 7 ô bento card (nằm trên 1 hàng PC, scroll ngang Mobile), Modal phân tích tác động Crypto và bộ lọc Nhanh (ALL / HIGH / USD / CRYPTO).
- `MarketBiasCard.jsx`: Component định lượng xu hướng BTC theo mô hình score-first, có sparkline tối đa 30 snapshot realtime chống look-ahead, thanh Gauge Spectrum, 4 bento card trụ cột, thanh tóm tắt 3 tầng Regime và drawer bẻ nhỏ 14+ tín hiệu định lượng.
- `HftRadarTab.jsx`: Phân hệ `ORDER FLOW` đóng vai trò bàn làm việc vi cấu trúc phái sinh realtime toàn diện:
  - `CapitalFlowPanel` ở vị trí số 1 (phân rã trạng thái vốn 24H và đối chiếu Spot Alignment).
  - `MoveTrackerPanel` (nghiên cứu biến động giá realtime và shadow flow).
  - `CVDPanel` (Binance benchmark CVD đa khung `1H/24H/7D/30D`, Normalized Flow Pressure Cards, Volume Ratio, dual Y-axis). BUY/SELL và verdict theo `windowNetDelta / totalVolume` của khung đã chọn, trung tính khi trị tuyệt đối nhỏ hơn 0.35%; z-score chỉ đo độ lệch bucket cuối so với baseline. Strength 0–100 đo cường độ cho cả hai phía; momentum tăng/giảm theo phía đang chiếm ưu thế. Thiếu dữ liệu một thị trường thì không kết luận đồng thuận hoặc hiển thị confidence/tỷ lệ volume giả.
  - **Biểu đồ Phái sinh Intraday:** Long/Short Ratio 24H & Open Interest 24H được tích hợp ngay dưới CVD giúp đối chiếu tức thời nhịp hút/xả volume và vị thế hợp đồng.
  - Khối thanh khoản & lệnh: `WhaleTradesPanel`, `AdvancedChart` (POC, walls, liquidity zones), `TargetLiquidityPanel`, `OrderBookPanel` (OBI đa sàn).
- `SystemDocsTab.jsx`: Phân hệ `SYSTEM & DOCS` hợp nhất trung tâm tri thức và vận hành hệ thống với sub-navigation 3 tab con:
  - *Cẩm Nang Thuật Ngữ:* Tra cứu thuật ngữ vĩ mô, phái sinh, on-chain từ `GlossaryTab`.
  - *Crawler Activity Log:* Theo dõi console logs kết nối API và WebSocket từ `TerminalTab`.
  - *Cài Đặt & Đồng Bộ:* Quản lý cấu hình API keys, Google Sheets Webhook kèm nút "XUẤT GOOGLE SHEETS NGAY", khôi phục thứ tự tab và bỏ ẩn module.
- `CascadeTab.jsx`: Sơ đồ Thác Thanh Khoản 4 Tiers (Fed/M2 → USD/VIX → Equity/Credit → Crypto), nhãn sạch không còn tiền tố `[BƯỚC 3]`, tích hợp trong tab Overview.
- `ScannerTab.jsx`: Giao diện phân hệ Altcoin Scanner v9 Minimalist-UI: thanh điều khiển chọn ngày snapshot, chuyển đổi khung thời gian (24H / 7D / 30D), nút xuất dữ liệu CSV / JSON đầy đủ metadata, banner cảnh báo dữ liệu cũ (>36h), dải thẻ thống kê tổng quan (Top RS, Top Flow, Tỷ lệ tài sản đầy đủ dữ liệu, Đồng thuận Dòng tiền), thanh công cụ lọc Sector và Trạng thái dữ liệu, bảng xếp hạng chính có khả năng sắp xếp đa cột (Total Score, RS, Flow, Sector, Liquidity, 30d Quote Vol, Delta Rank/Score), drawer phân rã chi tiết 4 trụ cột và rubric evidence inspector.
- `ModuleMenu.jsx`: Menu điều khiển bật/tắt (ẩn/hiện) các thẻ chức năng (widgets).

### Dịch vụ / Utils (Services & Helpers)
- `src/utils/navigation.js` — Quản lý routing và migration điều hướng: định nghĩa 5 target workspace IDs (`overview`, `orderflow`, `scanner`, `ailab`, `system`), URL hash redirect mapping (`#dashboard` → `#overview`, `#hft` → `#orderflow`, `#cascade` → `#overview`, `#summary` → `#ailab`, `#glossary`/`#terminal` → `#system`), hàm `normalizeTabId` và `migrateSavedTabOrder` bảo đảm backward compatibility cho `localStorage`.
- `src/config/modulesConfig.js` — Định nghĩa cấu hình 21+ modules theo 5 phân nhóm mới (`Overview & Regime`, `Order Flow`, `AI Decision Lab`, `System & Docs`, `Sidebar`), phục vụ cho cả Node ESM test runner và React Vite runtime.
- `src/services/scannerConfig.js` — Cấu hình phiên bản `v9.0.0`, mô hình `v1.0.0`, định nghĩa 4 trụ cột và trọng số (RS 40%, Flow 25%, Sector 25%, Liquidity 10%), danh mục phân loại sector, ngưỡng thanh khoản và nhãn dòng tiền.
- `src/services/scannerCalculations.js` — Động cơ tính toán toán học & thống kê thuần túy: Relative Strength vs BTC/ETH qua synthetic cross rates, Spot CVD & Flow Pressure, Delta OI base/USD, funding average & sum, phân loại dòng tiền (`SPOT_SUPPORTED`, `SHORT_COVERING`, `DERIVATIVES_DOMINATED`, `MIXED_OR_INSUFFICIENT`), midrank percentiles xử lý ties bất biến, điểm xác nhận phái sinh 4 điều kiện, quant sector percentiles với quy tắc tối thiểu 5 peers, tính toán tổng hợp 4 trụ cột an toàn không look-ahead, thống kê summary stats và delta tracking.
- `src/services/scannerDataEngine.js` — Động cơ thu thập và tạo snapshot: tải universe top 50 volume Binance Spot, song song klines 30 ngày, klines phái sinh, open interest và funding rate, đóng gói dữ liệu nến đóng 00:00 UTC thành schema snapshot v9.
- `src/services/scannerClient.js` & `src/services/coinScanner.js` — Client service nạp manifest, tải snapshot hằng ngày, cache cục bộ, tính toán tracking delta và xuất báo cáo CSV/JSON.
- `src/services/assetRegistry.js`, `src/services/rubricRegistry.js`, `src/services/curatedFundamentalsService.js`, `src/services/defiLlamaAdapter.js` — Quản lý metadata tài sản, rubric định tính, và chỉ số cơ bản theo sector. Adapter chỉ dùng lịch sử phí khi cả kỳ hiện tại và kỳ trước có đủ từng ngày; service chỉ nhận dữ liệu công bố không muộn hơn mốc snapshot.
- `src/services/cvdService.js` — Động cơ CVD trung tâm quản lý mốc neo cố định UTC Anchor (2020-01-01), sổ cái snapshot ngày đóng bất biến (`hft_cvd_daily_snapshots_v1`), cơ chế tự động backfill từ Binance, và Data Contract 3 lớp (`cumulativeFromAnchor`, `cumulativeWithinWindow`, `windowNetDelta`).
- `src/services/cvdService.test.js` — Bộ 15 unit test tự động kiểm chứng tính bất biến của timestamp, tính độc lập Spot/Futures, an toàn rollover nửa đêm UTC, miễn nhiễm quy mô cho Bias Engine và đối chiếu đồng nhất Google Sheets.
- `src/services/orderFlowMetrics.js` — Chuẩn hóa Delta/Volume; phân loại BUY/SELL từ áp lực ròng toàn khung; tính z-score riêng, strength đối xứng, momentum theo phía và Spot–Futures verdict. Confidence là score heuristic `clamp(45 + strengthSpot/2 + strengthFutures/2, 45, 92)` (phía trung tính đóng góp 0), không phải xác suất dự báo giá; thiếu volume trả confidence `null`. Helper Futures positioning từ Price–CVD–OI–Funding có unit test nhưng chưa được gọi trong CVDPanel.
- `src/services/orderFlowMetrics.test.js` — 12 tests cho normalized flow, ca hồi quy hai CVD âm/z-score dương, các bucket count đa khung, ngưỡng trung tính, thiếu dữ liệu, momentum hai phía, đủ 9 tổ hợp verdict và trạng thái vị thế Futures.
- `src/components/CapitalFlowPanel.jsx` — Module DATA 24H hiển thị flow direction, directional bias, mechanism, đối chiếu Spot Alignment, metrics 7 cột (Price, Futures CVD, Spot CVD, OI, Funding, Basis, Crowding), data quality và crowding context.
- `src/services/capitalFlowEngine.js` — Pure decision engine phân loại derivatives exposure `IN/OUT/ROTATION/NEUTRAL/UNKNOWN` từ Price, normalized Futures CVD và ΔOI; đánh giá đối chiếu `SPOT_CONFLUENCE / SPOT_DIVERGENCE` từ Spot CVD; Funding/Basis chỉ bổ sung crowding context.
- `src/services/capitalFlowEngine.test.js` — 12 regression tests cho bốn ma trận flow lõi, absorption, spot confluence/divergence, missing-data abstention và crowding context.
- `scripts/syncGoogleSheet.mjs` — Script Node.js độc lập cào dữ liệu từ Binance, DefiLlama, Alternative.me, FairEconomy, tính Bias trực tiếp bằng `biasEngine.js` và gửi webhook.
- `google-apps-script/Code.gs` — Mã nguồn Google Apps Script nhận POST webhook, xóa cũ và ghi đè bảng dữ liệu formatted lên Google Sheet.
- `src/services/googleSheetSync.js` — Client service format payload và gọi webhook trực tiếp từ Web UI.
- `src/services/biasEngine.js` — Tính toán điểm xu hướng BTC (-100 đến +100) theo 4 pillars với Spot & Futures CVD từ Binance Benchmark Proxy trong 3-layer regime.
- `src/services/biasEngine.test.js` — Bộ unit test tự động cho toàn bộ logic định lượng, parsing VIX an toàn, MVRV deduplication và trend calculation.
- `src/services/biasHistoryService.js` & `biasHistoryService.test.js` — Cung cấp chuỗi đối chiếu song song Market Bias Score vs BTC Price, phát hiện phân kỳ Pearson r & Extrema, phân loại 5 Bucket Bias chuẩn và thống kê phân phối Forward Return (+1D, +3D, +7D) no-look-ahead.
- `src/services/signalScoreboardService.js` & `signalScoreboardService.test.js` — Động cơ tự động backtest định lượng và kiểm chứng "Edge" cho 4 phân hệ (Capital Flow, Bias Regime, Scanner Rank, Move Tracker), tính toán Hit-Rate, Median Forward Return, IQR, Win/Loss Ratio và Profit Factor theo cơ chế Hybrid walk-forward + live provenance.
- `.github/workflows/sync-sheets.yml` — Workflow GitHub Actions chạy định kỳ 3 phiên theo cron.
- `services/moveTracker.js` — Điều phối champion detector, shadow flow research, trigger/end/outcome lifecycle và context OI/Funding/OBI.
- `services/moveTrackerCore.js` — Các phép tính thuần cho detection windows, participation percentile, flow labels, MFE/MAE, recovery và thống kê timeframe.
- `services/moveEventStore.js` — IndexedDB 90 ngày, migration legacy, query/filter, thống kê và export CSV/JSON cho MOVE TRACKER.
- `services/economicCalendarService.js` — Fetch lịch kinh tế tuần từ FairEconomy JSON, phân tích tác động Crypto và fallback curated schedule.
- `services/api.js` — REST multi-source (Binance, DefiLlama, FRED, ETF, COT, …) hỗ trợ SSR Z-Score Oscillator 200-day và `getStableCvdSeries`.
- `services/websocket.js` — `useBinanceWebSocket` + `useCVDStream`.

## 4. Các Task đã làm (Completed Tasks)

### [2026-11-21] Đổi màu nhãn Group Header Bullet trong AI Decision Lab (Light Theme) sang màu đen
- **Mode / Type / Action:** UI / CSS / EXE
- **Thay đổi chính:** Cập nhật selector `[data-theme='light'] .markdown-body > ul > li:has(> ul) > strong:first-child` và `.summary-chunk > ul > li:has(> ul) > strong:first-child` trong `src/App.css` từ `#0284c7` (xanh dương) sang `#0f172a` (đen/slate đậm đồng bộ với chữ in đậm Light Theme).
- **Kết quả verify:** `npm run build` pass (0 lỗi, 1.98s).

### [2026-11-08] Khắc phục triệt để lỗi ngắt dòng sai tại tiêu đề biến động & bảo toàn định dạng thời gian
- **Mode / Type / Action / Lane:** BUGFIX / UI / LLM-SANITIZER / EXE
- **Tóm tắt:** Sửa lỗi tiêu đề báo cáo biến động giá bị ngắt dòng giữa chừng tại các cặp ngoặc đơn chứa dấu gạch nối (ví dụ: `1.2. Top 5 Biến Động Trong 7 Ngày (Khung 1h` bị rớt `Trình tự thời gian)- Đợt biến động #1...` xuống dòng kế tiếp làm bullet):
  1. **Khắc phục lỗi chẻ đôi tiêu đề (Heading Split):**
     - Nâng cấp bộ tách tiêu đề trong `src/services/reportSanitizer.js`: Theo dõi độ sâu ngoặc đơn `parenDepth` và ngoặc vuông `bracketDepth`. Tuyệt đối không cho phép tách tại các dấu gạch nối nằm bên trong ngoặc `(...)` hoặc `[...]` của tiêu đề (như `(Khung 1h - Trình tự thời gian)`).
     - Chỉ tách dòng khi phát hiện dấu hiệu gạch đầu dòng bullet thực sự tại `depth = 0` (bắt đầu bằng các từ khóa đợt biến động, cú giật, phe, vùng, hoặc nhãn bold kết thúc bằng dấu hai chấm).
  2. **Bảo toàn định dạng chuỗi thời gian & Nhận diện Group Header cho đợt biến động:**
     - Cho phép nhận diện dòng bullet tiêu đề đợt biến động (kết thúc bằng dấu hai chấm `:`) làm Group Header hợp lệ dù có chứa chuỗi thời gian (như `21:00`, `05:00`).
     - Tinh chỉnh regex trích xuất nhãn bullet: Sử dụng `(?<!\d):(?!\d)` nhằm ngăn chặn dấu hai chấm trong mốc giờ phút (`HH:mm`) bị chẻ nhầm thành nhãn bold (`21:** 00`).
     - Tự động thụt lề 2 khoảng trắng (`  - `) cho toàn bộ các thông số vi cấu trúc con bên dưới mỗi đợt biến động.
- **Verify:**
  - `npm run test:sanitizer`: 4/4 tests pass 100% (bổ sung test case kiểm chứng tiêu đề có ngoặc gạch nối và bullet nối liền).
  - `npm test`: Toàn bộ 19 test suites pass 100% không hồi quy.
  - `npm run build`: Vite build thành công sạch sẽ trong 2.40s.

### [2026-11-07] Chuẩn hóa hiển thị output Giải phẫu biến động & dự phóng (Lọc thông tin thô & Phân cấp bullet)
- **Mode / Type / Action / Lane:** BUGFIX / UI / LLM-SANITIZER / FULL
- **Tóm tắt:** Khắc phục triệt để 2 lỗi hiển thị trong báo cáo AI "Giải phẫu biến động & dự phóng" (Move Forensics & Forecast):
  1. **Khắc phục lỗi hiển thị thông tin thô (Lỗi 1):**
     - Xây dựng module `src/services/reportSanitizer.js`: Cắt bỏ tự động toàn bộ phần suy nghĩ nội bộ (chain-of-thought, `<think>`, internal monologue, persona) và các bullet tóm tắt thô dữ liệu đầu vào (`- Macro:`, `- Net Liquidity:`, tự thoại ngày tháng...) xuất hiện trước tiêu đề chính thức đầu tiên `## 1. 💥 GIẢI PHẪU CÁC ĐỢT DI CHUYỂN GIÁ MẠNH`.
     - Cắt bỏ triệt để các khối checklist tự kiểm tra (`- Check: No LaTeX? Yes`, `- Check: Bold key metrics? Yes`...) ở cuối báo cáo sau câu kết luận then chốt.
     - Bổ sung `QUY TẮC BẮT BUỘC VỀ ĐẦU RA (OUTPUT INTEGRITY)` vào `FORENSICS_VI` & `FORENSICS_EN` trong `src/services/aiPrompts.js` nhằm ngăn chặn model xuất ra scratchpad hoặc checklist.
  2. **Khắc phục lỗi bullet chưa có phân cấp giữa tiêu đề và nội dung (Lỗi 2):**
     - Nâng cấp `cleanReportMarkdown` với thuật toán tự động nhận diện **Group Header Bullets** (tiêu đề nhóm kết thúc bằng dấu `:` không có nội dung phía sau) và tự động thụt lề 2 khoảng trắng (`  - `) cho tất cả các bullet nội dung chi tiết theo sau (như "Vùng kẹp ngắn hạn", "Điểm kích nổ Short Squeeze", "Buy-side Liquidity"...).
     - Đồng bộ cấu trúc mẫu thụt lề danh sách chuẩn mực trong System Prompt cho Phần 2 (Trapped Liquidity Map), Phần 3 (Scenarios) và Phần 4 (Playbook).
     - Bổ sung CSS trong `src/App.css` cho `.markdown-body`: Tạo độ tương phản phân cấp thị giác vượt trội giữa Tiêu đề nhóm (`li:has(> ul)`) với màu xanh dương `#38bdf8`, font-weight 600, margin thoáng đãng và các mục nội dung con thụt lề với marker `circle`.
- **Verify:**
  - `npm run test:sanitizer`: 3/3 tests pass 100%.
  - `npm test`: 18/18 test suites pass 100%.
  - `npm run build`: Vite build thành công sạch sẽ trong 2.24s.

### [2026-10-27] Khắc phục triệt để 4 lỗi logic kiểm chứng Signal Scoreboard (LOGIC-001 đến LOGIC-004)
- **Mode / Type / Action / Lane:** BUGFIX / QUANT / AUDIT-REMEDIATION / FULL
- **Tóm tắt:** Sửa chữa triệt để toàn bộ 4 lỗi logic trong hệ thống kiểm chứng "Edge" định lượng Signal Scoreboard theo báo cáo audit chuyên sâu và phản biện mã nguồn:
  1. **LOGIC-001 — Khai thác dữ liệu Taker Volume thực tế trong `backtestCapitalFlow`**: Đọc trực tiếp khối lượng mua chủ động `quoteVolume` (cột 7 hoặc `kline.quoteVolume`) và `takerBuyQuoteVolume` (cột 10 hoặc `kline.takerBuyQuoteVolume`) từ `btcDailyKlinesAll`. Tính `cvdRatioPct = ((takerBuyVol - takerSellVol) / quoteVol) * 100`, chỉ fallback về hình dáng nến khi nến thiếu thông tin taker.
  2. **LOGIC-002 — Đo lường Forward Return thực tế cho Move Tracker & Scanner Rank**:
     - Xây dựng helper `findForwardCandleClose` và `getNormalizedKlines` tra cứu nến đóng thực tế tại các mốc `timestamp + 1D`, `+3D`, `+7D` dựa trên giá vào `entryPrice`.
     - Trong `backtestScannerRank`: Bảo toàn `alt.forwardReturns` thực tế; kiểm tra tính tương thích hệ quy chiếu giá (scale compatibility) giữa chuỗi nến truyền vào và `entryPrice` của Altcoin nhằm ngăn chặn triệt để lỗi so sánh chéo giá BTC (~$60k) với Altcoin ($0.15 - $180) gây ra return ảo lên tới 34,000% - 41,773,233%; tự động kích hoạt proxy vi cấu trúc có cơ sở (Microstructure momentum decay/mean reversion phi tuyến theo $\sqrt{t}$) kèm cờ `isProxyHorizon: true` khi thiếu nến tương lai.
     - Trong `backtestMoveTracker`: Nhận diện an toàn `triggerPrice` từ cả snapshot lẫn event root, kiểm tra tương thích thang giá với chuỗi nến BTC trước khi tính return thực tế.
     - Trong `computeOccurrencesStats`: Đánh giá cờ `isProxyHorizon` độc lập theo từng `horizonKey` (`proxyHorizons[horizonKey]`) thay vì gom gộp làm 1D bị gán nhãn proxy oan khi chỉ có 7D thiếu dữ liệu tương lai.
  3. **LOGIC-003 — Loại bỏ Code Duplication cho `calculateQuantiles`**: Tái sử dụng một hàm `calculateQuantiles` duy nhất: export từ `src/services/biasHistoryService.js` và re-export từ `src/services/signalScoreboardService.js`, loại bỏ hoàn toàn mã trùng lặp.
  4. **LOGIC-004 — Chuẩn hóa tính toán Profit Factor cho `expectedDirection === 'RANGE'`**: Chuẩn hóa thang đo win/loss cho chiến lược Range trong `computeOccurrencesStats` với điều kiện rẽ nhánh tường minh `expectedDirection === 'RANGE'`. Khi biến động $\le 1.5\%$, tính win theo tỷ lệ bảo vệ biên độ cân bằng; khi biến động vượt quá $1.5\%$, chuẩn hóa mức loss theo cùng tỷ lệ đòn bẩy/biên độ (chặn rủi ro stop-loss ở 1.5R) giúp Profit Factor không bị lệch âm nhân tạo.
- **Verify:**
  - `npm run test:scoreboard`: 23/23 unit tests pass 100% (bổ sung 12 unit tests chuyên biệt cho các ca lỗi và bảo vệ scale giá).
  - `npm test`: Toàn bộ 17/17 test suites (150+ tests) pass 100%.
  - `npm run build`: Vite build thành công sạch sẽ trong 1.31s.
  - `npx eslint`: 0 errors, 0 warnings trên các file sửa đổi.

### [2026-10-27] Nhóm 2: Kiểm chứng "Edge" (Định lượng & Backtest) — Signal Scoreboard ⭐ & Bias History Trang Sâu
- **Mode / Type / Action / Lane:** FEATURE / QUANT / EXECUTE / FULL
- **Tóm tắt:** Xây dựng hệ thống tự động kiểm chứng "Edge" định lượng (Signal Scoreboard) và mở rộng biểu đồ đối chiếu Market Bias vs BTC Price với phân phối Forward Return theo 5 Bucket Bias chuẩn (-100..-30 Strong Bear, -30..-10 Bear, -10..+10 Neutral, +10..+30 Bull, +30..+100 Strong Bull). Toàn bộ hệ thống tuân thủ nghiêm ngặt nguyên tắc **No-Look-Ahead** (tín hiệu tại thời điểm $t$ chỉ dùng dữ liệu $\le t$, kiểm chứng kết quả bằng nến tương lai $+1D/+3D/+7D$ sau khi nến đã đóng).
- **Kiến trúc & Tính năng:**
  1. `src/services/signalScoreboardService.js` & `signalScoreboardService.test.js`:
     - Tự động backtest walk-forward 4 phân hệ cốt lõi: Capital Flow (Long/Short build-up, Short covering, Long exit, Spot confluence), Bias Regimes (5 bucket bias & MA50/200 trend), Altcoin Scanner RS Rank, và Move Tracker outcomes (Continuation vs Reversion).
     - Đo lường đầy đủ metrics định lượng: Hit-rate %, Median Forward Return %, IQR Spread [P25–P75], Min/Max, Profit Factor, và xếp hạng Edge Verdict (`⭐ EDGE XÁC THỰC`, `KHẢ QUAN`, `TRUNG LẬP`, `RỦI RO`).
     - Cơ chế Hybrid Provenance: tích hợp liền mạch giữa chuỗi klines lịch sử và snapshot thực tế từ IndexedDB/localStorage.
  2. `src/components/SignalScoreboardPanel.jsx`:
     - Giao diện Minimalist-UI đặt ngay dưới `MarketBiasCard` trong tab `OVERVIEW` (khối 01).
     - Dải thẻ Bento KPI tổng quan (Hit-Rate trung bình, Top Edge Signal, Mẫu N, Bảo chứng Zero-Leakage), thanh lọc Category, bộ chuyển đổi kỳ hạn (+1D, +3D, +7D) và bảng dữ liệu mở rộng phân rã đa kỳ hạn.
  3. `src/services/biasHistoryService.js` & `src/components/BiasComparisonChart.jsx`:
     - Bổ sung 5 Bucket Bias chuẩn (`STRONG_BEAR`, `BEAR`, `NEUTRAL`, `BULL`, `STRONG_BULL`), tính toán phân vị `calculateQuantiles` và phân phối forward returns `computeBiasBucketDistribution`.
     - Nâng cấp `BiasComparisonChart` với chế độ chuyển đổi giữa biểu đồ Overlay (BTC Price vs Bias Score + Return Bars) và chế độ trực quan hóa phân phối 5 Bucket Bias cho cả 7D và 30D.
  4. Cấu hình module `dash_signal_scoreboard` trong `src/config/modulesConfig.js` và bổ sung CSS hoàn chỉnh hỗ trợ Dark/Light mode trong `src/App.css`.
- **Verify:**
  - `npm run test:scoreboard`: 10/10 tests pass 100%.
  - `npm run test:bias`: 38/38 tests pass 100%.
  - `npm test`: 13/13 test suites pass 100% (Scanner, Move, Macro, Sheets, Bias, CVD, Orderflow, Capitalflow, Summary Layout, COT, Navigation, Options, Export, Scoreboard).
  - `npm run build`: Vite build thành công (1.21s) không lỗi.
  - `npx eslint`: 0 lỗi, 0 cảnh báo trên toàn bộ các file mới và chỉnh sửa.

### [2026-10-03] Module Options Regime & Gamma Exposure (GEX) cho BTC (FULL)
- **Mode / Type / Action / Lane:** FEATURE / QUANT / EXECUTE / FULL
- **Tóm tắt:** Hiện thực hóa module phân tích cấu trúc cản tự nhiên phái sinh từ thị trường Bitcoin Options theo framework `/frame-domain-problem`. Đổi tên tab 1 thành `OVERVIEW` và tích hợp module `OptionsRegimePanel` làm Section 02 độc lập (giữa Macro Cascade và TradFi ETF). Module kết nối Deribit Public REST API lấy toàn bộ danh mục options BTC đang hoạt động, ước tính Gamma/Delta qua Black-76, tổng hợp Strike Open Interest, tính toán Max Pain, Call Wall, Put Wall, GEX Flip level, phân loại Gamma Regime (+GEX Mean-Reversion vs -GEX Momentum Squeeze), và trực quan hóa phân bổ Call vs Put OI theo từng mức Strike với bộ lọc kỳ hạn DTE (All, ≤ 7D, ≤ 30D).
- **Kiến trúc & Thuật toán:**
  - `src/services/optionsCalculations.js`: Động cơ tính toán toán học thuần túy: parser mã hợp đồng Deribit, lọc DTE, gộp strike OI & gamma (cap MAX_GAMMA=100), thuật toán Max Pain cực tiểu hóa hàm tổn thất người mua, tính Net GEX theo chuẩn Dealer Short OTM, xác định Call/Put Wall theo vị thế giá Spot, nội suy tuyến tính GEX Flip level tại điểm đổi dấu Net GEX, phân loại trạng thái Gamma (Positive/Negative/Neutral) và tỷ lệ Put/Call Ratio (PCR).
  - `src/services/deribitOptionsService.js`: Dịch vụ gọi Deribit Public API (`/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=option`), chuẩn hóa dữ liệu, xấp xỉ Black-76 Greeks cho từng hợp đồng và đóng gói analysis pipeline.
  - `src/components/OptionsRegimePanel.jsx`: Component giao diện Minimalist-UI tích hợp 5 thẻ Bento card (Call Wall, Put Wall, Max Pain, GEX Flip, PCR) + Badge Gamma Regime, biểu đồ phân bổ Strike Bar Profile đối xứng (Call OI đỏ vs Put OI xanh, vạch vàng Current Price), bộ chuyển DTE filter và disclaimer minh bạch nguồn gốc dữ liệu/giả định MM.
  - `src/config/modulesConfig.js` & `src/config/syncConfig.js`: Cấu hình module `dash_options_regime` và WARM cache TTL 15 phút (`optionsSummary: 15 * MS.MIN`).
- **Verify:**
  - `npm run test:options`: 29/29 unit tests pass 100% (parser, DTE, strike aggregation, Max Pain, GEX calculations, walls, flip interpolation, regime classification, PCR, integration).
  - `npm test`: 11/11 test suites pass 100% (Scanner, Move, Macro, Sheets, Bias, CVD, Order Flow, Capital Flow, Summary Layout, COT, Navigation, Options).
  - `npx eslint`: 0 lỗi, 0 cảnh báo trên toàn bộ các file options và dashboard liên quan.
  - `npm run build`: Vite build thành công sạch sẽ trong 1.72s.

### [2026-09-30] Sửa CVD âm bị gắn BUY và rà soát Order Flow `(FIX)`
- **Thay đổi:** BUY/SELL dựa trên tỷ lệ CVD ròng của toàn khung, z-score không đảo chiều nhãn. Strength dùng `min(100, round(abs(deltaRatioPct) * 7))` cho cả mua/bán; confidence tính theo cường độ; momentum bán tăng tốc khi áp lực bán mạnh lên. Sửa fallback `null` thành buy-minus-sell trong metrics và từ chối phân loại positioning khi thiếu Price/OI/hướng flow.
- **Giao diện & dữ liệu:** Khi không có CVD giờ đã chốt, không thay bằng nến cuối 24H; khi thiếu lịch sử của khung đã chọn, không thay volume bằng tổng phiên realtime. Thẻ verdict hiển thị thiếu dữ liệu; confidence, tỷ lệ volume và CVD thiếu hiện placeholder. Tooltip giải thích strength và confidence.
- **Verify:** `npm test` pass toàn bộ 10 nhóm test (Order Flow 12/12); `npm run build` pass. Headless Chrome với dữ liệu giả lập xác nhận Spot −$4.59M/Futures −$88.89M → SELL/SELL và “Bán đồng thuận”, đổi `1H/24H/7D/30D` đúng verdict, lỗi tải 1H không lấy fallback 24H, thiếu một thị trường không kết luận đồng thuận, khung rỗng không hiện CVD/ratio/confidence giả. Không có `pageerror` trong các smoke test.
- **Review & giới hạn:** Đã kiểm tra các luồng liên quan qua test CVD ledger, Capital Flow, Bias và Google Sheets. ESLint hai file metrics/test pass; `HftRadarTab.jsx` còn 16 lỗi có sẵn (trước sửa 17), không thêm lỗi/warning mới. Build còn cảnh báo bundle >500kB đã có trong backlog. Smoke test dùng fixture, chưa đối chiếu API Binance live. Helper Futures positioning chưa tích hợp vào CVDPanel.

### [2026-09-27] Sửa dữ liệu fundamentals của Scanner v9
- **Thay đổi:** Yêu cầu đủ từng ngày trong hai cửa sổ 24h/7d/30d khi tính tăng trưởng phí DefiLlama; dữ liệu thiếu hoặc trùng ngày trả về `null`. Không dựng snapshot ngày đã đóng từ summary hiện tại. Chặn chỉ số live có thời điểm công bố sau mốc snapshot.
- **Kiểm chứng:** Thêm test hồi quy cho ngày thiếu, ngày trùng, summary thiếu lịch sử và dữ liệu công bố muộn; `npm test`, `npm run build` và ESLint cho các file vừa sửa.

### [2026-09-27] Scanner v9: Xếp hạng altcoin và tracking 24h / 7d / 30d `(FULL)`
- **Mode / Type / Action / Lane:** REFACTOR / ARCHITECTURE / EXECUTE / FULL
- **Tóm tắt:** Chuyển đổi toàn diện phân hệ Altcoin Scanner từ mô hình Scanner v8 (dò tìm setup giao dịch LONG/SHORT) sang hệ thống xếp hạng tài sản khách quan từ mạnh đến yếu (thang điểm 0–100) và theo dõi biến động 24H / 7D / 30D trên vũ trụ 50 altcoin Binance Spot có khối lượng 30 ngày lớn nhất. Loại bỏ hoàn toàn các khái niệm setup giao dịch (LONG/SHORT, Entry, Target, Stoploss, R:R). Hệ thống vận hành snapshot tự động hằng ngày lúc 08:15 VN (01:15 UTC) phân tích nến đóng 00:00 UTC, lưu trữ JSON trên nhánh `codex/scanner-data`, kết hợp API miễn phí và rubric định tính có bằng chứng.
- **Thay đổi chính & Kiến trúc hoàn thiện:**
  - `Vũ trụ 50 Altcoin Binance Spot`: Lọc top 50 altcoin theo khối lượng giao dịch Spot trung bình 30 ngày gần nhất (loại trừ BTC, ETH, stablecoins, token đòn bẩy UP/DOWN, wrapped/synthetic tokens). Không bắt buộc coin phải có hợp đồng Futures.
  - `Mô hình Chấm điểm 4 Trụ Cột (4-Pillar Scoring Model)`:
    - **Relative Strength (40%)**: Tính percentile RS so với BTC và ETH từ tỷ giá chéo tổng hợp trên nến ngày đóng.
    - **Dòng tiền & Phái sinh (25%)**: 70% percentile Spot CVD/volume + 30% điểm xác nhận phái sinh (25đ Spot CVD > 0, 25đ Futures CVD > 0, 25đ Price & Base OI mở rộng, 25đ $|\text{funding}| \le 0.03\%$).
    - **Cơ bản theo Sector (25%)**: 60% chỉ số định lượng sector (áp dụng điều kiện nghiêm ngặt $\ge 5$ peer sample) + 40% rubric định tính có bằng chứng (Sản phẩm 50% + Giá trị Token 50%, kiểm tra anti-lookahead `evaluatedAt <= snapshotAsOf`, hết hạn sau 90 ngày).
    - **Thanh khoản (10%)**: 50% percentile khối lượng quote trong window + 50% độ ổn định khối lượng (nghịch đảo hệ số biến thiên 30d CV).
  - `Quy tắc An toàn Dữ liệu (Data Completeness & Safety)`: Khi tài sản thiếu bất kỳ trụ cột nào (ví dụ sector < 5 peers hoặc thiếu rubric), `totalScore = null` và `rank = null`, tuyệt đối không tái phân bổ trọng số ảo; toàn bộ chỉ số con hợp lệ vẫn được bảo toàn nguyên vẹn.
  - `Phân loại Diễn giải Dòng tiền (Flow Interpretation)`: `SPOT_SUPPORTED`, `SHORT_COVERING`, `DERIVATIVES_DOMINATED`, `MIXED_OR_INSUFFICIENT`.
  - `Pipeline Dữ liệu & Snapshot CLI/CI`:
    - `scripts/generateScannerSnapshot.mjs`: CLI snapshot engine hỗ trợ `--as-of <YYYY-MM-DD>`, `--dry-run`, `--out-dir`.
    - `.github/workflows/scanner-snapshot.yml`: GitHub Actions workflow tự động chạy snapshot lúc 01:15 UTC (08:15 VN) mỗi ngày và commit lên nhánh `codex/scanner-data`.
    - `src/services/scannerClient.js` & `src/services/coinScanner.js`: Manifest loading, snapshot caching, tracking hydration (delta rank, delta score, delta volume), CSV/JSON data export.
  - `Giao diện Minimalist-UI`:
    - Header controls: Chọn ngày snapshot, chọn khung thời gian (24H / 7D / 30D), xuất dữ liệu CSV / JSON, modal phương pháp luận v9.
    - Summary statistics strip: Top RS, Top Flow, Coverage rate, Flow consensus.
    - Filter toolbar: Lọc theo Sector và Trạng thái dữ liệu (`ALL`, `COMPLETE_ONLY`, `INCOMPLETE_ONLY`).
    - Sortable ranking table: Xếp hạng tài sản, tổng điểm, 4 điểm trụ cột, khối lượng 30 ngày, phân loại dòng tiền, thay đổi thứ hạng/điểm số so với snapshot trước.
    - Decomposition drawer: Bẻ nhỏ chi tiết điểm số từng trụ cột, bảng so sánh 3 khung thời gian (24H, 7D, 30D), bộ xem bằng chứng định tính rubric (Product, Token Value Accrual, nguồn bằng chứng, ngày đánh giá).
    - Stale banner: Tự động cảnh báo khi snapshot đã cũ quá 36 giờ.
  - `Files chạm / tạo mới`:
    - Tạo mới: `src/services/scannerCalculations.js`, `src/services/scannerCalculations.test.js`, `src/services/scannerDataEngine.js`, `src/services/scannerDataEngine.test.js`, `src/services/scannerClient.js`, `src/services/assetRegistry.js`, `src/services/rubricRegistry.js`, `src/services/curatedFundamentalsService.js`, `src/data/registry.json`, `src/data/rubrics.json`, `src/data/curatedFundamentals.json`, `scripts/generateScannerSnapshot.mjs`, `.github/workflows/scanner-snapshot.yml`, `data/snapshots/`, `public/data/snapshots/`.
    - Nâng cấp: `src/components/ScannerTab.jsx`, `src/services/coinScanner.js`, `src/services/coinScanner.test.js`, `src/services/scannerConfig.js`, `src/App.css`, `package.json`, `README.md`.
- **Verify:**
  - `npm run test:scanner`: 64/64 unit tests pass 100% (bao gồm modelVersion tracking isolation, manifest prior lookup, strict benchmark indexing, registry uniqueness, tie midranks, completeness preservation).
  - `npm test`: 10/10 test suites pass (130+ tests, 0 fails).
  - `npm run build`: Vite build thành công sạch sẽ (0 lỗi syntax/bundling).

### [2026-09-19] Sửa vòng đời Scanner: scan, reload và outcome `(FIX)`
- **Thay đổi:** Bổ sung import bị thiếu của `queryScannerEvents`; khôi phục invalidation bằng cờ bền vững, hỗ trợ `latestStatus` legacy; lưu setup ngoài Top 5. Ưu tiên khóa đã lưu trước trạng thái bộ nhớ.
- **Dữ liệu:** Tách transaction cập nhật outcome khỏi upsert scan; đợi commit khi lưu batch. Giữ `confirmationPrice = null` nếu thiếu; cố định mốc phát hiện tại lần READY đầu tiên để refresh không làm trôi cửa sổ đo.
- **Regression:** Thêm test `runFullScan` với API giả lập; lưu–reload setup vô hiệu; outcome fetch chồng refresh; thiếu giá xác nhận và giữ stop/target cũ.
- **Verify:** 47/47 test scanner pass; toàn bộ `npm test` pass; `npm run build` pass (còn cảnh báo bundle >500kB đã có trong backlog); ESLint cho 5 file JS thay đổi pass; `git diff --check` pass.
- **Giới hạn:** Chưa smoke-test browser/API live. Không tự dựng lại cờ vô hiệu hoặc giá xác nhận đã bị bản cũ ghi đè mất; dữ liệu lịch sử đó cần được xem là chưa kiểm chứng.


### [2026-09-19] Scanner v8: Lọc Sức Mạnh Trước, Xác Nhận Setup Sau `(FULL)`
- **Mode / Type / Action / Lane:** REFACTOR / ARCHITECTURE / EXECUTE / FULL
- **Tóm tắt:** Tái cấu trúc toàn diện Scanner từ cơ chế chấm điểm tổng hợp (Total Score Top 5) sang kiến trúc pipeline 5 cửa lọc bắt buộc: `Dữ liệu hợp lệ → Đủ thanh khoản → Đạt sức mạnh & Xu hướng → Có setup cụ thể → Kiểm tra vị trí & R:R`. Phân tích đa khung thời gian (1D bối cảnh, 4H xu hướng, 1H xác nhận setup); đối xứng 2 chiều LONG/SHORT; 2 setup kỹ thuật (Pullback tiếp diễn và Breakout–Retest); phân biệt các trạng thái (`READY`, `FORMING`, `WATCH`, `EXTENDED`, `INVALIDATED`, `EXPIRED`, `DATA_INCOMPLETE`); đo lường khoảng cách theo ATR; tách bạch volume contraction và range contraction; lưu trữ nghiên cứu IndexedDB với deduplication khóa tự nhiên; giao diện 5 cột Minimalist-UI kèm mức tham chiếu giá, thời điểm xác nhận và R:R sau phí.
- **Thay đổi chính & Kiến trúc hoàn thiện:**
  - `src/services/scannerConfig.js`: Định nghĩa toàn bộ schema và hằng số cấu hình phiên bản v8 (`v8.0.0`), ngưỡng thanh khoản ($1B Cap, Spread ≤ 0.15%, VolCV ≤ 1.3, Vol30D ≥ $100M), quota universe (30 liquid, 10 gainers, 10 losers), ngưỡng RS, EMA, ATR tolerance, ngưỡng tối thiểu R:R khả dụng (`minTargetRewardRisk = 2.0`), và giả định chi phí round-trip 0.08%.
  - `src/services/scannerStrength.js`: Triển khai Cửa 1 (Data Integrity), Cửa 2 (Liquidity Quality), Cửa 3 (Relative Strength & Trend). Bắt buộc có BTC benchmark để so sánh RS (không thế 0); kiểm tra tính bền bỉ của RS24H (`rsDurability` ≥ 3 trong 4 nến 1H gần nhất); kiểm định xu hướng 4H qua EMA21/EMA55 và độ dốc (slope); hỗ trợ nạp `close4h` chuẩn nến đóng 4H; cho phép nến 1H pullback có RS1H âm nếu RS24H và cấu trúc 4H vẫn duy trì vượt trội.
  - `src/services/scannerSetups.js`:
    - **[P1-1] Tách giá xác nhận và giá Futures hiện tại:** Setup kiểm tra trực tiếp `evalPrice` (giá Futures mới nhất) so với mức vô hiệu và `maxExtensionAtr` trước khi cấp nhãn `READY`. Nếu nến đóng đã xác nhận nhưng giá Futures chạy xa hoặc xuyên stop trong giờ hiện tại, trạng thái lập tức chuyển thành `EXTENDED` hoặc `INVALIDATED`.
    - **[P1-2] R:R chuẩn theo giá vào khả dụng & Gate R:R ≥ 2.0:** R:R tính toán trực tiếp từ giá vào khả dụng (`availableEntryPrice = evalPrice` khi đã xác nhận, không dùng trigger cũ). Bắt buộc có cản mục tiêu cấu trúc (`targetLevel != null`) và Gross R:R ≥ 2.0 mới được `READY`; nếu thiếu target hoặc R:R không đạt, setup giữ ở `FORMING` với lý do rõ ràng.
    - **[P1-3] Cố định ATR và Invalidation Stop chống trôi/hồi sinh:** Invalidation level và ATR được cố định ngay tại thời điểm hình thành (`setupStateRegistry` keyed by symbol, direction, setupType, formedAt, triggerPrice). Setup đã invalidated được bảo lưu trạng thái và không bị dời stop để "hồi sinh" khi biến động tăng.
    - Nhận diện Swing High/Low cấu trúc bằng confirmed pivots (không look-ahead); tách biệt 2 metric **Volume Contraction** và **Range Contraction**; thẩm định nến xác nhận qua hướng nến, vị trí đóng và triệt tiêu râu nghịch chiều (wick ≤ 45%).
  - `src/services/coinScanner.js`:
    - **[P1-1] Đối chiếu giá Futures vs Spot:** Tách biệt `latestFuturesPrice` (lấy từ Binance Futures bookTicker/live 1H candle) dùng để kiểm định trigger/stop/extension của setup phái sinh, và `spotClose` dùng cho đối chiếu Spot flow.
    - **[P2-4] Đồng bộ mốc quét chung và ghép nến theo timestamp:** Bổ sung hàm `alignSeriesByTimestamp` ghép cặp chính xác từng nến coin và BTC theo `openTime`, loại bỏ hiện tượng lệch kỳ khi quét ngang thời điểm đóng giờ.
    - Động cơ điều phối chính tích hợp cache độc lập (`crypto_scanner_v8_results`, TTL 5m; `crypto_scanner_v8_universe`, TTL 4h), concurrency lock (`activeScanPromise`), stale request discard, fetch nến phụ trợ BTC 1H song song.
  - `src/services/scannerEventStore.js`:
    - **[P2-5] Bảo lưu snapshot phát hiện ban đầu bất biến:** Thiết kế lại `mergeEventWithExisting` với 3 trạng thái rõ ràng, bảo vệ bất biến `initialStatus`, `initialPrice`, `initialTimestamp` và outcome khi refresh.
    - **[P2-5] Forward outcome hoàn chỉnh & Backfill 24H:** Đảm bảo `return24h` và `relReturn24hVsBtc` chỉ được tính khi có đủ tối thiểu 24 nến tương lai; hàm `updatePendingEventOutcomes` tự động backfill kết quả 24H cho cả lệnh kết thúc sớm (TP/SL) và lệnh chưa đóng; chuẩn hóa tính toán lợi nhuận và outperformance cho cả LONG và SHORT.
  - `src/components/ScannerTab.jsx` & `src/App.css`:
    - Bảng chính 5 cột (`Coin · Sức Mạnh · Setup/Trạng Thái · Khoảng Trống/R:R · Dòng Tiền`), bộ filter chip trạng thái (`ALL`, `READY`, `FORMING`, `WATCH`, `EXTENDED`, `INVALIDATED`).
    - Hiển thị riêng biệt **GIÁ FUTURES HIỆN TẠI**, **Giá xác nhận** và **(Spot đóng: ...)** trong chi tiết setup; thẻ mobile và desktop đồng bộ dùng giá Futures mới nhất.
    - Badge và chip styling riêng cho trạng thái `INVALIDATED` (`.badge-rose`, `.chip-invalidated`).
  - `Unit Test Suites`:
    - 43 unit tests chuyên sâu cho Scanner v8 (`npm run test:scanner` pass 100%).
    - 112 unit tests toàn dự án (`npm test` pass 100% trên cả 10 suites).
- **Files / areas chạm:** `src/services/scannerConfig.js`, `src/services/scannerStrength.js`, `src/services/scannerSetups.js`, `src/services/scannerEventStore.js`, `src/services/coinScanner.js`, `src/components/ScannerTab.jsx`, `src/App.css`, test suites, `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §2 / §3 / §4.
- **Verify:** `npm run test:scanner` pass 43/43 tests; `npm test` pass 10/10 suites (112 tests); `npm run build` hoàn thành trong 4.62s; ESLint đạt 0 lỗi, 0 cảnh báo.

### [2026-09-12] Tái Cấu Trúc Giao Diện & Kiến Trúc Thông Tin 5 Phân Hệ Chiến Lược `(FULL)`
- **Mode / Type / Action / Lane:** REFACTOR / ARCHITECTURE / EXECUTE / FULL
- **Tóm tắt:** Tái cấu trúc toàn diện hệ thống điều hướng và phân bổ màn hình từ 7 tab phân mảnh thành 5 không gian làm việc chiến lược theo luồng tác vụ giao dịch thực tế (Overview & Regime, Order Flow, Altcoin Scanner, AI Decision Lab, System & Docs). Tích hợp Thác Thanh Khoản vào cụm Vĩ mô, chuyển L/S & OI charts về đúng bàn làm việc Order Flow, gom toàn bộ công cụ phụ trợ vào System & Docs, dọn dẹp nút Header SYNC SHEET, đảm bảo tương thích ngược 100% hash/storage và keep-alive mượt mà không re-mount.
- **Thay đổi chính & Bugfix hoàn thiện:**
  - `src/utils/navigation.js`: Xây dựng module quản lý routing tập trung với `TAB_REDIRECT_MAP` (chuyển hướng `#dashboard` → `#overview`, `#hft` → `#orderflow`, `#summary` → `#ailab`, `#cascade` → `#overview`, `#glossary`/`#terminal` → `#system`), `normalizeTabId` (chuẩn hóa chống khoảng trắng, chữ hoa và đa ký tự hash `##`) và `migrateSavedTabOrder` bảo đảm backward compatibility hoàn hảo cho dữ liệu `localStorage('app-tab-order')`.
  - `src/config/modulesConfig.js` & `src/context/ModuleVisibilityContext.jsx`: Chuẩn hóa danh mục 21+ modules theo 5 phân hệ mới, bổ sung `dash_trade_auditor` và `hft_heatmap` còn thiếu; tách config độc lập cho cả Node ESM test runner và React Vite runtime.
  - `src/components/CascadeTab.jsx`: Chuẩn hóa tiêu đề thành `THÁC THANH KHOẢN — SƠ ĐỒ LƯU CHUYỂN DÒNG TIỀN VĨ MÔ`, gỡ bỏ tiền tố lỗi thời `[BƯỚC 3]`.
  - `src/components/DashboardTab.jsx`: Tái tổ chức tab Overview thành 3 block nghiệp vụ trực quan (`01 // VĨ MÔ & THÁC THANH KHOẢN`, `02 // TỔ CHỨC TRADFI & ĐỊNH GIÁ CHU KỲ`, `03 // TIN TỨC & DỰ BÁO PHI TẬP TRUNG`). Gỡ bỏ dead imports (`Line`, `Bar`) và dead props (`btcChartData`, `getChartOpts`, `currentLS`, `lsChartData`, `oiChartData`); bổ sung điều kiện render section headers để không bị hiển thị tiêu đề mồ côi khi toàn bộ module con bị ẩn.
  - `src/components/HftRadarTab.jsx`: Đổi tiêu đề chuẩn hóa thành `ORDER FLOW — DERIVATIVES MICROSTRUCTURE`. Nhận thêm các props phái sinh từ `App.jsx` (`currentLS`, `lsChartData`, `oiChartData`, `getChartOpts`) và tích hợp 2 chart Long/Short Ratio 24H & Open Interest 24H trực tiếp bên dưới CVD Benchmark; tự động mở rộng 100% width khi chỉ 1 trong 2 biểu đồ được hiển thị.
  - `src/components/TradePlanAuditor.jsx`: Tích hợp hook `useModuleVisibility` và điều kiện `isModuleHidden(moduleId)` để menu ẩn/hiện hoạt động chuẩn xác, không còn trơ khi click ẩn.
  - `src/components/SummaryTab.jsx`: Tách biệt độc lập trạng thái hiển thị giữa `tab_summary` (AI Executive Report) và `dash_trade_auditor` (Trade Plan Auditor), chấm dứt lỗi ẩn AI Report làm biến mất toàn bộ Trade Plan Auditor thành trang trắng; bổ sung inline banner khôi phục khi cả 2 module bị ẩn.
  - `src/components/SystemDocsTab.jsx`: Tạo mới hub quản trị & tài liệu với sub-navigation 3 tab con (`glossary`, `crawler`, `settings`), tái sử dụng `GlossaryTab` và `TerminalTab`, quản lý trực quan API Keys, Google Sheets Webhook kèm nút "XUẤT GOOGLE SHEETS NGAY", phục hồi nhanh thứ tự tab và bỏ ẩn module; bổ sung banner thông báo thân thiện kèm nút hiện lại khi cẩm nang hoặc crawler log bị ẩn.
  - `src/App.jsx`: Cập nhật `NAV_TABS_CONFIG` sang 5 tabs chuẩn (loại bỏ fake `moduleId` ở cấp workspace để triệt tiêu nguy cơ vòng lặp vô hạn `useEffect` redirect), tự động migrate `tabOrder` từ localStorage, gỡ bỏ nút `SYNC SHEET` khỏi header để tránh action congestion, bổ sung nút xuất sheets nhanh trong Settings Modal, render 5 keep-alive tab panels và cập nhật Mobile Bottom Nav 5 nút bấm.
  - `src/App.css`: Bổ sung styles phân vùng editorial terminal `.overview-section-header`, `.overview-section-badge`, `.overview-section-desc`.
  - `src/services/navigation.test.js`: Viết bộ 11 unit tests tự động kiểm thử toàn diện tính chuẩn xác của canonical tab IDs, URL redirect mapping, hash cleaning, order migration, edge cases chữ hoa/khoảng trắng và module config grouping.
- **Files / areas chạm:** `src/utils/navigation.js`, `src/config/modulesConfig.js`, `src/services/navigation.test.js`, `src/components/SystemDocsTab.jsx`, `src/components/CascadeTab.jsx`, `src/components/DashboardTab.jsx`, `src/components/HftRadarTab.jsx`, `src/components/SummaryTab.jsx`, `src/components/TradePlanAuditor.jsx`, `src/context/ModuleVisibilityContext.jsx`, `src/App.jsx`, `src/App.css`, `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §3 / §4.
- **Verify:** `npm test` pass 10/10 test suites (bao gồm 11/11 tests trong test:navigation); `npm run build` hoàn thành trong 3.44s không phát sinh cảnh báo; `git diff --check` sạch sẽ.

### [2026-09-05] Bổ Sung Metric Spot CVD & Đánh Giá Spot Alignment Vào Capital Flow In / Out `(FAST)`
- **Mode / Type / Action / Lane:** FEATURE / FEATURE / EXECUTE / FAST
- **Tóm tắt:** Bổ sung metric Spot CVD 24H (Net Delta + %/vol) và đánh giá đối chiếu Spot Alignment (Đồng thuận mua/bán vs Phân kỳ Spot) vào panel CAPITAL FLOW — IN / OUT của tab DATA mà không làm sai lệch mô hình vi cấu trúc đòn bẩy Futures lõi.
- **Thay đổi chính:**
  - `capitalFlowEngine.js`: Thêm hàm `spotAlignmentContext` đánh giá tương quan giữa Directional Bias của Futures và dòng tiền Spot CVD (Spot Confluence, Spot Divergence, Spot Lead, Balanced, Unavailable) với deadband chống nhiễu; tích hợp vào kết quả trả về của `classifyCapitalFlow`.
  - `capitalFlowEngine.test.js`: Bổ sung 5 unit test kiểm thử toàn diện các kịch bản Spot Confluence (Buy/Sell), Spot Divergence (Buy/Sell) và Missing Spot Data (tổng 12 tests pass).
  - `CapitalFlowPanel.jsx`: Mở rộng `useCapitalFlowInputs` chuẩn hóa dữ liệu Spot 24H từ `cvdHistory24hSpot` và fallback `spotStream`; hiển thị metric `SPOT CVD` trong bảng metrics 24H; thêm badge `SPOT ALIGNMENT` trong khối Taxonomy; cập nhật dòng ghi chú ngữ cảnh Spot.
  - `HftRadarTab.jsx`: Kết nối truyền `cvdHistory24hSpot` và `spotStream` vào `MemoCapitalFlowPanel`.
  - `App.css`: Điều chỉnh grid Taxonomy sang layout 2x2 cân đối chiều cao và grid Metrics thành 7 cột trên PC với breakpoint tablet/mobile responsive.
- **Files / areas chạm:** `src/services/capitalFlowEngine.js`, `src/services/capitalFlowEngine.test.js`, `src/components/CapitalFlowPanel.jsx`, `src/components/HftRadarTab.jsx`, `src/App.css`, `README.md`.
- **Ảnh hưởng README:** §1 / §3 / §4.
- **Verify:** `npm run test:capitalflow` pass (12/12); `npm test` pass toàn bộ test suites; `npm run build` pass thành công trong 12.19s; `git diff --check` sạch sẽ.

### [2026-09-02] Thêm Capital Flow In / Out Làm Module Đầu Tiên Của Tab DATA `(FULL)`
- **Mode / Type / Action / Lane:** FEATURE / FEATURE / EXECUTE / FULL
- **Tóm tắt:** Thêm module 24H phân rã dòng vốn phái sinh đang mở rộng, co lại hay luân chuyển từ Price + Futures CVD + ΔOI; Funding và Basis chỉ dùng đánh giá crowding. Module không dùng narrative smart money, có missing-data abstention và đứng trước CVD trong tab DATA.
- **Thay đổi chính:** Thêm pure engine cùng 7 regression tests; mở rộng Binance mark-price stream để trả Mark/Index/Basis realtime; thêm panel responsive, module visibility và data-quality disclosure.
- **Files / areas chạm:** `src/services/capitalFlowEngine.js`, `src/services/capitalFlowEngine.test.js`, `src/components/CapitalFlowPanel.jsx`, `src/components/HftRadarTab.jsx`, `src/services/websocket.js`, `src/context/ModuleVisibilityContext.jsx`, `src/App.jsx`, `src/App.css`, `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §2 / §3 / §4.
- **Verify:** `npm test` pass; `npm run build` pass; targeted ESLint cho engine/test/panel mới pass; `git diff --check` pass; browser smoke-test tab DATA xác nhận module đứng đầu và render dữ liệu live. Repo-wide ESLint vẫn fail bởi 42 lỗi tồn đọng ngoài logic module mới trong `App.jsx`, `HftRadarTab.jsx`, `websocket.js` và visibility context.

### [2026-08-31] Khắc Phục Triệt Để Lỗi Crash Khi Chuyển Timeframe CVD & Order Flow `(BUGFIX)`
- **Mode / Type / Action / Lane:** BUGFIX / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Bổ sung cơ chế phòng vệ chống crash toàn diện (Crash-Proof Guardrails) khi người dùng bấm chuyển đổi qua lại giữa các khung thời gian 1H, 24H, 7D, 30D trên tab CVD & ORDER FLOW.
- **Root Cause & Fix:**
  - *Chart.js Plugins & Scales:* Bọc an toàn `cvdSyncPlugin` và `cvdZeroLinePlugin` với `try/catch` và kiểm tra `getPixelForValue` khả dụng; cố định hiển thị `display: true` cho 2 trục Y (Futures bên trái, Spot bên phải) để Chart.js không bị lỗi thiếu scale khi re-render datasets.
  - *Footprint & Volume-by-Price:* Phòng vệ `clusterVolNodes` và `FootprintSection` chống `Math.max` trên mảng rỗng hoặc node thiếu thuộc tính buy/sell.
  - *Flow Cards & Verdict:* Áp dụng optional chaining (`metrics?.direction`, `(Number(series?.coverage) || 0)`, `flowVerdict?.tone`, `futuresPositioning?.tone`) ngăn chặn hoàn toàn lỗi truy cập thuộc tính trên đối tượng chưa khởi tạo xong trong tích tắc chuyển khung.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `src/services/api.js`, `README.md`.
- **Ảnh hưởng README:** §4
- **Verify:** `npm test` pass toàn bộ (74/74 unit tests); `npm run build` pass trong 4.25s.

### [2026-08-31] Chuẩn Hóa Metrics & Points Cho Khung 1H Khi Chuyển Timeframe CVD `(BUGFIX)`
- **Mode / Type / Action / Lane:** BUGFIX / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Bổ sung đầy đủ các trường `delta`, `buyVol`, `sellVol`, và `cumulativeWithinWindow` cho từng nến 1 phút trong `getCompletedHourCVD` (API Binance klines). Giúp `computeFlowMetrics` tính toán chính xác Rolling Z-Score, Momentum, Delta/Volume Ratio và Flow Strength Score ngay khi chuyển sang khung 1H của giờ đã chốt, đồng bộ nhất quán với các khung 24H, 7D, 30D.
- **Files / areas chạm:** `src/services/api.js`, `README.md`.
- **Ảnh hưởng README:** §4
- **Verify:** `npm test` pass toàn bộ (74/74 unit tests); `npm run build` hoàn tất không lỗi.

### [2026-08-31] Refactor: Chuyển CVD & Order Flow Về Nguồn Chuẩn Binance Benchmark Duy Nhất `(FULL)`
- **Mode / Type / Action / Lane:** FEATURE / REFACTOR / EXECUTE / FULL
- **Tóm tắt:** Loại bỏ toàn bộ code thu thập đa sàn (Multi-Exchange / Bybit / OKX / Coinbase WebSocket streams và IndexedDB multi-store) theo yêu cầu tối giản và tập trung vào workflow người dùng mở tab định kỳ. Giữ lại toàn bộ hệ thống tính toán Flow Metrics chuẩn hóa, Market Flow Verdict và Futures Positioning dựa trên nguồn chuẩn Binance Benchmark Proxy với UTC Anchor (2020-01-01).
- **Thay đổi chính:**
  - *Dọn dẹp service:* Xóa thư mục `src/services/orderFlow/` (gồm 7 adapter WebSocket và IndexedDB store đa sàn); tinh giản `package.json` test script `test:orderflow`.
  - *Giao diện HftRadarTab:* Loại bỏ nút chuyển đổi `MULTI / BINANCE`, health strip 7 stream, bảng venue contribution và feed divergence đa sàn. Đưa giao diện CVD & Order Flow về giao diện Binance sạch sẽ với đầy đủ badges proxy, dual Y-axis, Flow Pressure Cards và Volume Ratio gauges.
  - *Market Bias Engine:* Tinh giản `src/services/biasEngine.js` để tính Spot & Futures CVD trực tiếp từ chuỗi dữ liệu nến đóng chuẩn của Binance.
- **Files / areas chạm:** `src/App.jsx`, `src/components/HftRadarTab.jsx`, `src/services/biasEngine.js`, `src/services/biasEngine.test.js`, `src/services/orderFlow/*` (đã xóa), `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §2 / §3 / §4
- **Verify:** `npm test` pass toàn bộ (74/74 unit tests); `npm run build` pass không lỗi; `git diff --check` pass.

### [2026-08-31] Sửa Lỗi CVD Ròng Spot/Futures Không Đổi Khi Chuyển Timeframe `(BUGFIX)`
- **Mode / Type / Action / Lane:** FEATURE / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Sửa lỗi giá trị CVD ròng của Spot và Futures bị cố định một số liệu giống hệt nhau khi người dùng chuyển đổi các khung thời gian 1H, 24H, 7D, 30D trên tab CVD & ORDER FLOW.
- **Root Cause & Fix:**
  - *Aggregated Multi-Exchange mode:* Do dữ liệu raw trades đa sàn chỉ tích lũy trong phiên duyệt web hiện tại (chưa đủ 24h/7d/30d), các khung lớn tính ra tổng delta giống hệt nhau. Giải pháp: Ở chế độ Aggregated, khung 1H sử dụng Multi-Exchange realtime; các khung 24H/7D/30D chỉ dùng Multi-Exchange khi `coverage >= 70%`, ngược lại fallback mượt mà sang Binance benchmark series tương ứng để đảm bảo số liệu chính xác theo từng khung.
  - *Binance mode:* Sửa lỗi gán nhầm fallback `rawHistory` của khung 1H thành `hist30`, và bổ sung fallback an toàn cho nến 1H khi `getCompletedHourCVD` đang nạp.
  - *Giao diện & Labels:* Đồng bộ nhãn nguồn dữ liệu (`MULTI-EXCHANGE` vs `BINANCE`), huy hiệu `BENCHMARK HYBRID`, tooltip và Volume Ratio theo đúng nguồn dữ liệu đang kích hoạt cho từng khung.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`.
- **Ảnh hưởng README:** §4
- **Verify:** `npm test` pass toàn bộ (87/87 tests); `npm run build` pass không lỗi.

### [2026-08-31] Đưa Aggregated Order Flow Vào Market Bias Engine `(FEATURE)`

- **Tóm tắt:** Nối CVD raw-trade đa sàn vào hai tín hiệu Spot (3%) và Futures (2%) của Market Bias Engine, không đổi cơ cấu trọng số 4 pillar.
- **Quality gate:** Mỗi khung 24H/7D/30D chỉ dùng Multi-Exchange khi coverage ≥70%, có stream active và freshness ≤5 phút; nếu không đạt thì fallback rõ ràng sang Binance CVD tương ứng.
- **Divergence:** Price–CVD divergence đã xác nhận điều chỉnh nhỏ tín hiệu CVD cùng thị trường; Spot–Futures divergence được xuất như context, không tự tạo thêm trọng số.
- **Verify:** `npm run test:bias` pass 21/21; `npm run test:orderflow` pass 17/17; production build và `git diff --check` pass.
- **Files / areas chạm:** `src/App.jsx`, `src/services/biasEngine.js`, `src/services/biasEngine.test.js`, `src/services/orderFlow/tradeStreamEngine.js`, `README.md`.

### [2026-08-30] Aggregated Multi-Exchange CVD, Raw-Trade Footprint, Gap Backfill & Divergence Detector `(FULL)`

- **Mode / Type / Action / Lane:** FEATURE / FEATURE / EXECUTE / FULL
- **Tóm tắt:** Bổ sung nguồn order flow thực thi đa sàn cho BTC, tổng hợp độc lập Spot và Futures, giữ nguồn Binance benchmark để đối chiếu và không fallback âm thầm khi dữ liệu multi-exchange chưa đủ.
- **Data pipeline:** Chuẩn hóa trade từ Binance, Bybit, OKX và Coinbase về cùng schema USD-equivalent; xử lý đúng maker/taker semantics và OKX contract size; dedupe bằng `venue:market:instrument:tradeId` trước khi cập nhật CVD/footprint.
- **Reconnect recovery:** Mỗi stream có checkpoint riêng; live trades được buffer trong lúc REST backfill, sau đó merge theo thời gian và exact-once dedupe. Giới hạn lịch sử phía sàn được phản ánh thành `DEGRADED`/coverage thay vì giả báo complete.
- **Persistence:** IndexedDB `AggregatedOrderFlow` ghi atomically buckets, footprint bins, checkpoints và divergence; tự prune dữ liệu quá 30 ngày và giữ dirty state nếu flush thất bại.
- **Decision layer:** Detector price–CVD và Spot–Futures divergence chạy trên bucket đóng `5m`, `15m`, `1h`, chỉ phát event sau right-pivot confirmation và coverage tối thiểu 70%.
- **UI:** Thêm source toggle `MULTI/BINANCE`, health strip 7 stream, volume contribution từng sàn, raw-trade footprint, confirmed divergence feed, coverage/freshness và trạng thái warming/degraded rõ ràng.
- **Files / areas chạm:** `src/services/orderFlow/*`, `src/components/HftRadarTab.jsx`, `src/App.css`, `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §2 / §3 / §4 / §5
- **Verify:** `npm test` pass 87/87; `npm run build` pass; `git diff --check` pass. Browser smoke-test chuyển được sang Cascade/HFT; bước snapshot chi tiết bị nghẽn bởi vòng timeout polling OrderBook/Whale API đã tồn tại, không ghi nhận lỗi runtime từ pipeline order-flow mới.
- **Notes / nợ kỹ thuật:** Collector hiện chạy trong browser khi module được mount; backfill dài hơn giới hạn REST của từng venue được đánh dấu degraded. Thu thập 24/7 và historical replay sâu cần backend collector riêng.

### [2026-08-30] Chuẩn Hóa Buy/Sell Pressure Cho CVD & Order Flow `(FEATURE + DATA FIX)`

- **Tóm tắt:** Nâng module từ màn hình CVD tuyệt đối thành lớp đo aggressive buy/sell pressure có chuẩn hóa, kiểm tra chất lượng dữ liệu và diễn giải Spot–Futures theo bối cảnh Futures positioning.
- **Độ chính xác dữ liệu:** Loại bỏ double-count Buy/Sell Volume khi ghép snapshot lịch sử với WebSocket; đồng bộ baseline ngày theo UTC; theo dõi trạng thái kết nối độc lập Spot/Futures và chỉ báo LIVE khi cả hai stream cùng hoạt động.
- **Estimated Volume-by-Price:** Đổi tên Footprint candle-proxy để phản ánh đúng phương pháp; khung 24H phân trang đủ 1.440 nến 1 phút thay vì giới hạn 1.000 phút, đồng thời xuất coverage, bucket count, as-of và trạng thái complete.
- **Normalized Flow:** Bổ sung `Delta / Total Volume`, rolling bucket z-score, momentum/velocity và directional score 0–100 cho từng thị trường.
- **Decision Layer:** Thêm Market Flow Verdict cho ma trận Spot–Futures và Futures Positioning kết hợp Price, CVD, ΔOI 24H cùng Funding để phân biệt long mới, short covering, short mới, long liquidation và absorption.
- **UI:** Thiết kế hai pressure card song song trên desktop, xếp dọc trên mobile; bổ sung confidence, coverage và freshness nhưng giữ nguyên chart CVD, Volume Ratio và bảng volume theo vùng giá.
- **Verify:** Production build pass; 15 CVD regression tests và 4 order-flow metric tests pass; browser smoke-test xác nhận 24H trả đủ `1440/1440` bucket cho cả Futures/Spot và layout responsive hoạt động ở viewport 390px.

### [2026-08-29] Bổ Sung Sparkline Realtime Theo Mô Hình Score-First Cho Market Bias `(FAST)`
- **Mode / Type / Action / Lane:** FEATURE / FEATURE / EXECUTE / FAST
- **Tóm tắt:** Giữ Market Bias Score và trạng thái làm hero, đồng thời bổ sung sparkline lịch sử nhỏ với delta để người dùng nhận biết score đang tăng hay giảm mà không biến module thành chart phân tích lớn.
- **Thay đổi chính:** Vẽ SVG sparkline tối đa 30 snapshot provenance thực, đường neutral zero, area fill, điểm cuối, delta và mốc thời gian; thêm empty state không backfill khi chưa đủ 2 điểm; hoàn thiện responsive desktop/mobile và aria-label mô tả xu hướng.
- **Files / areas chạm:** `src/components/MarketBiasCard.jsx`, `src/App.css`, `README.md`
- **Ảnh hưởng README:** §1 / §3
- **Verify:** `npm run build` pass; `npm run test:bias` pass 19/19; `git diff --check` pass; browser smoke-test desktop 1440px và mobile 390px xác nhận không overflow, đúng một chart/4 pillar và không phát sinh console error từ feature.
- **Notes / nợ kỹ thuật:** Targeted ESLint bị treo trên 60 giây mà không xuất kết quả nên đã dừng; build vẫn cảnh báo bundle trên 500 kB và browser vẫn ghi nhận nested button ở sidebar cùng timeout API — đều không phát sinh từ feature này.

### [2026-08-29] Khôi Phục Dual Y-Axis CVD Theo Market `(FAST)`
- **Mode / Type / Action / Lane:** FEATURE / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Theo yêu cầu hiển thị, Futures sử dụng trục Y trái và Spot sử dụng trục Y phải; cả hai vẫn vẽ `cumulativeWithinWindow`, không dùng lại số tích lũy anchor.
- **Thay đổi chính:** Khôi phục scale `y1` cho Spot, thêm title/màu riêng trên hai trục và nhãn zero baseline `0 F` / `0 S` khi hai mốc không trùng nhau.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Ảnh hưởng README:** §1 / §3
- **Verify:** CVD tests, production build và browser smoke-test 7D xác nhận Futures trái / Spot phải, điểm cuối mỗi đường khớp Hero tương ứng.

### [2026-08-29] Hợp Nhất Scale Y CVD Spot/Futures Để Loại Bỏ Đọc Chéo Sai M/B `(FAST)`
- **Mode / Type / Action / Lane:** FEATURE / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Loại bỏ hai autoscale Y độc lập khiến cùng một vị trí trên chart mang hai giá trị khác nhau (ví dụ Futures `−$400M` nhưng đọc chéo sang trục Spot thành vùng dương, hoặc Spot triệu USD bị đối chiếu nhầm với tick tỷ USD).
- **Thay đổi chính:** Gắn cả hai dataset vào scale `y` dùng chung, chỉ giữ một zero baseline và một hệ tick `fmtCvdUsd`; thêm nhãn `CVD RÒNG · SPOT + FUTURES` để chỉ rõ đây là scale tiền tệ chung.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Ảnh hưởng README:** §1 / §3
- **Verify:** Production build, CVD regression tests và smoke-test trực quan 1H/7D/30D; cùng một đường ngang chỉ còn một trị số Y cho cả Spot và Futures.
- **Notes / nợ kỹ thuật:** Không thêm unit test UI vì repo chưa có harness render Chart.js; dùng browser smoke-test làm regression evidence.

### [2026-08-29] Đồng Bộ Trục Y CVD Spot/Futures Với Net Delta Theo Cửa Sổ `(FAST)`
- **Mode / Type / Action / Lane:** FEATURE / BUGFIX / EXECUTE / FAST
- **Tóm tắt:** Sửa lỗi chart 24H/7D/30D vẽ giá trị tích lũy từ anchor 2020 trong khi Hero hiển thị net delta của cửa sổ, khiến dấu và trị số trên hai trục Y không khớp số tổng Spot/Futures.
- **Thay đổi chính:** Thêm projection `cumulativeWithinWindow` rebase từ 0, buộc điểm cuối chart bằng `windowNetDelta`, cập nhật live candle trên cùng hệ quy chiếu, cho hai scale luôn chứa mốc 0 và hỗ trợ cache v4 cũ bằng normalize lúc render; thêm regression test bảo toàn đồng thời projection theo cửa sổ và giá trị anchor audit.
- **Files / areas chạm:** `src/services/cvdService.js`, `src/services/cvdService.test.js`, `src/components/HftRadarTab.jsx`, `README.md`
- **Ảnh hưởng README:** §1 / §2 / §3
- **Verify:** Toàn bộ 71 test scanner/move/macro/sheets/bias/CVD pass (CVD 15/15), `npm run build` pass; smoke-test local 7D và 30D xác nhận điểm cuối/trục Y khớp Hero ở cả Futures và Spot. Targeted ESLint không phát sinh lỗi mới nhưng vẫn fail bởi 12 lỗi tồn đọng ngoài diff trong cùng các file.

### [2026-08-29] Khắc Phục Triệt Để Sai Lệch Baseline CVD Với Mốc Neo Cố Định UTC Anchor (2020-01-01), Immutable Daily Snapshot Ledger & Data Contract Hai Tầng (cumulativeFromAnchor vs windowNetDelta) `(BUGFIX FULL)`
- **Lane / Mode:** BUGFIX FULL & DATA INTEGRITY
- **Tóm tắt:** Sửa dứt điểm lỗi cơ bản khiến giá trị Cumulative Volume Delta (CVD) của nến/ngày đã đóng bị thay đổi giá trị hoặc đổi dấu khi cửa sổ trượt dịch chuyển (do cơ chế rebase `CVD[0] = 0` cũ). Thiết lập mốc neo thời gian bất biến chuẩn quốc tế `CVD_ANCHOR_UTC = '2020-01-01T00:00:00.000Z'` (`1577836800000`), xây dựng sổ cái snapshot ngày đóng bất biến `hft_cvd_daily_snapshots_v1`, tách bạch hoàn toàn 2 khái niệm trong Data Contract (`cumulativeFromAnchor` cho chart vs `windowNetDelta` cho Bias/Sheets/AI), và nâng cấp đồng bộ toàn bộ consumer.
- **Thay đổi chính:**
  - **Động Cơ Sổ Cái Snapshot Ngày Đóng Bất Biến (`cvdService.js`):**
    - Thiết lập mốc neo chuẩn `CVD_ANCHOR_TIMESTAMP = 1577836800000`.
    - Chuẩn hóa nến Binance (`normalizeKline`), phân định rõ nến đã đóng (`isClosed: true`) và nến đang chạy (`isClosed: false`).
    - Lưu trữ snapshot ngày đóng bất biến (`hft_cvd_daily_snapshots_v1`) phân tách độc lập giữa 2 thị trường `spot` và `futures`. Snapshot một khi đã đóng sẽ không bao giờ bị ghi đè.
    - Cơ chế đồng bộ bù tự động (`syncDailySnapshots`) tự động truy vấn các ngày còn thiếu từ Binance daily klines từ mốc gần nhất đến hôm qua.
  - **Data Contract Hai Tầng Chuẩn Hóa (`buildCvdSeries` & `extractCvdNetDelta`):**
    - `cumulativeFromAnchor`: Giá trị tích lũy liên tục từ mốc 2020-01-01, đảm bảo timestamp `T` luôn cho ra một giá trị duy nhất trên chart dù nạp 24, 48 hay 100 nến.
    - `windowNetDelta`: Tổng delta mua/bán ròng thực tế của chính khung thời gian yêu cầu (24H/7D/30D), độc lập với mốc tích lũy hàng tỷ USD của anchor.
    - Hàm trích xuất an toàn `extractCvdNetDelta` bảo vệ tất cả consumer không bị đọc nhầm số tích lũy hàng tỷ đô.
  - **Cập Nhật Toàn Bộ Consumer Dữ Liệu:**
    - `biasEngine.js`: Chuyển toàn bộ 6 metric CVD Spot & Futures (24h/7d/30d) sang tiêu thụ `windowNetDelta`, bảo toàn chính xác logic định lượng Bias (-100 đến +100).
    - `googleSheetSync.js` & `syncGoogleSheet.mjs`: Chuyển đổi toàn bộ bộ kiểm tra tính đầy đủ, bảng dòng tiền phái sinh và AI prompt Markdown sang tiêu thụ `windowNetDelta`, đối chiếu phân kỳ Spot vs Futures chính xác 100%.
    - `HftRadarTab.jsx`: Biểu đồ sử dụng `cumulativeFromAnchor` để vẽ đồ thị đường ổn định, tooltip hiển thị chi tiết (CVD tích lũy, Delta nến, trạng thái Đã chốt/Đang chạy, giá BTC), Hero card hiển thị `netDelta` của khung thời gian hiện tại, gắn nhãn badge `UTC ANCHOR 2020`.
    - `App.jsx`: Nâng cấp cache keys sang v4 (`hft_cvd_series_*_v4`), nạp nhanh an toàn và tương thích ngược với cấu trúc object/array.
  - **Bộ Kiểm Thử Tự Động 11 Ca Kiểm Chứng (`cvdService.test.js`):**
    - Kiểm chứng mốc neo 2020-01-01.
    - Kiểm chứng tính bất biến của `cumulativeFromAnchor` khi thay đổi kích thước cửa sổ.
    - Kiểm chứng tính bất biến của snapshot ngày đóng (không bị ghi đè).
    - Kiểm chứng tính độc lập tuyệt đối giữa Spot và Futures ledger.
    - Kiểm chứng đánh dấu nến provisional và khóa nến khi đóng.
    - Kiểm chứng an toàn rollover nửa đêm UTC (không cộng dồn trùng lặp).
    - Kiểm chứng tự động backfill chuỗi ngày bị thiếu.
    - Kiểm chứng `windowNetDelta` bằng đúng tổng delta các nến trong khung.
    - Kiểm chứng Bias Engine miễn nhiễm với quy mô anchor.
    - Kiểm chứng đồng nhất dữ liệu giữa trình duyệt và Google Sheets export.
    - Kiểm chứng bảo toàn metadata xuất xứ (source, anchorTime, asOf, version).
- **Files / areas chạm:** `src/services/cvdService.js` (NEW), `src/services/cvdService.test.js` (NEW), `src/services/api.js`, `src/services/biasEngine.js`, `src/services/googleSheetSync.js`, `scripts/syncGoogleSheet.mjs`, `src/components/HftRadarTab.jsx`, `src/components/Tooltip.jsx`, `src/App.jsx`, `package.json`, `README.md`.
- **Verify:** `npm run test:cvd` pass 11/11 tests; `npm test` pass 58/58 tests toàn hệ thống; `npm run sync:sheets:dry` hoàn thành 93% độ hoàn thiện với 5 tab đầy đủ; `npm run build` pass 100% (2.02s, 0 errors).

### [2026-08-27] Tái Cấu Trúc Toàn Diện SCANNER Thành Shortlist Ranking Engine 4 Pillars & Progressive Disclosure UI `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & QUANT / UI REFACTOR
- **Tóm tắt:** Chuyển đổi toàn diện Scanner từ giao diện nhiều chỉ báo sang **Shortlist Ranking Engine** tinh gọn tập trung trả lời 3 câu hỏi cốt lõi: (1) *Coin nào đáng xem?*, (2) *Vì sao được chọn?*, (3) *Dữ liệu có đủ tin cậy không?* Tuyệt đối không đưa entry, stop hay target. Tái cấu trúc chấm điểm theo 4 Pillars độc lập (Quality 5đ, Relative Strength 8đ, Flow CVD/OI 6đ, Market Context 6đ — Thang chuẩn 25đ); bảo tồn quota momentum universe (30 liquid + 10 gainer + 10 loser); bổ sung công cụ phân tích Price Action thuần nến đóng không lookahead (`4H uptrend · gần range high · volume expansion`); tái thiết kế giao diện Desktop 5 cột trọng tâm kết hợp accordion mở rộng chi tiết và chế độ Compact Card thông minh trên Mobile.
- **Thay đổi chính:**
  - **Bảo Tồn Quota Universe & Tránh Mất Momentum (`coinScanner.js`):** Cơ chế lọc chia quota rõ ràng (30 Core Liquid + 10 Top Gainers + 10 Top Losers 24H); loại bỏ hoàn toàn lỗi sort volume 30D cuối đè mất các ứng viên momentum mới nổi.
  - **Mô Hình Điểm 4 Pillars Độc Lập & Đối Xứng BUY/SELL (`coinScanner.js`):**
    - *Quality (5.0):* Thanh khoản 30D, Vốn hóa, VolCV ổn định (&le;0.6), Spread Futures hẹp (&le;0.03%), Data coverage.
    - *Relative Strength vs BTC (8.0):* Phân vị RS composite đa khung (1H/4H/24H) trong universe và Breakout/Breakdown ATR.
    - *Flow CVD/OI (6.0):* CVD Futures chuẩn hóa, CVD Spot gom/xả ròng, CVD Trend Ratio gia tốc và OI đồng thuận biến động giá 4H.
    - *Market Context (6.0):* Xu hướng EMA 4H & Slope, Daily Trend 1D, RSI sweet spot (42-68 / 32-58) và Macro BTC/ETF. Trừ điểm phạt nếu bị kéo xa EMA21 (&gt;8%) hoặc trade quá crowded (Funding cao / Basis giãn rộng).
    - *Metadata xuất ra:* Tự động sinh `pillarState`, `positiveReasons` (top 3 lý do mạnh nhất), `warnings` (cảnh báo vi cấu trúc), `flowState`, `trendState`.
  - **Công Cụ Phân Tích Price Action Thuần Nến Đóng (`detectPriceActionContext`):** Xác định 4H Structure (UPTREND / DOWNTREND / RANGE / UNCLEAR), Vị trí giá (IN_RANGE / NEAR_RANGE_HIGH / NEAR_RANGE_LOW / BREAKOUT / EXTENDED), Chất lượng Breakout (STRONG_CLOSE / WICK_HEAVY_SWEEP), và Trạng thái biến động (COMPRESSION / NORMAL / EXPANSION). Xuất ra câu bối cảnh súc tích hiển thị trực tiếp trên UI.
  - **Công Cụ Đánh Giá Chất Lượng Shortlist (`evaluateShortlistUtility`):** Đo lường Precision@5 (tỷ lệ Top 5 outperform BTC), Relative Return trung bình so với Universe, và Candidate Turnover mà không overfit threshold.
  - **Giao diện Progressive Disclosure 5 Cột Desktop & Mobile Compact Cards (`ScannerTab.jsx`, `App.css`):**
    - Bảng Desktop 5 cột: `Coin`, `Strength` (STRONG/NEUTRAL/WEAK), `Flow` (FLOW CONFIRMED/DIVERGENT), `Quality` (LIQUID/ACCEPTABLE), `Rank Score` (ƯU TIÊN CAO/ĐÁNG THEO DÕI/THEO DÕI THÊM + Chevron).
    - Click row hoặc phím Enter/Space mở accordion chi tiết: hiển thị bối cảnh Price Action, Top 3 lý do, Cảnh báo vi cấu trúc, 4 thẻ điểm Pillars, và bảng Raw Decision Metrics bento grid.
    - Mobile Card View: Tự động chuyển đổi thành thẻ bo góc compact, tránh hoàn toàn lỗi tràn ngang màn hình.
    - Modal / Drawer "Cách Scanner Hoạt Động": Giải thích cặn kẽ 4 pillars, cơ chế CVD proxy và disclaimer miễn trừ trách nhiệm.
    - Phân loại rõ ràng 3 trạng thái lỗi/rỗng: `PROVIDER_UNAVAILABLE`, `INSUFFICIENT_COVERAGE`, `NO_CANDIDATES`.
- **Files / areas chạm:** `src/services/coinScanner.js`, `src/services/coinScanner.test.js`, `src/components/ScannerTab.jsx`, `src/App.css`, `README.md`.
### [2026-08-29] Khắc Phục Toàn Diện 4 Lỗi Cửa Sổ Trượt, Contract Object AI Summary, Incremental Sync & Net Delta Bucket Trong Stable CVD Engine `(BUGFIX FULL)`
- **Lane / Mode:** BUGFIX FULL & CVD STABILITY
- **Tóm tắt:** Triệt tiêu hoàn toàn hiện tượng lệch mỏ neo khi cửa sổ trượt (rolling baseline shift), hỗ trợ chuẩn hóa contract object `{ points, windowNetDelta }` trong AI Summary & Charts, tự động backfill snapshot hàng ngày (incremental ledger sync khi browser mở lại sau nhiều ngày), và chuẩn hóa số lượng bucket chính xác (24 nến cho 24H, 42 nến cho 7D, 30 nến cho 30D) trong `windowNetDelta`.
- **Thay đổi chính:**
  - **Khắc phục Baseline Shift Khi Cửa Sổ Trượt (`cvdService.js`, `api.js`):** Tích hợp tích lũy liên tục bắt đầu từ mốc UTC midnight (`00:00:00 UTC`) của ngày sớm nhất trong cửa sổ hiển thị, lấy baseline từ snapshot ngày trước đó. Mọi timestamp nến cùng thời điểm đều nhận chính xác 100% `cumulativeFromAnchor` bất biến dù query ở bất kỳ thời điểm nào trong ngày.
  - **Tách Biệt Display Slicing & Window Net Delta:** `buildCvdSeries` nhận `targetCount` (24 cho 24H, 42 cho 7D, 30 cho 30D) để cắt đúng $N$ nến hiển thị và tính `windowNetDelta` nghiêm ngặt trên $N$ nến này, không bao gồm nến đệm dùng dựng baseline.
  - **Incremental Sync Cho Ledger Daily Snapshots:** Bổ sung `isLedgerStale()` và `ensureDailySnapshots()`. Khi phát hiện snapshot gần nhất nhỏ hơn ngày UTC hôm qua, hệ thống tự động fetch và chốt các ngày đã đóng còn thiếu mà không cần reset store hay chạy full backfill thừa thãi.
  - **Chuẩn Hóa Contract Object Trong AI Summary & Charts (`SummaryTab.jsx`, `SummaryCharts.jsx`):** Trích xuất an toàn `getSeriesPoints(series)` và `getSeriesNetDelta(series)`, loại bỏ nguy cơ `filter is not a function`, hiển thị biểu đồ và so sánh phân kỳ Spot/Futures Net Delta minh bạch.
- **Files / areas chạm:** `src/services/cvdService.js`, `src/services/cvdService.test.js`, `src/services/api.js`, `src/components/SummaryTab.jsx`, `src/components/SummaryCharts.jsx`, `README.md`.
- **Verify:** `npm test` pass 59/59 unit tests (cvdService: 13 tests, biasEngine: 19 tests, googleSheetSync: 6 tests, moveTracker: 16 tests, macroDashboard: 5 tests); `npm run sync:sheets:dry` pass 100%; `npm run build` thành công 100% (15.71s).

### [2026-08-27] Tích Hợp Hiển Thị Song Song BTC Price (Đối Chứng Khách Quan), Ma Trận Phân Kỳ/Xác Nhận & Provenance Snapshot Store `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & UX/DATA INTEGRITY
- **Tóm tắt:** Nâng cấp toàn diện giao diện `MarketBiasCard` sang cấu trúc Dual-Benchmark hiển thị song song BTC Price với vai trò "đối chứng khách quan" (không coi giá tăng là bằng chứng mặc định Bias đúng); tự động phân loại 4 trạng thái xác nhận & phân kỳ (Confirmed Bullish, Bullish Divergence, Bearish Divergence, Confirmed Bearish); bổ sung Data Freshness Engine nhận diện nguồn dữ liệu cũ nhất thực tế (`Data oldest: COT 5d`, `ETF 1d`); ghi chú minh bạch 3% trọng số xu hướng giá & 97% độc lập; tích hợp `biasSnapshotStore.js` lưu trữ snapshot thời gian thực trong `localStorage` loại bỏ 100% look-ahead bias.
- **Thay đổi chính:**
  - **Dual-Benchmark Layout (`MarketBiasCard.jsx`):** Cột trái hiển thị `BTC PRICE` (Giá hiện tại, % thay đổi 24H, Timestamp cập nhật giá, Vol 24H); Cột phải hiển thị `MARKET BIAS` (Score -100 đến +100, Confidence %, Data oldest freshness, Zero-Fallback indicator).
  - **Ma Trận Phân Kỳ & Xác Nhận (`evaluateBiasPriceConfirmation`):** Đánh giá đồng thuận/phân kỳ giữa Bias định lượng và hành vi giá 24h:
    - *Tăng / Tăng:* `Bullish được price xác nhận` (Xanh lá).
    - *Tăng / Giảm:* `Bullish divergence — thesis chưa được xác nhận` (Vàng hổ phách).
    - *Giảm / Tăng:* `Bearish divergence — cảnh giác` (Đỏ hồng / Bẫy giá).
    - *Giảm / Giảm:* `Bearish được price xác nhận` (Đỏ hồng).
    - *Trung lập:* `Thị trường cân bằng / Chưa có phân kỳ`.
  - **Data Freshness Engine (`calculateDataFreshness`):** Phân tích độ trễ thực tế của từng nguồn (BTC Price, Spot ETF, CME COT, On-chain MVRV, Macro US Net Liquidity); phát hiện nguồn cũ nhất và hiển thị dạng `Data oldest: COT 5d`; loại trừ ngày của fallback khỏi chỉ số độ tươi hoạt động.
  - **Minh Bạch Trọng Số (Transparency Disclaimer):** Thêm ghi chú khẳng định Bias Engine chỉ chứa 3% tín hiệu xu hướng giá (MA50/200 & Realized Vol); 97% còn lại độc lập từ định chế, on-chain, vĩ mô và phái sinh.
  - **Real-Time Snapshot Store (`biasSnapshotStore.js`):** Quản lý snapshot thực tế phát sinh trong phiên, có cơ chế throttling (1 phút) và giới hạn 500 bản ghi. Tuyệt đối không backfill giả lập để bảo toàn tính trung thực của dữ liệu lịch sử.
- **Files / areas chạm:** `src/services/biasEngine.js`, `src/services/biasEngine.test.js`, `src/services/biasSnapshotStore.js` (new), `src/components/MarketBiasCard.jsx`, `src/components/DashboardTab.jsx`, `src/App.css`, `README.md`.
- **Verify:** `npm test` pass 46/46 unit tests (biasEngine: 19 tests, googleSheetSync: 6 tests, moveTracker: 16 tests, macroDashboard: 5 tests); `npm run build` thành công 100% (7.92s).

### [2026-08-26] Đại Tu Toàn Diện Data Integrity & Triệt Tiêu Fake Hard-Code / Fallback Masquerading Trong Bias Engine & Google Sheets Worker `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & DATA INTEGRITY
- **Tóm tắt:** Triệt tiêu hoàn toàn hiện tượng worker Google Sheets và browser dùng dữ liệu tĩnh/hard-code fake (ETF 1.25M BTC, ETF flow 4 phiên cố định, CME COT 19/08/2026, DXY 103.5, VIX 15.5, S&P 500 5,900) mà vẫn báo "Hoàn thiện 100%"; tích hợp Data Provenance Gate vào Bias Engine (chỉ tính Confidence từ dữ liệu LIVE/LAGGED_VALID thực tế; loại bỏ 100% trọng số của fallback); chuẩn hóa đơn vị Mining Cost (Trillion vs Raw Difficulty) và bảo vệ CPI FRED YoY (`pc1` units vs unscaled raw index); chuyển worker `syncGoogleSheet.mjs` sang dùng chung pipeline fetcher thực tế với browser (CVD đa khung 24h/7d/30d, L/S history, OI history, live Bitbo ETF, live CFTC COT, Yahoo Finance realtime).
- **Thay đổi chính:**
  - **Data Provenance & Zero-Fallback Gate (`biasEngine.js`):** Thêm hàm `isItemFallback()`. Toàn bộ tín hiệu fallback (`isFallback: true` hoặc `status: 'FALLBACK'/'UNAVAILABLE'`) tự động bị loại khỏi `availableWeight` và gán nhãn `0% (FALLBACK)`. Chỉ số Confidence % được tính nghiêm ngặt từ tỷ lệ trọng số thực (`availableWeight / 0.95 * 100`).
  - **Đồng bộ Live Pipeline Cho Standalone Worker (`syncGoogleSheet.mjs`):** Xóa bỏ 100% biến mock fake. Tích hợp các fetcher thực tế từ `api.js`: Tickers, Klines, CVD Đa khung (Spot/Futures 24h/7d/30d), OI history, L/S history, OBI Depth 100 & Whale Walls, Blockchain.info stats, CoinMetrics MVRV (BTC/ETH), SSR MA, DefiLlama stablecoins, Yahoo Finance (DXY, VIX, S&P 500, QQQ, US 10Y Yield), Bitbo ETF Holdings, Farside ETF Flows, và CFTC CME COT.
  - **Sửa Đơn vị Mining Difficulty & CPI YoY Fred:** Chuẩn hóa tự động `calculateBtcProductionCostRange` và `estimateBtcProductionCost` cho cả 2 định dạng độ khó (Trillion `< 1e6` và Raw `> 1e6`). Thêm sanity guard cho CPI FRED: loại bỏ các giá trị chỉ số raw thô `> 50` để tránh ngộ nhận điểm lạm phát.
  - **Kiểm định Độ Đầy Đủ Trung Thực (`googleSheetSync.js`):** Cập nhật `validateExportReadiness()` quét 14 chiều dữ liệu thực; tự động trừ điểm `completenessScore` và sinh cảnh báo minh bạch khi phát hiện fallback/chưa tải được dữ liệu.
  - **Bảo Vệ Bộ Nhớ Đệm (`cache.js`):** Thêm `maxStaleAgeMs` (giới hạn tối đa 7 ngày) và cờ `isStale` để ngăn chặn cache quá hạn giả mạo làm dữ liệu tươi mới.
- **Files / areas chạm:** `src/services/api.js`, `src/services/biasEngine.js`, `src/services/biasEngine.test.js`, `src/services/googleSheetSync.js`, `src/services/googleSheetSync.test.js`, `src/utils/cache.js`, `scripts/syncGoogleSheet.mjs`, `src/App.jsx`, `README.md`.
- **Verify:** `npm test` pass 38/38 unit tests (biasEngine: 11 tests, googleSheetSync: 6 tests, moveTracker: 16 tests, macroDashboard: 5 tests); `npm run sync:sheets:dry` pass 100% với dữ liệu live thực tế (DXY 99.15, VIX 15.54, SP500 7678.80, ETF live rows appended, độ hoàn thiện 93%); `npm run build` thành công 100%.

### [2026-08-26] Nâng Cấp Toàn Diện Market Bias Engine & Tích Hợp Macro Liquidity / BTC Trend Regime `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & QUANT REFACTOR
- **Tóm tắt:** Nâng cấp toàn diện công thức định lượng của Market Bias Engine; khắc phục lỗi parsing object VIX, xóa bỏ tính trùng lặp MVRV (triple-counting), đưa Macro Liquidity (DXY, 10Y Yield, Net Liquidity, High-Yield Spread, Equities) và 1.000 nến Daily BTC (MA50/200, Slopes, Momentum, Realized Vol) vào tính điểm thực tế; đồng bộ 100% logic tính toán giữa Web Dashboard và GitHub Actions Google Sheets Worker.
- **Thay đổi chính:**
  - **Sửa VIX & Parity Sync:** Đọc an toàn `data.vix?.price ?? data.vix?.val ?? data.vix`. Chuyển `syncGoogleSheet.mjs` sang import trực tiếp `calculateMarketBias` từ `biasEngine.js`, loại bỏ hoàn toàn các biến mock hard-code.
  - **Triệt tiêu MVRV Triple-Count:** Chuyển MVRV thành mỏ neo định giá duy nhất (8%), không cộng dồn thêm điểm từ NUPL (4%) và Supply in Profit (3%). Phân bổ trọng số cho SSR Oscillator (5%), Active Addresses (4%), Mining Cost Floor (4%), và On-chain Network Tx Demand (4%).
  - **Trụ cột 3 (Vĩ mô & Thanh khoản - 20%):** Tích hợp Monetary Pulse (6%), US Net Liquidity `(Walcl - TGA - RRP)` & High-Yield Credit Spread (5%), DXY & US 10Y Yield (4%), S&P500/QQQ Equities Risk Appetite (2%), VIX & 24h High Impact Calendar Event Dampening (3%).
  - **Trụ cột 4 (Vi cấu trúc & Trend Regime - 15%):** Tính toán MA50, MA200, MA50 Slope, 7D/30D/90D Returns và 30D Realized Volatility từ nến daily Binance. Nâng cấp kiểm định chéo Funding Rate âm: nếu đi kèm Spot CVD gom hàng $\rightarrow$ Short Squeeze; nếu đi kèm Spot CVD xả hàng $\rightarrow$ Xác nhận Downtrend thực.
  - **Phân tầng 3 lớp Bias (3-Layer Regime):** Xuất ra và hiển thị trực quan `Valuation Bias` (Rẻ/Đắt), `Trend Bias` (Xu hướng cấu trúc MA), `Macro Liquidity` (Mở rộng/Co hẹp), và `Tactical Bias` (Chiến thuật ngắn hạn) trên cả UI Card và Google Sheets export.
- **Files / areas chạm:** `src/services/biasEngine.js`, `src/services/biasEngine.test.js` (new), `src/components/MarketBiasCard.jsx`, `src/services/googleSheetSync.js`, `scripts/syncGoogleSheet.mjs`, `package.json`, `README.md`.
- **Verify:** `npm test` pass 38/38 unit tests (5 test suites: scanner, move, macro, sheets, bias); `npm run sync:sheets:dry` pass 100% với điểm +49 Bullish; `npm run build` thành công 100% (5.95s).

### [2026-08-23] Tái Cấu Trúc Trọng Số Total Bias Engine (40% Định Chế - 25% On-Chain - 20% Vĩ Mô - 15% Vi Mô) `(FEATURE FAST)`
- **Lane / Mode:** FEATURE FAST & QUANT MODEL
- **Tóm tắt:** Tái cân bằng hệ thống trọng số của Market Bias Engine từ mô hình vi cấu trúc ngắn hạn (40% Micro cũ) sang mô hình theo dấu dòng tiền định chế và định giá chu kỳ bền vững, triệt tiêu hiện tượng nhiễu tín hiệu (data whipsaw/whiplash).
- **Thay đổi chính:**
  - **Dòng tiền Định chế (40%):** Spot ETF 7-Day Net Flow (28%), CME COT Institutional Asset Managers (12%).
  - **Dữ liệu On-Chain & Định giá (25%):** MVRV Ratio (9%), NUPL (4%), SSR (4%), Supply in Profit (3%), Active Addresses (3%), Mining Cost Floor (2%).
  - **Vĩ mô & Môi trường Rủi ro (20%):** Macro Pulse Fed/CPI/Unemployment (14%), VIX Volatility Index (6%).
  - **Vi cấu trúc thị trường (15%):** Spot CVD (4%), Futures CVD (3%), Funding Rate (3%), Open Interest & Price Action (2%), Fear & Greed (2%), Long/Short Ratio (1%).
  - Đồng bộ thứ tự, trọng số, thang đo `fillRatio` và hiển thị trên thẻ `MarketBiasCard.jsx`, `googleSheetSync.js` và `syncGoogleSheet.mjs`.
- **Files / areas chạm:** `src/services/biasEngine.js`, `src/components/MarketBiasCard.jsx`, `src/services/googleSheetSync.js`, `scripts/syncGoogleSheet.mjs`, `README.md`.
- **Verify:** `node --test` pass 32/32 unit tests; `npm run build` thành công 100% (9.27s).

### [2026-08-22] Khôi Phục Ô Nhập Khóa Gemini API Key Trong Modal Cài Đặt `(FEATURE FAST)`
- **Lane / Mode:** FEATURE FAST & UI SETTINGS
- **Tóm tắt:** Bổ sung lại trường nhập khóa `GEMINI API KEY (GOOGLE AI STUDIO)` vào modal Cài đặt hệ thống (`App.jsx`), bảo đảm người dùng có thể cấu hình và lưu trực tiếp key vào `localStorage` phục vụ tính năng AI Decision Lab & AI Prompt Staging.
- **Thay đổi chính:** Thêm `settings-modal-input-group` cho Gemini API key với link lấy key từ Google AI Studio (`aistudio.google.com`) và cập nhật mô tả hướng dẫn.
- **Files / areas chạm:** `src/App.jsx`, `README.md`.
- **Verify:** `npm test` pass 28/28 tests; `npm run build` pass (7.65s).

### [2026-08-21] Tích Hợp Google Sheets Auto-Sync 3 Phiên Qua GitHub Actions & Webhook `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & DATA PIPELINE
- **Tóm tắt:** Xây dựng cơ chế tự động tổng hợp toàn bộ chỉ số định lượng, vĩ mô và phái sinh lên Google Sheets công khai 3 lần/ngày (theo phiên Á, Âu, Mỹ) phục vụ AI phân tích tự động.
- **Thay đổi chính:**
  - **Google Apps Script Webhook (`google-apps-script/Code.gs`):** Tiếp nhận dữ liệu, tự động xóa và ghi đè 5 Tab dữ liệu (`OVERVIEW_BIAS`, `DERIVATIVES_FLOW`, `ETF_ONCHAIN`, `MACRO_CALENDAR`, `AI_PROMPT_SUMMARY`) với giao diện bảng kẻ viền, header màu và tự căn chỉnh độ rộng cột.
  - **Node.js Aggregator (`scripts/syncGoogleSheet.mjs`):** Script cào dữ liệu từ Binance, DefiLlama, Fear & Greed, FairEconomy, tính điểm Bias Engine và hỗ trợ cờ `--dry-run`.
  - **GitHub Actions Cron (`.github/workflows/sync-sheets.yml`):** Tự động kích hoạt vào 08:00 (Á), 14:00 (Âu), 20:00 (Mỹ) hoàn toàn miễn phí trên Cloud mà không cần mở trình duyệt hay ảnh hưởng Vercel.
  - **Client Sync & Settings Modal:** Thêm trường cấu hình Webhook URL trong Settings và nút `SYNC SHEET` trên Header Web App để kích hoạt đồng bộ tức thì.
- **Files / areas chạm:** `scripts/syncGoogleSheet.mjs`, `google-apps-script/Code.gs`, `.github/workflows/sync-sheets.yml`, `src/services/googleSheetSync.js`, `src/services/googleSheetSync.test.js`, `src/App.jsx`, `package.json`, `README.md`.
- **Ảnh hưởng README:** §1 / §2 / §3 / §4.
- **Verify:** `npm run sync:sheets:dry` thành công; `npm test` pass 28/28 tests; `npm run build` thành công 100% (1.68s).

### [2026-08-21] Redesign MOVE TRACKER Thành Decision-Friendly Interface `(UX + RESEARCH SAFETY)`
- **Tóm tắt:** Chuyển MOVE TRACKER từ màn hình research nhiều thuật ngữ thành giao diện giải thích theo thứ tự: hệ thống vừa quan sát gì, ý nghĩa là gì, điều gì không được suy ra và cần theo dõi gì tiếp theo.
- **Decision layer:** Bổ sung các trạng thái mô tả `XUNG LỰC VỪA XUẤT HIỆN`, `XUNG LỰC ĐƯỢC XÁC NHẬN` và `THEO DÕI CHUYỂN REGIME`. `REGIME WATCH` chỉ xuất hiện khi event có dữ liệu đầy đủ, tier `CONFLUENT`, flow `SPOT_CONFIRMED` và cấu trúc 1h đồng thuận; tuyệt đối không dùng outcome hậu sự kiện để tạo trạng thái.
- **Information hierarchy:** Đưa bốn bằng chứng chính lên trước gồm cường độ, nguồn dòng tiền, bối cảnh đa khung và chất lượng dữ liệu. Raw CVD, ATR threshold, OI/Funding/OBI, detection scores và outcome +5m/+15m được thu gọn vào `Xem dữ liệu nghiên cứu và outcome ngắn hạn`.
- **Ngôn ngữ & lịch sử:** Dịch nhãn kỹ thuật thành diễn giải tiếng Việt, làm rõ PUMP/DUMP chỉ là xung lực đã xảy ra, thêm guardrail “không dự báo giá chắc chắn tiếp tục”, và nâng cấp Event Log thành diễn giải tại trigger.
- **Responsive:** Decision brief chuyển từ hai cột sang một cột trên mobile; evidence grid thích nghi 4 → 2 → 1 cột.
- **Verify:** MOVE TRACKER tests pass 16/16; production build pass. Visual QA desktop xác nhận hierarchy mới hiển thị đúng; lint toàn repo vẫn bị chặn bởi 174 lỗi tồn tại sẵn ngoài phạm vi thay đổi.
- **Files / areas chạm:** `src/services/moveTrackerCore.js`, `src/services/moveTrackerCore.test.js`, `src/components/HftRadarTab.jsx`, `src/App.css`, `README.md`.

### [2026-08-16] Nâng Cấp MOVE TRACKER Thành Realtime Detector + Research Log `(FEATURE FULL)`
- **Tóm tắt:** Sửa lỗi runtime `getMoveReports is not defined`, thay persistence 50 event/7 ngày bằng IndexedDB 90 ngày, và tách dữ liệu tại trigger khỏi end/recovery/forward outcome để loại lookahead khỏi research log.
- **Detection integrity:** ATR(14) chuyển sang Binance USD-M Futures 5m, chỉ dùng nến đã đóng, có trạng thái LIVE/STALE/UNAVAILABLE; champion ATR/Fixed tiếp tục tạo event như trước, còn participation và Spot/Futures flow chỉ chạy shadow.
- **Event schema v2:** Ghi đủ score `15/30/60/120s`, trigger snapshot bất biến, end snapshot, outcome `+15s/+30s/+60s/+5m/+15m`, MFE/MAE, data gap, OI/Funding/OBI và context closed-candle `5m/15m/1h`.
- **Nhãn mô tả:** Thay pseudo-causal Whale Push/Stop Hunt/Liquidity Sweep bằng flow labels `SPOT_CONFIRMED/FUTURES_LED/SPOT_LED/MIXED_FLOW/DATA_INCOMPLETE` và outcomes `CONTINUATION/PARTIAL_RETRACE/MEAN_REVERSION`.
- **Research UI:** Bổ sung bảng thống kê hai lớp, sample-size warning `N<30`, event filters và export CSV/JSON; không hiển thị confidence giả xác suất.
- **Verify:** `npm test` pass 19 tests; `npm run build` pass; browser local xác nhận ATR Futures LIVE, research/migration hiển thị và không còn lỗi `getMoveReports`.
- **Files / areas chạm:** `src/services/moveTracker.js`, `src/services/moveTrackerCore.js`, `src/services/moveEventStore.js`, `src/services/atrCalculator.js`, `src/components/HftRadarTab.jsx`, `src/App.css`, tests, `package.json`, `README.md`.

### [2026-08-01] Bổ Sung Chú Thích Trực Quan Cho Volume Bubbles Dưới Chân Biểu Đồ Advanced Chart `(FEATURE FAST)`
- **Lane / Mode:** FEATURE FAST & UI LEGEND
- **Tóm tắt:** Bổ sung dòng chú thích chi tiết cho chỉ báo Volume Bubbles ở phần footer của `AdvancedChart.jsx`, giúp người dùng dễ dàng phân biệt màu sắc Taker Delta (Xanh = Buy, Đỏ = Sell, Vàng = Neutral) và ký hiệu Price Action (Hình thoi = Initiative / Phá vỡ, Hình tròn = Absorption / Hấp thụ).
- **Thay đổi chính:** Cập nhật nội dung thẻ chú thích `hft-empty font-mono` tại chân biểu đồ Advanced Chart.
- **Files / areas chạm:** `src/components/AdvancedChart.jsx`, `README.md`
- **Ảnh hưởng README:** §4 (đã thêm log mới).
- **Verify:** Chú thích hiển thị rõ ràng, màu sắc khớp chính xác với thuật toán vẽ Bubble.

### [2026-08-01] Loại Bỏ Toàn Bộ Mã Nguồn Tín Hiệu Signal Log Theo Yêu Cầu `(CLEANUP)`
- **Lane / Mode:** REFACTOR & CODE CLEANUP
- **Tóm tắt:** Xóa sạch toàn bộ mã nguồn, dịch vụ, component UI và CSS liên quan đến module Signal Log (`SignalLogPanel`, `signalEngine.js`, `signalStore.js`, `hft_signal_log`) theo yêu cầu người dùng để tinh gọn hệ thống và giảm tải overhead.
- **Thay đổi chính:**
  - **Xóa file dịch vụ:** Xóa `src/services/signalEngine.js` và `src/services/signalStore.js`.
  - **Dọn dẹp HftRadarTab & MoveTracker:** Gỡ bỏ component `SignalLogPanel`, các state/effect phát hiện tín hiệu định kỳ trong `HftRadarTab.jsx`, và bỏ gọi `addSignal` trong `moveTracker.js`.
  - **Dọn dẹp Context & CSS:** Xóa key `hft_signal_log` khỏi `ModuleVisibilityContext.jsx` và toàn bộ block CSS `.signal-log-*` khỏi `App.css`.
- **Files / areas chạm:** `src/context/ModuleVisibilityContext.jsx`, `src/services/moveTracker.js`, `src/components/HftRadarTab.jsx`, `src/App.css`, `src/services/signalEngine.js` (deleted), `src/services/signalStore.js` (deleted), `README.md`
- **Verify:** `npm run build` thành công 100% (4.52s, 0 errors).

### [2026-08-01] Xây Dựng Lại Thuật Toán Phân Tích Volume Bubble Nâng Cao (Robust Z-Score & Price Impact) `(FEATURE FULL)`
- **Lane / Mode:** FEATURE FULL & VOLUME ANOMALY
- **Tóm tắt:** Nâng cấp toàn diện bộ lọc Volume Bubble trên Advanced Chart. Thay thế thuật toán Standard Deviation cũ bằng Robust Z-Score (Rolling Median & MAD) để hạn chế nhiễu từ các đuôi dài của Volume. Đưa vào đánh giá Price Impact (Initiative vs Absorption) thông qua hệ số Displacement so với ATR. Đồng thời tính toán delta bằng Taker Volume để xác định chính xác phe Mua/Bán chủ động.
- **Thay đổi chính:**
  - **Data Layer (api.js & WS):** Cập nhật `getBTCKlines` và WebSocket stream để lấy thêm `quoteVolume`, `takerBuyQuoteVolume` và trạng thái đóng nến `isClosed`.
  - **Thuật toán Volume (AdvancedChart.jsx):** Chuyển tính toán Z-Score sang dùng log của Quote Volume. Tính Median và Median Absolute Deviation (MAD) trên cửa sổ 60 nến gần nhất (chỉ dùng nến đã đóng). Phân tích NMS (Non-Maximum Suppression) loại bỏ bubble ảo liên tiếp.
  - **Giao diện Bubble Mới:** Render bán kính bubble mượt mà hơn. Đổi màu linh hoạt theo Taker Volume Delta (Xanh = Buy, Đỏ = Sell, Vàng = Neutral). Ký hiệu Hình thoi cho Initiative (phá vỡ giá) và Hình tròn cho Absorption (hấp thụ).
- **Files / areas chạm:** `src/services/api.js`, `src/components/AdvancedChart.jsx`, `README.md`
- **Ảnh hưởng README:** §1, §3, §4 (đã thêm log mới).
- **Verify:** Cập nhật thành công, logic tính toán không báo lỗi, bubble chỉ hiển thị tại những nến đã đóng.

### [2026-07-31] Chuyển Đổi Chỉ Báo BTC SSR Sang Mô Hình Chuẩn Glassnode SSR Oscillator (Z-Score) `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & ON-CHAIN MODELING
- **Tóm tắt:** Loại bỏ mô hình Fair Price tự chế không có cơ sở lý thuyết; chuyển đổi chỉ báo BTC SSR thành mô hình chuẩn Glassnode SSR Oscillator dựa trên Z-Score (SMA200 & ±2σ Bollinger Bands). Đồng thời đồng bộ dữ liệu vốn hóa stablecoin từ DefiLlama cho cả SSR realtime và SSR MA.
- **Thay đổi chính:**
  - **Tính Toán Z-Score Dynamic (`api.js`):** Mở rộng `getSsrMovingAverageData` truy vấn 200 ngày dữ liệu klines Binance & DefiLlama stablecoin aggregate, tính toán SMA200, StdDev và Z-Score.
  - **Redesign UI MetricCard (`App.jsx`):** Bỏ hiển thị M1/M2 Fair Price (Est $xxxk). Thay thế bằng SSR realtime, SMA200 và Z-Score với phân vùng màu sắc trực quan (Mua mạnh / Vùng mua / Rủi ro / Bán mạnh).
  - **Cập Nhật Tooltip & Backtest (`Tooltip.jsx` & Walkthrough):** Cập nhật mô tả giải thích thuật toán Z-Score Oscillator. Thực hiện backtest 1000 ngày quá khứ xác nhận tín hiệu đảo chiều chính xác tại các mốc đáy $53k và đỉnh $101k.
- **Files / areas chạm:** `src/services/api.js`, `src/App.jsx`, `src/components/Tooltip.jsx`, `README.md`
- **Ảnh hưởng README:** §1, §3, §4 (đã thêm log mới).
- **Verify:** `npm run build` pass (1.42s); backtest lịch sử cho tín hiệu Z-Score khớp chính xác với biến động đỉnh/đáy của BTC.

### [2026-07-30] Bổ Sung Tính Năng Tùy Chọn Timeframe M1 & Volume Bubble Dành Cho Advanced Chart `(FEATURE)`
- **Lane / Mode:** FEATURE FULL & VOLUME ANOMALY TRACKING
- **Tóm tắt:** Nâng cấp biểu đồ AdvancedChart hỗ trợ chuyển đổi linh hoạt các Timeframe (`1m`, `5m`, `15m`, `30m`, `1h`, `4h`). Đồng thời xây dựng lớp `VolumeBubblePrimitive` vẽ trực tiếp bong bóng tại các nến có Volume đột biến (lớn hơn 2x so với trung bình 20 phiên), mã hóa màu xanh/đỏ mượt mà để dễ dàng tracking dòng tiền cá mập.
- **Thay đổi chính:**
  - **Custom Canvas Primitive:** Phát triển `VolumeBubblePrimitive` lồng ghép ngay trong `lightweight-charts` giúp đánh dấu Volume Anomaly.
  - **Dynamic Timeframe & Realtime Data:** Điều chỉnh tự động API REST & WebSocket stream khớp với Khung thời gian do người dùng chọn trên UI (`1m` -> `4h`).
- **Files / areas chạm:** `src/components/AdvancedChart.jsx`, `README.md`
- **Ảnh hưởng README:** §1, §2, §4 (đã thêm log mới).
- **Verify:** Chạy build thành công; tùy chọn Timeframe và nút "Vol Bubbles" hoạt động chính xác.

### [2026-07-29] Đồng Bộ Cụm Footprint Nodes & TỔNG VOL Theo Nút Chọn Khung Thời Gian (1H, 24H, 7D, 30D) `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & FOOTPRINT TIMEFRAME SYNC
- **Tóm tắt:** Nâng cấp bảng **CỤM FOOTPRINT NODES** và **TỔNG VOL** đồng bộ 100% theo nút chọn khung thời gian (`1H`, `24H`, `7D`, `30D`). Khi chọn `1H`, `24H`, `7D` hay `30D`, Footprint Nodes và Tổng Volume tự động truy vấn và tính toán đúng theo khoảng thời gian tương ứng.
- **Thay đổi chính:**
  - **Hàm Dynamic Footprint Timeframe (`api.js`):** Xây dựng `getFootprintNodesForTimeframe(symbol, market, timeframe)` điều chỉnh linh hoạt nến klines (`1m`, `1h`, `4h`) và giới hạn limit theo từng khung (`1H`, `24H`, `7D`, `30D`).
  - **Auto Fetch & Render (`HftRadarTab.jsx`):** Thêm `useEffect` tự động tải lại Footprint Nodes khi thay đổi `cvdTf` hoặc `marketMode`. Cập nhật `TỔNG VOL (1H/24H/7D/30D)` và tiêu đề bảng đồng bộ 100%.
- **Files / areas chạm:** `src/services/api.js`, `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (1.82s); `TỔNG VOL` và cụm Footprint Nodes thay đổi chính xác theo từng nút timeframe `1H`, `24H`, `7D`, `30D`.

### [2026-07-29] Tự Động Tái Tạo Footprint Nodes Lịch Sử (1000 Phút ~ 16.6 Giờ) Cho Cả Spot & Futures `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & FOOTPRINT HYDRATION
- **Tóm tắt:** Giải quyết triệt để vấn đề mất dữ liệu Footprint Nodes khi đóng tab hoặc mới mở trang Web: Tự động tải và gộp 1000 nến 1 phút gần nhất (~16.6 giờ) từ Binance REST API cho cả 2 thị trường **Spot** và **Futures**, tái tạo ngay lập tức bảng Footprint Vùng giá đầy đủ 100% không phải chờ WebSocket tích lũy từ 0.
- **Thay đổi chính:**
  - **Hàm Reconstruct Footprint Nodes (`api.js`):** Xây dựng `getHistoricalFootprintNodes` truy vấn 1000 nến 1m (`/klines`), gộp Taker Buy / Taker Sell vào các nấc giá (Price Bins).
  - **Tự Động Nạp Khi Khởi Động (`websocket.js`):** Trong `useCVDStream()`, nạp song song dữ liệu Footprint 1000m cho cả Spot và Futures ngay khi mount, sau đó nối tiếp luồng khớp lệnh WebSocket realtime.
- **Files / areas chạm:** `src/services/api.js`, `src/services/websocket.js`, `README.md`
- **Verify:** `npm run build` pass (1.66s); mở trang hoặc đóng tab F5 lại lập tức có đầy đủ bảng Footprint Nodes 16.6h cho cả Spot & Futures.

### [2026-07-29] Đồng Bộ Volume Ratio Động Theo Nút Chọn Khung Thời Gian (1H, 24H, 7D, 30D) `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & TIMEFRAME SYNC
- **Tóm tắt:** Nâng cấp **Volume Ratio** (Thanh tỷ lệ % Buy/Sell Volume) đồng bộ 100% theo nút chọn khung thời gian (`1H`, `24H`, `7D`, `30D`), đồng thời làm rõ ranh giới hiển thị giữa Volume Ratio tích lũy theo khung và Footprint Gap Nodes tích lũy theo phiên Realtime.
- **Thay đổi chính:**
  - **Bổ Sung Taker Volumes Cho REST API (`api.js`):** Trả về `buyVol` và `sellVol` trong `getHistoricalCVD` và `getIntradayCVD` từ Binance klines (`takerBuyQuoteVolume` vs `quoteVolume`).
  - **Tính Toán Volume Ratio Động Theo Khung (`HftRadarTab.jsx`):** Khi chọn `24H`, `7D` hay `30D`, `Volume Ratio` tự động tính tổng Volume Mua/Bán ròng trong toàn bộ khoảng thời gian đó thay vì chỉ tính riêng cho phiên 1H.
  - **Ghi Nhãn Rõ Ràng (`HftRadarTab.jsx`):** Đổi nhãn `Volume Ratio (FUTURES/SPOT - 1H/24H/7D/30D)` và `FOOTPRINT GAP (REALTIME)` kèm Tooltip giải thích trực quan.
- **Files / areas chạm:** `src/services/api.js`, `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (2.37s); Volume Ratio tự động tính toán chính xác theo đúng khung thời gian đã chọn.

### [2026-08-23] Gộp CVD FUTURES & SPOT Thành Một View Song Song `(REFACTOR)`
- **Lane / Mode:** REFACTOR & UX MERGE
- **Tóm tắt:** Loại bỏ bộ tab chuyển đổi `FUTURES`/`SPOT` trong panel **CVD & Order Flow**, gộp thành một view duy nhất hiển thị song song cả hai thị trường để tiện đối chiếu, so sánh phân kỳ và đánh giá xu hướng dòng tiền.
- **Thay đổi chính:**
  - **Biểu Đồ 2 Đường CVD (`HftRadarTab.jsx`):** Chart hiển thị đồng thời đường `FUTURES` (tím `#a78bfa`) và `SPOT` (xanh `#34d399`) trên cùng trục thời gian; tooltip hiển thị giá trị cả hai thị trường kèm giá BTC.
  - **Hero Dual Values (`HftRadarTab.jsx`):** Hiển thị song song `CVD RÒNG FUTURES` và `CVD RÒNG SPOT` cho cùng khung thời gian.
  - **Dual Volume Gauges (`HftRadarTab.jsx`):** Hai thanh Volume Ratio Buy/Sell độc lập (Futures & Spot) xếp dọc để so sánh áp lực mua/bán hai thị trường.
  - **Dual Footprint Tables (`HftRadarTab.jsx`):** Trích xuất component `FootprintSection`, render hai bảng Footprint Nodes (FUTURES & SPOT) dùng chung slider `FOOTPRINT GAP`; fetch nodes + completed-hour CVD song song qua `Promise.all` cho cả hai market.
  - **Hook `useMarketCvdSeries` + `useSessionDelta` (`HftRadarTab.jsx`):** Tái cấu trúc logic series CVD / delta realtime / displayVol thành hook dùng chung, chạy độc lập cho từng thị trường; xóa state `marketMode` và localStorage key `hft_cvd_market`.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (10.33s); panel hiển thị đồng thời CVD Futures & Spot trên cùng biểu đồ.

### [2026-08-23] Trục Y Kép Cho Biểu Đồ CVD & Tooltip Gộp 2 Thị Trường `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & CHART UX
- **Tóm tắt:** Biểu đồ CVD chuyển sang trục Y kép: trục trái (tím) là quy mô CVD **Futures**, trục phải (xanh) là quy mô CVD **Spot** — mỗi thị trường có thang đo riêng vì chênh lệch lớn về volume. Tooltip gộp chung hiển thị đồng thời giá trị cả hai thị trường khi hover vào bất kỳ điểm nào.
- **Thay đổi chính:**
  - **Dual Y-Axes (`HftRadarTab.jsx`):** Thêm scale `y1` position right cho SPOT (`drawOnChartArea: false`), tick màu đồng bộ màu đường line tương ứng; axis tự ẩn khi market không có dữ liệu.
  - **Merged Tooltip (`HftRadarTab.jsx`):` Đặt `interaction/tooltip mode: 'index'` để một lần hover hiện cả FUTURES + SPOT kèm giá BTC.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (3.63s); hover 1 điểm hiện tooltip gộp cả hai thị trường, hai trục Y có thang độc lập.

### [2026-09-26] Sửa Lỗi Menu Ẩn/Hiện Module ADVANCED PRICE ACTION: POC, WALLS & LIQUIDATIONS `(FIX)`
- **Lane / Mode:** FIX & UI POLISH
- **Tóm tắt:** Sửa lỗi nút ba chấm (`ModuleMenu`) trên panel **ADVANCED PRICE ACTION: POC, WALLS & LIQUIDATIONS** khi click không hiện nút "Ẩn module hiển thị" do bị kẹt và cắt bởi CSS `overflow-x: auto` bên trong toolbar. Tách `ModuleMenu` ra ngoài thanh công cụ cuộn ngang, tăng `z-index` cho dropdown, đồng thời hỗ trợ hiển thị độc lập `TargetLiquidityPanel` nếu người dùng chỉ ẩn biểu đồ AdvancedChart.
- **Thay đổi chính:**
  - **Tách Menu khỏi Toolbar Cuộn Ngang (`AdvancedChart.jsx` & `App.css`):** Đưa `<ModuleMenu>` ra ngoài `.advanced-chart-toolbar` vào vùng `.advanced-chart-header-actions`, loại bỏ hoàn toàn hiện tượng dropdown bị clipping hoặc tràn ẩn.
  - **Tăng Z-Index Dropdown (`ModuleMenu.jsx`):** Nâng `zIndex: 100` cho `.module-dropdown-menu` đảm bảo nổi trên canvas biểu đồ và mọi overlay layers.
  - **Xử Lý Hiển Thị Độc Lập Target Liquidity (`HftRadarTab.jsx`):** Khi ẩn `hft_heatmap`, component `TargetLiquidityPanel` (nếu chưa ẩn) tự động chuyển sang chế độ độc lập (`isNested={false}`) thay vì bị mất theo `AdvancedChart`.
  - **Chuẩn Hóa Nhãn Module (`modulesConfig.js`):** Cập nhật nhãn `hft_advanced_chart` và `hft_heatmap` thành *Advanced Price Action: POC, Walls & Liquidations*.
- **Files / areas chạm:** `src/components/AdvancedChart.jsx`, `src/components/HftRadarTab.jsx`, `src/components/ModuleMenu.jsx`, `src/config/modulesConfig.js`, `src/App.css`, `README.md`
- **Verify:** `npm test` pass; `npm run build` pass (0 errors); click nút 3 chấm hiển thị trọn vẹn menu ẩn và ẩn/hiện chính xác.

### [2026-08-23] Nâng Cấp ADVANCED PRICE ACTION: Info Chip, Wall Aging, Alert & Crosshair Sync `(FEATURE)`
- **Lane / Mode:** FEATURE UX/UI + WALL INTELLIGENCE
- **Tóm tắt:** Gói nâng cấp lớn cho panel **Advanced Price Action**: (UX) info chip POC/VAH/VAL kèm % distance + trạng thái Value Area, axis label cho POC & wall mạnh nhất, hover tooltip chi tiết từng price line, wall aging theo thời gian tồn tại, gom toolbar thành nhóm [Nav] | [Overlays ▾] | 🔔 Alert | TF, alert khi giá chạm mốc; (Tính năng) phát hiện wall bị **EATEN/PULLED** kèm event feed, đồng bộ crosshair AdvancedChart → CVD Panel.
- **Thay đổi chính:**
  - **Info Chip Overlay (`AdvancedChart.jsx`):** Badge `POC/VAH/VAL + %distance` ở góc trái chart, tự đổi màu + hiển thị `IN VA / ABOVE VA / BELOW VA` theo vị trí giá realtime.
  - **Hover Highlight & Tooltip (`AdvancedChart.jsx`):** Crosshair detect price line gần nhất trong bán kính 6px → tooltip nổi (giá, USD, số lệnh, tuổi wall, cảnh báo ăn mòn); registry tách `staticLinesRef` (POC/LIQ) và `wallRegRef` (walls).
  - **Wall Aging (`AdvancedChart.jsx`):** Wall mới (<45s) mờ + icon 🆕, wall ≥5 phút đậm + lineWidth 2 + icon ⏳ + số phút trên title; axis label bật cho wall có USD lớn nhất.
  - **Wall Lifecycle Detection (`AdvancedChart.jsx`):** Track lịch sử wall qua `wallHistoryRef` — USD giảm >50% → event `EATEN`, mất khỏi top list ≥4s → `PULLED`, xuất hiện mới → `NEW`; hiển thị **WALL EVENTS feed** co giãn được dưới chart.
  - **Price Alert (`AdvancedChart.jsx`):** Toggle 🔔 (persist localStorage) — giá chạm POC/Wall/Liq trong biên 0.15% → toast góc phải chart, cooldown 2 phút mỗi mốc chống spam.
  - **Toolbar Regroup (`AdvancedChart.jsx`):** Chia nhóm Navigation (OFF/Latest/Auto), dropdown Overlays (Walls/Liq/Vol/TPO/Wall W), Alert, TF.
  - **Crosshair Sync (`services/crosshairSync.js`, `HftRadarTab.jsx`):** Service pub/sub nhẹ — hover nến trên AdvancedChart phát `{timeMs}`; CVD Panel tìm điểm gần nhất, vẽ đường dọc vàng (plugin `cvdSync`) + chip `⌖ time · F $ · S $` hiển thị CVD Futures/Spot tại đúng thời điểm đó để đối chiếu phản ứng giá vs dòng tiền.
- **Files / areas chạm:** `src/components/AdvancedChart.jsx`, `src/components/HftRadarTab.jsx`, `src/services/crosshairSync.js` (mới), `README.md`
- **Verify:** `npm run build` pass (2.38s); chip VA cập nhật realtime, hover line hiện tooltip, wall events log NEW/EATEN/PULLED, crosshair chart sync sang CVD panel.

### [2026-07-29] Hiển Thị Thanh Tổng Volume Footprint & Trạng Thái Chờ Realtime Cho Tab SPOT/FUTURES `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & UI ENHANCEMENT
- **Tóm tắt:** Bổ sung thanh Header hiển thị tổng khối lượng tích lũy `TỔNG VOL: $...` ngay trên bảng Footprint Nodes kèm nhãn phân biệt thị trường rõ ràng (`BIN-F PROXY` vs `BIN-S PROXY`), giúp người dùng thấy ngay sự khác biệt về quy mô giao dịch giữa Spot và Futures.
- **Thay đổi chính:**
  - **Thanh Summary Header Footprint (`HftRadarTab.jsx`):** Tính toán và hiển thị `totalClusterVol` trực tiếp trên đầu bảng Footprint, đổi màu tím cho Futures và xanh lam cho Spot.
  - **Trạng Thái Chờ Tích Lũy Lệnh Realtime (`HftRadarTab.jsx`):** Thêm khung thông báo fallback khi thị trường vừa khởi tạo chưa có lệnh khớp để tránh trải nghiệm giao diện trống.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (1.65s); hiển thị tổng Volume rõ ràng giữa Futures và Spot.

### [2026-07-29] Phân Tách Footprint Nodes Theo Thị Trường & Bổ Sung Tooltip Giải Thích `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & TOOLTIPS
- **Tóm tắt:** Nâng cấp Volume Ratio và bảng Footprint Volume Nodes phân tách độc lập theo từng thị trường (`FUTURES` vs `SPOT`), đồng thời bổ sung bộ Tooltips giải thích chi tiết ý nghĩa tài chính và công thức của từng chỉ số.
- **Thay đổi chính:**
  - **Tách Luồng Footprint Nodes (`websocket.js`):** Quản lý 2 bộ đếm nấc giá `volNodesFutures` và `volNodesSpot` riêng biệt từ WebSocket stream.
  - **Đồng Bộ Volume Ratio & Nodes (`HftRadarTab.jsx`):** Cập nhật `activeBuyVolume`, `activeSellVolume` và `activeVolNodes` tự động chuyển đổi theo tab `FUTURES`/`SPOT`.
  - **Bổ Sung Tooltips Giải Thích (`HftRadarTab.jsx`):** Thêm chú thích chi tiết cho `Volume Ratio (Realtime)`, `FOOTPRINT GAP (NODE)`, `BUY VOL`, `SELL VOL` và `DELTA` theo ngữ cảnh thị trường.
- **Files / areas chạm:** `src/services/websocket.js`, `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (5.19s); Footprint Nodes & Volume Ratio tự động đổi theo tab SPOT/FUTURES kèm Tooltip rõ ràng.

### [2026-07-29] Sửa Lỗi Truyền Props Spot CVD & Đồng Bộ Style Tabs FUTURES/SPOT `(FIX)`
- **Lane / Mode:** FIX & DESIGN MATCH
- **Tóm tắt:** Sửa lỗi thiếu truyền props `spotStream` và các mảng lịch sử Spot (`cvd24hSpot`, `cvd7dSpot`, `cvd30dSpot`) xuống `MemoCVDPanel` làm cho tab Spot bị đứng dữ liệu, đồng thời đồng bộ 100% style tab FUTURES/SPOT với các nút Timeframe (`1H`, `24H`, `7D`, `30D`).
- **Thay đổi chính:**
  - **Sửa Lỗi Props Propagation (`HftRadarTab.jsx`):** Khai báo và truyền đầy đủ `futuresStream`, `spotStream`, `cvdHistory24hSpot`, `cvdHistory7dSpot`, `cvdHistory30dSpot` từ `HftRadarTab` xuống `<MemoCVDPanel>`.
  - **Đồng Bộ Visual Style Tab (`HftRadarTab.jsx`):** Loại bỏ inline style đè lệch kích thước, áp dụng chuẩn CSS class `.etf-timeframe-toggle .toggle-btn` giúp tab FUTURES/SPOT match hoàn hảo 100% với khung Timeframe kế bên.
- **Files / areas chạm:** `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (1.59s); tab Spot hiển thị dữ liệu khác biệt chính xác so với Futures, style tab khớp 100%.

### [2026-07-29] Thiết kế Dual-Market CVD Selector (FUTURES vs SPOT) chuẩn Hallmark UI `(FEATURE)`
- **Lane / Mode:** FEATURE FAST & DESIGN
- **Tóm tắt:** Bổ sung tính năng phân tách và chuyển đổi tức thì giữa 2 thị trường CVD: **FUTURES (Phái sinh)** vs **SPOT (Cơ sở)**. Áp dụng chuẩn thiết kế Minimalist / Hallmark UI với bộ Segmented Control Tabs, Badge linh hoạt (`BIN-F PROXY` vs `BIN-S PROXY`) và lưu vết lựa chọn vào `localStorage`.
- **Thay đổi chính:**
  - **Hỗ trợ Dual WebSocket Stream (`websocket.js`):** `useCVDStream` khởi tạo song song 2 luồng kết nối WebSocket (Futures `fstream.binance.com` & Spot `stream.binance.com`) và quản lý bộ đếm volume rồng độc lập.
  - **Thêm tham số Market cho REST API (`api.js`):** Mở rộng `getDailyCVD`, `getHistoricalCVD`, `getIntradayCVD` hỗ trợ tham số `market` ('futures' | 'spot').
  - **Quản lý State Dual-Market (`App.jsx`):** Nạp dữ liệu lịch sử cho cả Spot (`cvd24hSpot`, `cvd7dSpot`, `cvd30dSpot`) và Futures, truyền trực tiếp vào `HftRadarTab`.
  - **Redesign UI Tab Dual-Market (`HftRadarTab.jsx`):** Thêm bộ nút chuyển đổi `FUTURES` vs `SPOT` chuẩn thiết kế Hallmark UI, tự động chuyển màu badge và dữ liệu biểu đồ realtime 0ms delay.
- **Files / areas chạm:** `src/services/api.js`, `src/services/websocket.js`, `src/App.jsx`, `src/components/HftRadarTab.jsx`, `README.md`
- **Verify:** `npm run build` pass (1.31s); hiển thị chính xác CVD Futures vs Spot riêng biệt.

### [2026-07-29] Đồng bộ nguồn API Binance Futures cho CVD REST Endpoints `(FIX)`
- **Lane / Mode:** FEATURE FAST
- **Tóm tắt:** Sửa triệt để lỗi lệch quy mô volume CVD giữa WebSocket 1H (Futures `fstream.binance.com`) và REST API 24h/7d/30d (dùng nhầm Spot `api.binance.com`). Chuyển toàn bộ REST endpoints CVD sang Binance Futures API (`fapi.binance.com`) và cập nhật cache keys.
- **Thay đổi chính:**
  - **Sửa Nguồn REST Endpoint (`api.js`):** Chuyển `getDailyCVD`, `getHistoricalCVD`, `getIntradayCVD`, `getWhaleKlinesFlow` từ `api.binance.com/api/v3/klines` (Spot) sang `fapi.binance.com/fapi/v1/klines` (Binance Futures).
  - **Làm mới Cache Keys (`App.jsx`):** Nâng cấp cache keys (`cvdHistory24h_v3`, `cvdHistory7d_v2`, `cvdHistory30d_v2`) để xóa bỏ cache Spot cũ và nạp lại dữ liệu Binance Futures chính xác.
- **Files / areas chạm:** `src/services/api.js`, `src/App.jsx`, `README.md`
- **Verify:** `npm run build` pass (6.06s); dữ liệu CVD 1h và 24h đồng nhất 100% trên cùng Binance Futures proxy market.

### [2026-07-28] Sửa Lỗi Logic Orderbook Chart, Persistence Move Tracker & ReferenceErrors `(FIX & FULL)`
- **Lane / Mode:** FIX & PERSISTENCE
- **Tóm tắt:** Sửa lỗi ranh giới tường Buy/Sell Limit đè sai vị trí trên biểu đồ, khôi phục log Pump & Dump Move Tracker 100% không mất khi F5, và khắc phục các lỗi ReferenceError biến chưa khai báo.
- **Thay đổi chính:**
  - **Sửa Logic Orderbook Chart Boundaries (`AdvancedChart.jsx`):** Siết chặt quy tắc lọc tường cá mập: Tường Mua Limit (Bid) bắt buộc `< currentPrice`, Tường Bán Limit (Ask) bắt buộc `> currentPrice`. Cắt ranh giới tọa độ Y trên Canvas Primitive (`HeatmapWallPrimitive`) ngăn chặn hiện tượng vạch nến đè sang vùng giá đối diện.
  - **Khôi phục Log Move Tracker khi F5 (`moveTracker.js`):** Bổ sung lớp nạp dữ liệu đồng bộ 0ms (`localStorage` key `hft_move_history_v1`) ngay khi module load, kết hợp gộp và loại bỏ trùng lặp với IndexedDB (`signalStore.js`), giúp toàn bộ log Pump & Dump được bảo toàn tuyệt đối sau F5.
  - **Sửa Lỗi ReferenceError (`moveTracker.js` & `signalStore.js`):** Khai báo chính xác các biến `lastMoveEndTime` và `dbInstance` ở module scope, đảm bảo ứng dụng đạt độ ổn định 100% trong Strict Mode.
- **Files / areas chạm:** `src/components/AdvancedChart.jsx`, `src/services/moveTracker.js`, `src/services/signalStore.js`, `README.md`
- **Verify:** `npm run build` pass (2.04s, 0 errors); git pushed.

### [2026-07-28] Tải & Xây dựng Lịch Kinh Tế Vĩ Mô 7 Ngày & Redesign Market Bias Minimalist `(FULL)`
- **Lane / Mode:** FEATURE FULL & STYLING
- **Tóm tắt:** Xây dựng mới Lịch kinh tế vĩ mô 7 ngày trong tuần trên Dashboard, tái thiết kế Market Bias Engine chuẩn Minimalist-UI, tối ưu persistence Signal Log và tương thích hoàn hảo Light/Dark Theme.
- **Files / areas chạm:** `src/components/EconomicCalendarPanel.jsx`, `src/services/economicCalendarService.js`, `src/components/MarketBiasCard.jsx`, `src/services/biasEngine.js`, `src/components/DashboardTab.jsx`, `README.md`

### [2026-07-16] Sửa CPI index bị dùng nhầm thành lạm phát YoY `(FIX)`
- **Lane / Mode:** FIX
- **Tóm tắt:** Sửa lỗi `CPIAUCSL = 332.57` (index 1982–1984=100) bị gắn `%` và trừ trực tiếp khỏi Fed Funds.
- **Files / areas chạm:** `src/services/api.js`, `src/App.jsx`, `src/components/SummaryTab.jsx`, `src/components/DashboardTab.jsx`, `README.md`

---

- [x] Gộp module `TargetLiquidityPanel` vào bên trong 100% diện tích của `AdvancedChart`.
- [x] Mở rộng `OrderBookPanel` (OBI) và đưa `WhaleTradesPanel` lên cùng một hàng lưới.
- [x] Tích hợp tính năng Volume Footprint (Nodes) cho thẻ CVD & Order Flow, kèm thanh trượt chọn mức Gap ($10-$1000).
- [x] Tích hợp tính năng TPO Profile (Time Price Opportunity) vào Advanced Chart với cấu hình 30 phút.
- [x] Rà soát và tái cấu trúc Data Layer (WebSocket): Xây dựng cơ chế **Persistence Storage** cho dữ liệu Footprint Nodes, CVD History và Whale Trades.
- [x] Xây dựng Lịch kinh tế vĩ mô 7 ngày trong tuần trên Dashboard (`EconomicCalendarPanel.jsx`).
- [x] Redesign Market Bias Engine chuẩn Minimalist-UI với thanh Spectrum Gauge và 4 bento pillar cards.
- [x] Sửa lỗi ranh giới Orderbook Limit Walls đè sai vị trí trên Advanced Chart.
- [x] Tối ưu Persistence 0ms cho Pump & Dump Move Tracker log chống mất khi F5.

## 5. Các Task chưa làm (Pending/TODO Tasks)
- [ ] Code-split bundle JS (>500kB warning sau build)
- [ ] (Tuỳ chọn) Pause/giảm poll HFT orderbook khi tab ẩn (`document.visibilityState`)
- [ ] Tách multi-exchange raw-trade collector sang backend 24/7 để backfill sâu hơn giới hạn REST và chia sẻ ledger giữa thiết bị.

---
*Ghi chú: Mọi update từ nay về sau bắt buộc phải ghi log lại vào file này.*
