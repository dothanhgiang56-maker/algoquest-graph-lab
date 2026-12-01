# AlgoQuest

Không gian học thuật toán React/Vite với 5 bộ mô phỏng, 19 bài C++, XP/BYTE,
collectible và thành tích. Bản hiện tại đã thêm PostgreSQL, tài khoản và
hồ sơ người dùng vào ứng dụng có sẵn, triển khai và kiểm thử local trước.

**Chưa kết nối hay triển khai cloud. Website GitHub Pages vẫn là bản trước đó.**

- [Hướng dẫn chạy local và tài khoản demo](docs/LOCAL-DEVELOPMENT.md)
- [Kiến trúc, 13 bảng dữ liệu và bảo mật](docs/ARCHITECTURE.md)
- [Kết quả kiểm thử và bàn giao](docs/TEST-RESULTS.md)
- [So sánh Neon/Supabase và hướng dẫn Vercel](docs/DEPLOYMENT.md)
- [Universal 2D Code Visualizer và trace schema](docs/UNIVERSAL-VISUALIZER.md)

## Chạy local

Node.js 24 và PostgreSQL 17 hoặc Docker Compose:

```sh
npm ci
npm run setup:local
npm run db:start
npm run db:migrate
npm run db:seed:demo
npm run dev
```

Nếu có Docker, thay db:start bằng docker compose up -d --wait postgres.
Nếu máy đã chạy PostgreSQL với dữ liệu có sẵn, giữ nguyên; không reset database.
setup:local giữ .env nếu file đã tồn tại; migration và seed có thể chạy lặp.

Mở [AlgoQuest local](http://localhost:5173/) hoặc
[127.0.0.1](http://127.0.0.1:5173/).
dev chạy Vite, API và judge. Cổng dev/preview lấy từ APP_ORIGIN, không tự đổi
khi cổng bận. localhost và 127.0.0.1 được chấp nhận ở cùng cổng local, nhưng
cookie của hai hostname riêng biệt nên cần đăng nhập lại khi đổi địa chỉ.

Demo username: **demo_user**, **algorithm_master**, **beginner_01**.
Mật khẩu chung: **AlgoQuest-Demo!2026**.
Chỉ dùng local; mật khẩu được băm bằng Argon2id trước khi lưu.
db:seed:demo không chạy với production/cloud; db:seed chỉ cập nhật danh mục.

## Tài khoản và tiến độ

- Đăng ký: Username → Password → Confirm Password → Day/Month/Year →
  Phone Number → Email. Đăng nhập chỉ cần Username và Password.
- Cookie phiên HttpOnly, SameSite=Lax, Secure trên production HTTPS.
  Database chỉ giữ hash token; không lưu token đăng nhập trong localStorage.
- Profile lấy dữ liệu từ PostgreSQL: số bài nộp, AC, WA, tỷ lệ thành công,
  số quest đã giải, XP, level, học theo thuật toán và 16 achievement.
- Thông tin email, điện thoại và ngày sinh chỉ riêng chủ tài khoản được xem/sửa.
  Hồ sơ công khai mặc định tắt; có thể bật trong Account & privacy.
- Chỉ máy chấm phía server xác nhận kết quả và cộng thưởng. AC lặp không cộng XP lần nữa.
  Giao dịch và ràng buộc DB chống trùng completion/XP/achievement/collectible.
- Tiến độ local cũ vẫn đọc được ở chế độ khách. Không nhập XP từ trình duyệt
  vào tài khoản; cần nộp lại code để máy chủ chấm.

## Điều hướng và tính năng giữ lại

| Màn hình | URL |
|---|---|
| Dashboard | #dashboard |
| Mô phỏng | #simulator/binary-search, #simulator/dfs, #simulator/bfs, #simulator/dijkstra, #simulator/prefix-sum |
| Quests / lọc theo thuật toán | #quests, #quests/dfs |
| Thành tích / Rewards | #achievements, #rewards |
| Tài khoản | #register, #login, #profile |
| Hồ sơ công khai khi đã bật | /profile/username hoặc #profile/username |

Mô phỏng, đọc đề, điều khiển từng bước/tốc độ, sửa đồ thị/code, bảng biến,
frontier, đường đi và bản nháp theo thuật toán được giữ.
[Chi tiết mô phỏng đồ thị](src/graph/README.md).

Compile & run và chấm C++ chạy trong **WASM cô lập phía server**. Local dùng
worker riêng; Vercel chấm inline theo từng request nên không cần tiến trình chạy
liên tục. Frontend chỉ gửi source và hiển thị kết quả.
Universal visualizer thông dịch C++ subset, JavaScript và pseudocode thành cùng
trace JSON rồi tự dựng biến, mảng 1D/2D, graph, call stack và console. Trace chạy
trong worker với giới hạn 1.000 bước; không hardcode renderer theo thuật toán.

## Kiểm thử và build

```sh
npm test
npm run test:integration
npm run build:web
npm run build
```

Integration test dùng database mới, riêng biệt; không thay đổi database đang học.
build:web chuẩn bị frontend cho Vercel. build thêm AlgoQuest.html để xem mô phỏng
offline; tài khoản và chấm C++ vẫn cần API cùng PostgreSQL. Local cần worker;
Vercel tự chọn chế độ inline.
Xem báo cáo kiểm thử để biết chính xác các lệnh đã chạy và giới hạn kiểm chứng.

## Cloud sau khi được đồng ý

Đề xuất Neon cho kiến trúc PostgreSQL + pg hiện tại. Đã chuẩn bị URL pooled cho
API, URL direct cho migration, cấu hình Vercel và Dockerfile cho judge riêng.
Local worker vẫn hỗ trợ phát triển và host riêng. Vercel inline tuân theo giới
hạn thời gian, bộ nhớ và mức sử dụng của tài khoản Vercel.

Workflow Pages đã chuyển sang chạy thủ công. Chưa push hoặc phát hành bản này.
Hướng dẫn DEPLOYMENT.md mô tả từng bước sau khi người dùng duyệt.

## Giới hạn

Test chấm hiện công khai và phù hợp luyện tập; chưa phải sandbox thi công khai
đã được pentest. Chưa có khôi phục mật khẩu, xác minh email/điện thoại, MFA,
admin/rejudge, hidden tests hoặc load test. Milestone 50/100 chờ danh mục có đủ bài.
Docker image riêng chưa được kiểm thử. Chế độ inline đã được kiểm thử tích hợp
với PostgreSQL local; cần kiểm tra lại sau mỗi lần deploy production.
