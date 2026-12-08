# Antigravity Mobile V1

PWA tiếng Việt, ưu tiên iPhone, để quản lý workspace và bản nháp hội thoại Antigravity. Ứng dụng **không tuyên bố đã kết nối tới Google Antigravity**: trong V1 chưa được xác minh API/giao thức Remote Agents chính thức, nên adapter được cô lập và đánh dấu chờ tích hợp. Không dùng Gemini API thay thế, cookie hoặc phiên đăng nhập Google.

## Có trong V1

- React + TypeScript + Vite, Tailwind CSS v4, giao diện dark mode responsive.
- Trang tổng quan, chat cục bộ, dự án, phiên, theo dõi tiến trình, tệp, xem trước, lịch sử và cài đặt.
- Tạo/xóa dự án (có xác nhận); tạo phiên và lưu yêu cầu trong `localStorage`. Chat chỉ lưu bản nháp, **không gửi tới AI** và không sinh phản hồi giả.
- Đọc danh sách và nội dung repository **công khai** qua GitHub REST API. Không cần token. Repository riêng tư cần backend/OAuth; không nhập bí mật vào frontend.
- PWA manifest, SVG icons, service worker và hướng dẫn cài lên iPhone trong ứng dụng.
- Cấu hình Cloudflare Pages (`wrangler.toml`).

## Chạy và build

Cần Node.js 20.19+ hoặc 22.12+.

```sh
npm install
npm run dev
npm run build
npm run preview
```

Để triển khai lên Cloudflare Pages: đặt build command là `npm run build`, output directory là `dist`. Hoặc cài Wrangler và chạy `npx wrangler pages deploy dist`. Không cần máy tính để sử dụng bản đã triển khai; tuy nhiên lần đầu triển khai từ GitHub có thể cấu hình Cloudflare Pages bằng trình duyệt iPhone.

## Cài trên iPhone

1. Mở URL HTTPS của ứng dụng bằng **Safari** trên iPhone.
2. Chạm **Chia sẻ** trên thanh công cụ Safari.
3. Chọn **Thêm vào màn hình chính**, sau đó xác nhận.

Service worker chỉ đăng ký ở production trên HTTPS (localhost được trình duyệt cho phép khi phát triển). Dữ liệu workspace lưu trong trình duyệt trên thiết bị; xóa dữ liệu Safari có thể làm mất dự án/hội thoại. V1 không có đồng bộ đa thiết bị hoặc backend riêng.

## Tích hợp và ranh giới an toàn

- Google Antigravity: **chưa tích hợp**. V1 không xác minh được giao thức/API Remote Agents công khai được hỗ trợ, vì vậy không gửi request, không giả lập endpoint và không tuyên bố trạng thái kết nối. `src/App.tsx` cô lập trạng thái adapter ở phần cài đặt; hãy chỉ bổ sung adapter sau khi đối chiếu tài liệu Google chính thức và cơ chế xác thực được hỗ trợ.
- GitHub: chỉ repository công khai, gọi API trực tiếp từ Safari. Rate limit của GitHub áp dụng. Dữ liệu không được ghi vào repository; file viewer chỉ đọc.
- Chưa có Cloudflare Worker/backend, OAuth GitHub, thực thi mã, xem trước ứng dụng chạy thật, hoặc đồng bộ đám mây.

## Mã nguồn

- `src/App.tsx` — màn hình, điều hướng, thao tác cục bộ và GitHub public API.
- `src/lib/storage.ts` — kiểu dữ liệu và lưu trữ localStorage.
- `src/styles.css` — giao diện responsive và Tailwind CSS v4.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` — thành phần PWA.
