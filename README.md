# Dịch Tiếng Nhật Nhanh (Japanese Flash Translator)

Ứng dụng desktop Electron: bôi đen văn bản tiếng Nhật ở bất kỳ đâu, sao chép (Ctrl+C),
nhấn **Alt+Q**, một popup nhỏ hiện ngay cạnh con trỏ chuột với bản dịch tiếng Việt.

## Cài đặt

```bash
cd japanese-flash-translator
npm install
```

## Chạy ứng dụng

```bash
npm start
```

## Cách dùng

1. Bôi đen đoạn tiếng Nhật ở bất kỳ ứng dụng nào (trình duyệt, PDF, game...) và **sao chép** nó
   (Ctrl+C / Cmd+C) — Electron không tự đọc được vùng bôi đen của ứng dụng khác, chỉ đọc được
   clipboard, nên bước copy là bắt buộc.
2. Nhấn **Alt+Q**.
3. Popup hiện cạnh chuột với text gốc và bản dịch (có hiệu ứng trượt + mờ dần).
4. Popup tự ẩn sau 6 giây, hoặc bạn có thể nhấn **Esc**, bấm nút ✕, hoặc click ra ngoài để đóng ngay.

## Kiến trúc

- **`main.js`** — Main Process: tạo cửa sổ popup (frameless, luôn trên cùng, trong suốt),
  đăng ký phím tắt toàn cục `Alt+Q`, đọc clipboard + vị trí chuột, gọi API dịch (endpoint
  không chính thức của Google Translate, không cần API key), gửi kết quả qua IPC.
- **`preload.js`** — cầu nối an toàn (contextIsolation) expose `window.electronAPI` cho renderer.
- **`index.html` / `style.css`** — giao diện popup: bo góc, đổ bóng sâu, nền mờ
  (`backdrop-filter: blur`), animation trượt + mờ dần bằng CSS transition.
- **`renderer.js`** — nhận dữ liệu qua IPC, cập nhật DOM, quản lý trạng thái loading/kết quả/lỗi.

## Tuỳ chỉnh nhanh

| Muốn đổi... | Sửa ở đâu |
|---|---|
| Phím tắt | `globalShortcut.register('Alt+Q', ...)` trong `main.js` |
| Ngôn ngữ nguồn/đích | tham số `sl` / `tl` trong hàm `translateJaToVi` (`main.js`) |
| Thời gian tự ẩn | hằng số `6000` (ms) trong `main.js` |
| Kích thước popup | `POPUP_WIDTH` / `POPUP_HEIGHT` trong `main.js` |
| Màu sắc / hiệu ứng | `style.css` |

## Đóng gói thành file cài đặt (.exe / .dmg / .AppImage)

```bash
npm run dist
```

(Cần cài thêm `electron-builder`, đã có sẵn trong `devDependencies`.)

## Lưu ý

- API dịch dùng ở đây là endpoint miễn phí, không chính thức của Google Translate
  (`translate.googleapis.com/translate_a/single`) — phù hợp để thử nghiệm/dùng cá nhân,
  nhưng không có SLA và có thể bị giới hạn tần suất nếu gọi quá nhiều. Nếu cần độ ổn định cao
  hơn cho mục đích thương mại, nên thay bằng Google Cloud Translation API hoặc DeepL API
  (có API key) — chỉ cần sửa hàm `translateJaToVi` trong `main.js`.
- Ứng dụng cần quyền đọc clipboard và đăng ký phím tắt toàn cục — đây là hành vi bình thường
  của Electron, không cần cấu hình thêm trên Windows/macOS/Linux.
