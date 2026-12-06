# Gợi Ý Tính Năng Mới — Roadmap Bổ Sung

> Ngày lập: 2026-10-26
> Bối cảnh: Hệ thống đã mạnh về thu thập & hiển thị số liệu (21+ module, CVD ledger bất biến, scanner snapshot, Sheets sync 3 phiên). Ba khoảng trống lớn nhất về mặt sản phẩm:
> 1. **Thụ động** — phải mở app mới biết điều gì xảy ra, chưa có alert/push.
> 2. **Chưa kiểm chứng edge** — chưa có chỗ nào đo tín hiệu nào thực sự có giá trị dự báo.
> 3. **Thiếu vài nguồn dữ liệu free quan trọng** (liquidation thực, options ETH, funding đa sàn).
>
> Mọi gợi ý dưới đây tận dụng hạ tầng sẵn có: GitHub Actions, Google Apps Script webhook, IndexedDB, tiered sync (HOT/WARM/COLD), openrouter AI.

---

## Nhóm 1 — Biến dashboard thụ động thành chủ động (ưu tiên làm đầu tiên)

### 1. Alert Center + Push (Telegram / Discord / Web Notification) ⭐
- **Giá trị:** cao nhất; không cần nguồn dữ liệu mới.
- **Nội dung:** lớp luật cảnh báo chạy trên các tín hiệu sẵn có:
  - Funding cực trị
  - ΔOI spike
  - Giá chạm Max Pain / Call Wall / Put Wall
  - Scanner rank nhảy vào top 10
- **Kiến trúc:** một GitHub Actions job định kỳ dùng dữ liệu chỉ báo hiện có để gửi qua Telegram Bot.

### 2. PWA (cài làm app trên điện thoại)
- **Giá trị:** mobile đã responsive tốt (đã test 390px); chỉ thiếu manifest + service worker.
- **Nội dung:** cài lên home screen, chạy offline khi mất mạng, và là nền tảng nhận **push notification** từ Alert Center khi tab đóng.

---

## Nhóm 2 — Kiểm chứng "edge" (đúng tinh thần định lượng của dự án)

### 3. Signal Scoreboard — Backtest tự động các tín hiệu hiện có ⭐
- **Giá trị:** trả lời câu hỏi app chưa trả lời được: *"Capital Flow = IN + Spot Confluence trong 90 ngày qua → giá thường đi tiếp bao nhiêu % sau 24h?"*
- **Nội dung:** thống kê hit-rate / median forward return cho từng tín hiệu:
  - Capital Flow classification (IN/OUT + Spot Alignment)
  - Scanner rank (từ snapshot đã lưu trên nhánh `codex/scanner-data`)
- **Nguồn dữ liệu:** đối chiếu với klines Binance đã fetch sẵn; tuân thủ nguyên tắc **no-look-ahead** hiện có.

---

## Nhóm 3 — Dữ liệu mới, effort thấp

### 5. Liquidation feed THỰC (stream `btcusdt@forceOrder`) ⭐
- **Nội dung:** Binance WebSocket `forceOrder` cung cấp lệnh thanh lý để tổng hợp theo cửa sổ 5 phút và 1 giờ.

### 6. ETH Options Regime
- **Hiện trạng:** `deribitOptionsService` viết cho `currency=BTC`.
- **Nội dung:** thêm `currency=ETH` → có ngay GEX / Max Pain / Call-Put Walls cho ETH, gần như không viết thuật toán mới.

### 7. Funding & Basis đa sàn
- **Hiện trạng:** funding chỉ từ Binance markPrice; OBI đã đa sàn (Binance/Bybit/OKX/Bitget).
- **Nội dung:** thêm funding REST của Bybit/OKX/Bitget → funding spread + crowding cực trị (tín hiệu squeeze tốt).

### 8. Correlation Matrix đa tài sản
- **Nội dung:** BTC/ETH/SOL vs SPX / DXY / Vàng / 10Y, rolling 30d / 90d.
- **Hiện trạng:** dữ liệu Yahoo/FRED đã nằm trong tiered sync; chỉ thiếu bảng ma trận hiển thị.

---

## Nhóm 4 — AI & cá nhân hóa

### 9. AI Chat hỏi-đáp trên dữ liệu thật
- **Hiện trạng:** openrouter đã tích hợp (3 personas trong AI Decision Lab).
- **Nội dung:** cho AI ngữ cảnh từ snapshot hiện tại và Google Sheets để trả lời câu hỏi như *"Funding và OI hôm nay thay đổi thế nào?"* kèm nguồn dữ liệu.

### 10. Watchlist cá nhân
- **Nội dung:** chọn subset coin từ Scanner, theo dõi delta rank/score riêng; gắn với Alert Center (mục 1).

---

## Đề xuất lộ trình

**Bắt đầu với combo: Alert Center (1) + Signal Scoreboard (3)** — giải quyết đúng hai điểm yếu lớn nhất (thụ động, chưa kiểm chứng), không thêm nguồn dữ liệu mới.

**Cái "ăn liền" rẻ tiền:** forceOrder liquidation (5) + ETH Options (6) — làm trong một buổi là ra.
