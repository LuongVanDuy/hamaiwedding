# Thiệp cưới Hoàng Hà & Ban Mai

Website thiệp cưới cho **Phạm Hoàng Hà & Trần Ban Mai** — Chủ Nhật 10.01.2027 (tức 03 tháng Chạp năm Bính Ngọ), tại tư gia nhà trai, Dong 3 - Liên Thủy, Xuân Trường - Ninh Bình.

Xây dựng bằng **Astro + TypeScript + CSS**, xuất ra website tĩnh.

## Điểm riêng của thiệp

- **Thiệp hai cánh xanh khói** với dấu niêm phong H & M. Chạm một lần để mở thiệp và phát nhạc. Tải lại trang để xem lại hiệu ứng. Sổ lời chúc và liên kết tương ứng chỉ hiện khi đã cấu hình PUBLIC_WISHES_API_URL.
- **Thư mời** dựng lại từ thiệp giấy, có tên khách riêng, lịch trình hai nhà, đồng hồ đếm ngược, nút lưu Google Calendar và file `.ics`.
- **Album "xấp ảnh"**: 8 ảnh xếp chồng, vuốt/kéo để lật, chạm để xem lớn. Nền đổi từ màu ngà sang đỏ khi tới chương áo dài "Nhà có Hỷ".
- **Bưu thiếp chỉ đường**, **sổ lời chúc** dạng tờ lịch nhỏ (Google Sheets), lời cảm ơn và thanh điều hướng nhanh.
- Một cột rộng tối đa 430px trên điện thoại và máy tính.

## Chạy trên máy

Yêu cầu Node.js 22.12 trở lên.

```sh
npm install
npm run dev
```

Mở địa chỉ terminal báo (mặc định http://localhost:4321/).

> Tải lại trang để mở lại thiệp và nghe nhạc.

## Link mời có tên khách

Mở `/tao-link/` trên website: chọn danh xưng, nhập tên rồi bấm **Chép link**. Trang này không hiện trên Google và không có liên kết nào từ thiệp dẫn tới. Danh sách khách đã tạo chỉ lưu trong trình duyệt. Link có dạng `/anh-tung-2i`: tên không dấu, kèm mã ngắn để thiệp hiện đúng tên có dấu; link cũ dạng `/?to=…` vẫn dùng được.

| Tham số | Ý nghĩa |
| --- | --- |
| `to` | Tên hiện trên bìa, ví dụ `Gia đình bác Hùng` |
| `x` | Danh xưng (`bac`, `anh`, `ban`…); thiếu thì gọi khách là "bạn" |
| `nha` | `1` nếu mời cả gia đình |
| `xung`, `moi`, `on` | Cách xưng, lời mời trên bìa, lời nhắn cuối thiệp nếu khác mặc định |

Câu chữ theo từng vai vế nằm ở `src/data/address.json`. Đừng đổi các `id` sau khi đã gửi link. Trong `story.json` và `album.json`, `{you}` là cách gọi khách, `{two}` là cách hai bạn tự xưng, còn `[câu thân mật|câu kính trọng]` chọn câu theo vai vế.

Mời nhiều người thì dùng Google Trang tính với `integrations/guest-list/Code.gs`: gõ tên vào hai tab khách là có link. Địa chỉ website đặt ở ô B2 của tab "Cài đặt thiệp". Thêm danh xưng mới thì thêm cả ở `address.json` lẫn `Code.gs`.

## Chỉnh nội dung

| File | Nội dung |
| --- | --- |
| `src/data/site.json` | Tên miền, tiêu đề, mô tả, ảnh chia sẻ |
| `src/data/wedding.json` | Tên, gia đình, ngày giờ, địa điểm, **link Google Maps** |
| `src/data/address.json` | Danh xưng, lời mời, lời cảm ơn theo vai vế |
| `src/data/album.json` | Thứ tự ảnh, chú thích, hai chương album |
| `src/data/wishes.json` | Chữ ở phần lời chúc |
| `src/assets/photos/` | Ảnh đã nén (tạo bằng `scripts/prepare-photos.mjs`) |

Thêm ảnh mới: đặt ảnh gốc vào một thư mục rồi chạy `node scripts/prepare-photos.mjs <thư-mục>`, sau đó khai báo tên file trong `src/data/album.json`.

Đổi favicon/ảnh chia sẻ: sửa `scripts/generate-brand-assets.mjs` rồi chạy `npm run assets:brand` (máy cần có Edge hoặc Chrome). Tên và ngày lấy từ `wedding.json`.

## Sổ lời chúc (Google Sheets)

1. Tạo Google Sheet, hàng 1 gồm 6 cột: `Mã`, `Thời gian`, `Tên`, `Lời chúc`, `Hiển thị`, `Ghi chú`.
2. Tạo Apps Script, dán `integrations/google-sheets/Code.gs`, thay `SPREADSHEET_ID` bằng ID của Sheet.
3. Deploy dạng Web App (chạy bằng tài khoản của bạn, ai cũng truy cập được), copy URL kết thúc bằng `/exec`.
4. Tạo file `.env` từ `.env.example` và điền `PUBLIC_WISHES_API_URL=...`, rồi build lại.

Bỏ tick cột `Hiển thị` để ẩn một lời chúc.

## Build & đưa lên mạng

```sh
npm run build
```

Upload toàn bộ thư mục `dist/` lên hosting tĩnh bất kỳ (Netlify, Vercel, Cloudflare Pages, máy chủ Caddy/Nginx…).

Trước khi build bản chính thức:

- Đổi `url` trong `src/data/site.json` sang tên miền thật (ảnh chia sẻ Facebook/Zalo cần URL đúng). Nên giữ `"preview": true` để Google không đưa thiệp và link có tên khách lên kết quả tìm kiếm.
- Thay `venue.mapUrl` trong `src/data/wedding.json` bằng link ghim chính xác nhà trai trên Google Maps.
