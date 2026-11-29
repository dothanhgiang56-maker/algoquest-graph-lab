# Chạy AlgoQuest với database local

Yêu cầu Node.js 24, npm, PostgreSQL 17 hoặc Docker Compose.
Không cần tài khoản cloud, API key hay dịch vụ trả phí.

## Cài và chạy

Mở terminal tại thư mục dự án rồi chạy:

```sh
npm ci
npm run setup:local
```

Lệnh setup tạo .env với mật khẩu PostgreSQL ngẫu nhiên, quyền file 0600.
Nếu .env đã có, lệnh giữ nguyên. Không đưa file này lên Git.

Chọn **một** cách khởi động PostgreSQL:

```sh
# Nếu có Docker:
docker compose up -d --wait postgres

# Trên Mac này đã có PostgreSQL 17 từ Homebrew:
npm run db:start
```

Nếu PostgreSQL nằm ở nơi khác, đặt PG_BIN trỏ đến thư mục chứa initdb/pg_ctl.
Bản native dùng cluster riêng trong .local/postgres, cổng 54329, chỉ lắng nghe
127.0.0.1 và xác thực SCRAM. Không dùng cluster/dữ liệu PostgreSQL khác trên máy.

```sh
npm run db:migrate
npm run db:seed:demo
npm run dev
```

Mở [AlgoQuest local](http://127.0.0.1:5173/). Giữ terminal đang chạy.
npm run dev khởi động đồng thời Vite, API và judge. Nếu cổng đã có một phiên cũ,
dừng phiên đó trước; không tự chuyển cổng vì APP_ORIGIN cần khớp chính xác.

Có thể chạy riêng trong 3 terminal bằng dev:ui, dev:api, dev:judge.
Ở local, 127.0.0.1 và localhost đều được chấp nhận khi dùng đúng cổng trong
APP_ORIGIN. Vite dev và preview dùng chung cổng này, không tự nhảy cổng khi bận.
Cookie của hai hostname vẫn riêng biệt: đăng nhập lại khi chuyển hostname.
Production chỉ chấp nhận chính xác origin HTTPS đã cấu hình.

## Tài khoản demo

Mật khẩu chung: **AlgoQuest-Demo!2026**

| Username | XP | Level | AC | Tổng bài nộp | Quest đã giải | Thành tích |
|---|---:|---:|---:|---:|---:|---:|
| demo_user | 150 | 2 | 3 | 7 | 3 | 4 |
| algorithm_master | 825 | 9 | 12 | 13 | 12 | 10 |
| beginner_01 | 50 | 1 | 1 | 3 | 1 | 2 |

Đây là dữ liệu giả lập có nhãn demo, không sử dụng thông tin cá nhân thật.
Các mật khẩu đều được băm Argon2id như đăng ký thông thường.
Seed không ghi đè tài khoản, mật khẩu hoặc tiến độ đã tồn tại.
Tài khoản công khai mặc định tắt.

- db:seed:demo: chỉ được chạy với database local, không cho NODE_ENV=production.
- db:seed: chỉ cập nhật danh mục 19 quest, 16 achievement và collectible, không tạo user.
- Cả hai lệnh chạy lặp không tạo dữ liệu trùng.

## Kiểm thử và build

```sh
npm test
npm run test:integration
npm run build:web
npm run build
```

Integration test tạo một database algoquest_test_<timestamp> riêng, chạy migration,
seed, HTTP, đăng nhập, quyền riêng tư, chấm C++ và chống thưởng trùng; xóa database
kiểm thử sau khi xong. Không xóa dữ liệu algoquest_local. Role local cần CREATEDB
(cluster script và image Docker mặc định tạo role có quyền này).
Không chạy integration test với database production.

build:web tạo frontend cho Vercel, không chạy migration hay seed.
build tạo frontend đường dẫn tương đối và AlgoQuest.html cho mô phỏng offline.
Tài khoản và Compile & run cần API + database + judge, nên không chạy chỉ bằng
mở file HTML hoặc chỉ npm run preview.

Muốn kiểm tra frontend đã build cùng backend, dừng Vite dev, giữ API và judge,
rồi chạy npm run preview. Preview dùng cổng APP_ORIGIN và proxy /api trong
vite.config.js. Nếu dev chạy bằng npm run dev, Ctrl+C sẽ dừng cả ba tiến trình;
sau đó khởi động dev:api, dev:judge và preview trong ba terminal riêng.

## Dữ liệu cũ và dữ liệu tài khoản

Tiến độ cũ trong trình duyệt vẫn đọc được khi ở chế độ khách. Không tự nhập XP
từ localStorage vào tài khoản vì trình duyệt có thể tự sửa các giá trị này.
Muốn nhận XP trên tài khoản, nộp lại lời giải để máy chủ chấm.
Mô phỏng, đồ thị và đọc đề vẫn dùng được khi chưa đăng nhập.

Mỗi tài khoản lưu bài nộp, kết quả, XP, BYTE và thành tích trong PostgreSQL.
Bản nháp code dùng sessionStorage theo ID tài khoản và quest; không lưu cookie/token
đăng nhập trong localStorage. Đổi tài khoản không dùng lại bản nháp quest của người trước.

## Dừng và giữ dữ liệu

Dừng npm run dev bằng Ctrl+C. PostgreSQL vẫn giữ dữ liệu.

```sh
# Native
npm run db:stop

# Docker: giữ volume dữ liệu
docker compose down
```

Không dùng docker compose down -v hoặc xóa .local/postgres nếu muốn giữ tài khoản.
Các lệnh đó xóa dữ liệu local; không có lệnh tự động reset database trong ứng dụng.

## Xử lý lỗi thường gặp

- “Account server unavailable”: chạy API, kiểm tra .env và PostgreSQL.
- “Judge offline”: chạy dev:judge, chờ heartbeat rồi nộp lại.
- Lỗi địa chỉ trang không được chấp nhận: mở địa chỉ/cổng APP_ORIGIN; local hỗ trợ
  cả localhost và 127.0.0.1. Sau khi đổi .env cần khởi động lại API và Vite.
  Không tắt kiểm tra Origin, không mở mọi domain/cổng để sửa lỗi.
- HTTP 429: chờ hết thời gian giới hạn; không tắt giới hạn trên production.
- Cổng 54329 hoặc 5173 bận: dừng đúng phiên AlgoQuest cũ trước khi chạy lại.
- Tài khoản hoạt động nhưng chấm bài không chạy: API và judge là hai tiến trình độc lập.
