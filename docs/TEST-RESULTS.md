# Kiểm thử và bàn giao — 29/11/2026

## Khôi phục phiên bị gián đoạn

Phiên 28/11 đã triển khai PostgreSQL, authentication, profile, hàng đợi judge,
thưởng giao dịch, UI tài khoản và kiểm thử local. Tài liệu ARCHITECTURE,
LOCAL-DEVELOPMENT và DEPLOYMENT đã được ghi trước khi dừng.
README vẫn mô tả giai đoạn chưa có database, còn thiếu báo cáo này.

Phiên tiếp tục giữ nguyên implementation và database có sẵn, hoàn tất README,
rà soát cấu hình và sửa lỗi đăng ký localhost. Không tạo cloud hay phát hành.

## Lỗi đăng ký và bản sửa

API trước đó so sánh Origin với duy nhất http://127.0.0.1:5173.
Trang người dùng mở trên Chrome là http://localhost:5173; cùng ứng dụng nhưng
khác hostname nên trả 403 “This request must come from the application.”
Đã tái hiện lỗi trước khi sửa, không giả định lần trước đã xử lý.

Local hiện chấp nhận localhost, 127.0.0.1 và [::1] trên đúng scheme/cổng cấu hình.
Không chấp nhận mọi cổng, domain giả mạo, Origin null/thiếu hoặc cross-site.
Production vẫn dùng đúng một APP_ORIGIN, không được thừa hưởng alias local.
Vite dev và preview dùng chung cổng cấu hình, strictPort và proxy API,
tránh âm thầm chuyển cổng rồi gây lỗi tương tự.

## Kiểm thử đã có từ phiên trước

- 24 kiểm thử thuật toán và luồng học cũ đạt.
- 10 nhóm integration PostgreSQL thực tế đạt (11 mục nếu tính test tổng).
- Migration và seed lặp không trùng dữ liệu.
- Đăng ký hợp lệ; trùng username/email, phone/DOB sai, ngày tương lai,
  mật khẩu ngắn và xác nhận không khớp bị từ chối.
- Hash Argon2id, token phiên hash, cookie HttpOnly/SameSite, đăng nhập đúng/sai,
  xoay phiên, hết hạn, logout và phiên sau restart API được kiểm tra.
- Profile riêng và bài nộp chỉ thuộc user hiện tại; profile public opt-in
  không trả email, điện thoại, ngày sinh, source hay passwordHash.
- C++ thật: AC, WA, CE, timeout, giới hạn output, memory; WASI không đọc được
  /etc/passwd hay DATABASE_URL.
- Hai AC đồng thời chỉ thưởng một lần; hai redemption không trừ BYTE trùng.
  Frontend gửi status/XP bị từ chối; practice không được thưởng.
- Browser desktop/mobile: đăng ký, AC 5/5, 50 XP, hai thành tích, refresh,
  chỉnh privacy, public URL, logout và login demo hoạt động.

## Kiểm tra cuối

- npm test: **27/27 đạt** (24 kiểm thử cũ và 3 regression về Origin/cookie).
- npm run test:integration: **10/10 nhóm đạt**, Node hiển thị 11 mục tính cả
  test tổng. Đăng ký và đăng nhập thực hiện qua Origin localhost; các cổng khác,
  domain giả, Origin null, header Host giả và cross-site vẫn bị chặn.
- npm run build:web và npm run build đều thành công; HTML offline đã tạo.
- npm audit: **0 lỗ hổng được báo cáo**.
- API entry dành cho Vercel import thành công trong Node local. Đây không phải
  bằng chứng đã triển khai trên Vercel; chưa kết nối cloud.
- Cấu hình dev/preview được kiểm tra: cùng cổng 5173, strictPort, proxy API 3001.
- Trình duyệt trên http://localhost:5173: đăng ký local_origin_check thành công,
  vào Profile, tải lại giữ phiên, logout và login lại thành công. Không ghi nhận
  lỗi console trong lượt kiểm tra này. Tài khoản này dùng thông tin giả, chỉ local.
- Đối chiếu fingerprint theo ID: **4 user, 4 progress, 24 submission,
  17 completion, 17 XP transaction và 18 achievement cũ không đổi**.
  Chỉ thêm user/progress local_origin_check; không reset hoặc xóa dữ liệu cũ.

Môi trường: Node 24.21.0, PostgreSQL 17.12 local. Test tích hợp dùng database
kiểm thử mới, tách hoàn toàn khỏi database ứng dụng. Không chạy lại seed/migration
trên database ứng dụng trong phiên tiếp tục.

## Giới hạn kiểm chứng

Docker/Compose image và GitHub Actions mới có cấu hình, chưa chạy trong phiên local.
Neon/Supabase/Vercel chưa kết nối hay triển khai. Chưa load-test hoặc pentest độc lập.
Stack JavaScript/JSX không có TypeScript; không tuyên bố đã chạy tsc.
Vite còn cảnh báo bundle lớn, cần phân tải module nếu tối ưu tốc độ về sau.
