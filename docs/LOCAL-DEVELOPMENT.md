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
npm run db:seed
npm run dev
```

Mở [AlgoQuest local](http://127.0.0.1:5173/). Giữ terminal đang chạy.
npm run dev khởi động đồng thời Vite, API và judge. Nếu cổng đã có một phiên cũ,
dừng phiên đó trước; không tự chuyển cổng vì APP_ORIGIN cần khớp chính xác.

Có thể chạy riêng trong 3 terminal bằng dev:ui, dev:api, dev:judge.
Dùng đúng 127.0.0.1 thay vì đổi sang localhost, hoặc sửa APP_ORIGIN cho đồng nhất.

## Kiểm thử và build

```sh
npm test
npm run test:integration
npm run build:web
npm run build
```

Integration test tạo một database algoquest_test_<timestamp> riêng, chạy migration,
seed, HTTP, chấm C++, giới hạn lượt nộp và quyền riêng tư của kết quả; xóa database
kiểm thử sau khi xong. Không xóa dữ liệu algoquest_local. Role local cần CREATEDB
(cluster script và image Docker mặc định tạo role có quyền này).
Không chạy integration test với database production.

build:web tạo frontend cho Vercel, không chạy migration hay seed.
build tạo frontend đường dẫn tương đối và AlgoQuest.html cho mô phỏng offline.
Compile & run cần API + database + judge, nên không chạy chỉ bằng
mở file HTML hoặc chỉ npm run preview.

Muốn kiểm tra frontend đã build cùng backend, chạy npm run dev:api và
npm run dev:judge; chạy preview có proxy /api đã cấu hình trong vite.config.js.
Giữ cổng preview đồng nhất APP_ORIGIN khi chạy C++ hoặc nộp bài.

## Tiến độ và lịch sử

Mở AlgoQuest để bắt đầu mô phỏng và nộp bài C++. Trình duyệt lưu XP, BYTE,
thành tích và bài đã giải trong localStorage. API dùng một khóa ngẫu nhiên của
trình duyệt để truy xuất kết quả và lịch sử nộp bài của trình duyệt đó.
PostgreSQL giữ các bản ghi tài khoản cũ để lưu trữ.

## Dừng và giữ dữ liệu

Dừng npm run dev bằng Ctrl+C. PostgreSQL vẫn giữ dữ liệu.

```sh
# Native
npm run db:stop

# Docker: giữ volume dữ liệu
docker compose down
```

Giữ volume Docker hoặc .local/postgres để giữ lịch sử nộp bài.
Các lệnh đó xóa dữ liệu local; không có lệnh tự động reset database trong ứng dụng.

## Xử lý lỗi thường gặp

- “The judge server is unavailable”: chạy API, kiểm tra .env và PostgreSQL.
- “Judge offline”: chạy dev:judge, chờ heartbeat rồi nộp lại.
- “Request must come from application”: APP_ORIGIN phải khớp origin đang mở.
- HTTP 429: chờ hết thời gian giới hạn; không tắt giới hạn trên production.
- Cổng 54329 hoặc 5173 bận: dừng đúng phiên AlgoQuest cũ trước khi chạy lại.

