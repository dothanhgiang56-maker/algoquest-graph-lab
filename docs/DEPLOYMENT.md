# Chuẩn bị cloud PostgreSQL và Vercel

**Chỉ là hướng dẫn chuẩn bị. Chưa tạo tài khoản cloud, database, API key,
kết nối Neon/Supabase hoặc triển khai bản này. Chỉ thực hiện các bước cloud
sau khi chủ dự án đồng ý.** GitHub Pages đang chạy bản trước đó.

## Lựa chọn đề xuất sau kiểm thử local

Đề xuất **Neon PostgreSQL** cho bản thử nghiệm của kiến trúc hiện tại:
ứng dụng đã có đăng nhập bằng username/Argon2id, Express, Drizzle và pg;
cần một PostgreSQL được quản lý, không cần thay sang Supabase Auth.
Neon có kết nối pool và tích hợp Vercel. Đây là đánh giá từ kiến trúc thực tế,
không phải khẳng định mọi tải đều phù hợp gói miễn phí.

Thông tin đối chiếu ngày **28/11/2026**; hạn mức có thể đổi trước lúc triển khai.

| Tiêu chí | Neon | Supabase |
|---|---|---|
| Free storage | Trang giá hiện tại ghi 1 GB/project | 500 MB database/project |
| Free compute | 100 CU-hours/project/tháng; tối đa 2 CU | Shared CPU, 500 MB RAM |
| Khi ít dùng | Scale to zero sau 5 phút không hoạt động | Free project có thể pause sau 1 tuần ít hoạt động |
| Pool cho API serverless | PgBouncer transaction pooling; hostname có -pooler | Supavisor transaction pooler, thường cổng 6543 |
| Vercel | Có tích hợp chính thức; cũng dùng pg với URL PostgreSQL | pg kết nối qua transaction pooler, dùng cùng API hiện tại |
| Khôi phục Free | Cửa sổ đến 6 giờ hoặc 1 GB thay đổi; không thay thế backup dài hạn | Không có backup tự động ở Free; cần backup thủ công |
| Khi mở rộng | Nâng compute/storage theo nhu cầu và gói | Nâng compute/gói, đồng thời có Auth/Storage/Realtime nếu cần |
| Phù hợp dự án này | Ít thay đổi, tập trung PostgreSQL | Tốt nếu sau này cần các dịch vụ bổ sung |

Nguồn hạn mức: [Neon pricing](https://neon.com/pricing),
[Supabase pricing](https://supabase.com/pricing).
Nguồn vận hành: [Neon pooling](https://neon.com/docs/connect/connection-pooling),
[Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres),
[Supabase Free backups](https://supabase.com/kb/faqs/platform/free-plan-backups).

**Điểm cần tính trước:** judge local hiện poll PostgreSQL liên tục và ghi heartbeat.
Nếu chạy nguyên trạng 24/7 trên cloud, database không có cơ hội ngủ; mức sàn 0,25 CU
nhân 720 giờ tương đương khoảng 180 CU-hours/tháng, có thể vượt 100 CU-hours Free.
Vì vậy Neon phù hợp thử nghiệm theo phiên, chưa nên hứa vận hành judge 24/7 miễn phí.
Trước khi mở rộng cần chuyển sang cơ chế đánh thức worker theo sự kiện/hàng đợi,
hoặc chọn hạn mức phù hợp sau khi người dùng chấp thuận. Chưa xây dịch vụ trả phí.
Supabase cũng có giới hạn shared compute và storage; không loại bỏ nhu cầu host judge riêng.

## Kiến trúc khi triển khai

1. Vercel phục vụ React/Vite và một Node.js Function cho /api.
2. PostgreSQL cloud lưu tài khoản, phiên, bài nộp và lịch sử tiến độ.
3. Một máy/container riêng chạy server/judge/worker.js.
4. Frontend chỉ gửi source; API tạo job; worker tự lấy job từ DB và ghi kết quả.
5. API không import bộ biên dịch; Vercel không chạy C++.

[Express trên Vercel](https://vercel.com/docs/frameworks/backend/express)
hỗ trợ export ứng dụng Node. Dự án đã chuẩn bị api/index.js, vercel.json,
Node 24, lệnh build:web và rewrite cho /api/*, /profile/:username.
Pool được tạo một lần, tối đa 3 kết nối/instance, timeout 5 giây, idle 10 giây.
Vercel attachDatabasePool quản lý kết nối idle khi Function tạm ngưng.
[Xem hướng dẫn pooling](https://vercel.com/kb/guide/connection-pooling-with-functions).

## Biến môi trường

| Tên | Local | Production |
|---|---|---|
| DATABASE_URL | URL PostgreSQL local | URL PostgreSQL **pooled**, có TLS kiểm chứng chứng chỉ |
| DIRECT_DATABASE_URL | Cùng DB local | URL direct dành cho migration/seed, chỉ ở máy vận hành/CI riêng |
| APP_ORIGIN | http://127.0.0.1:5173 | Origin HTTPS chính xác, không dấu / cuối |
| NODE_ENV | development | production |
| DB_POOL_MAX | 3 mặc định | 3 mặc định; chỉnh theo giới hạn provider |
| API_PORT | 3001 | Không dùng bởi Vercel Function |
| RUN_PRODUCTION_MIGRATIONS | Không cần | Chỉ đặt approved cho lệnh migration đã được duyệt |
| POSTGRES_USER/PASSWORD/DB/PORT | Dùng setup/Compose | Không cần trên Vercel |

Không đặt DATABASE_URL, mật khẩu hoặc session token trong biến bắt đầu VITE_.
Không commit .env, .env.production, .local hay .vercel. .env.example chỉ là mẫu.
Không cần SESSION_SECRET vì mỗi session dùng token ngẫu nhiên, DB chỉ giữ hash.
Không cần key Neon/Supabase trong frontend; driver pg dùng server connection URL.

## Các bước triển khai Vercel sau khi được đồng ý

1. Kiểm tra local trước:
   npm ci, db:migrate, db:seed:demo, npm test, npm run test:integration,
   npm run build:web. Commit thay đổi đã review lên một nhánh phù hợp.
   Workflow Pages cũ đã chuyển sang chạy thủ công, tránh phát hành một frontend
   tài khoản không có backend do push main.

2. Sau khi được duyệt, người dùng tạo/chọn dự án Neon Free hoặc Supabase Free.
   Chọn region gần Vercel và judge. Không đưa dữ liệu demo hoặc thông tin cá nhân
   từ máy local lên production tự động.

3. Neon: lấy pooled URL và direct URL từ Connect. Có thể kết nối qua
   [Neon–Vercel integration](https://neon.com/docs/guides/vercel-managed-integration).
   Với pg, giữ TLS xác thực đầy đủ (sslmode=verify-full khi cấu hình URI).
   Không dùng rejectUnauthorized=false.
   Supabase: dùng transaction pooler cho API, direct cho migration;
   nếu máy vận hành không có IPv6 thì dùng session pooler cho migration theo
   [hướng dẫn kết nối](https://supabase.com/docs/guides/database/connecting-to-postgres).
   Ứng dụng dùng kết nối server; không public bảng tài khoản qua Data API.
   Nếu dùng Supabase, tắt Data API cho schema ứng dụng hoặc thu hồi quyền anon/
   authenticated và thiết lập RLS trước khi mở public. Không phát service-role key.

4. Tạo database role cho runtime theo quyền tối thiểu, tách owner/migration role.
   Không cho frontend truy cập DB trực tiếp. Worker cần đọc queue và ghi
   kết quả/progress; API chỉ mở các route trong server/app.js.
   Có thể tách role API và worker ở giai đoạn hardening production;
   role superuser local không phải cấu hình khuyến nghị cho production.

5. Review SQL trong server/db/migrations, backup DB nếu có dữ liệu và chạy
   migration trên staging trước. Dùng một file .env.production riêng trên máy
   vận hành, không commit, rồi chạy **thủ công**:

   ```sh
   RUN_PRODUCTION_MIGRATIONS=approved node --env-file=.env.production server/db/migrate.js
   node --env-file=.env.production server/db/seed.js
   ```

   File này chứa NODE_ENV=production và URL direct đúng môi trường.
   Không dùng --demo. Migration hiện tại chỉ tạo bảng/index/constraint;
   thay đổi phá dữ liệu về sau cần review riêng, không chạy trong build Vercel.
   Migration chỉ chạy một lần tại một thời điểm, không chạy đồng thời từ nhiều deploy.

6. Trong Vercel chọn Add New Project, nhập repo GitHub
   dothanhgiang56-maker/algoquest-graph-lab. Chọn đúng nhánh chứa thay đổi mới.
   Framework Vite, Node 24.x, build npm run build:web, output dist.
   Root Directory là gốc repo. Xem lại cấu hình trước thao tác Deploy.

7. Đặt DATABASE_URL, APP_ORIGIN, NODE_ENV=production, DB_POOL_MAX trong
   Production Environment Variables. Không cần đặt DIRECT_DATABASE_URL trong
   Function runtime. Preview dùng database/branch staging riêng và origin
   preview riêng, tuyệt đối không dùng database production để thử nghiệm.

8. Sau khi người dùng duyệt phát hành cụ thể, triển khai một bản preview/staging.
   Kiểm tra /api/health, đăng ký/login/logout, cookie Secure/HttpOnly/SameSite,
   profile private/public, refresh, và URL /profile/username. Không tự tắt
   CSRF kiểm tra origin để chữa lỗi tên miền.

9. Chuẩn bị host judge độc lập (phần dưới), cùng database nhưng môi trường riêng.
   /api/health trả judgeReady:true khi worker sẵn sàng. Nếu chưa có worker,
   người dùng vẫn đăng ký/login/xem hồ sơ; nộp bài trả lỗi rõ ràng, không giả Accepted.

10. Chấm một bài AC, một bài WA, nộp AC lần nữa để xác nhận không thưởng trùng.
    Kiểm tra backup/restore và theo dõi hạn mức. Chỉ promote production sau khi
    được đồng ý. Không dùng bản local demo seed làm dữ liệu production.

## Judge riêng: phần đã chuẩn bị và phần cần làm

Local đã chạy bộ chấm WASM trong tiến trình riêng và kiểm thử thực tế.
Dockerfile.judge đã chuẩn bị nhưng **chưa chạy Docker build**, vì máy không có Docker.

Lệnh tham khảo để kiểm thử container trên máy có Docker:

```sh
docker build -f Dockerfile.judge -t algoquest-judge .
docker run --rm --init --read-only --cap-drop=ALL \
  --security-opt=no-new-privileges --pids-limit=64 --memory=1536m --cpus=1 \
  --env-file .env.judge algoquest-judge
```

.env.judge chứa DATABASE_URL cho worker và NODE_ENV tương ứng, không đưa vào Git.
Khi database ở Docker Compose, dùng network nội bộ và host postgres:5432;
127.0.0.1 trong container không phải PostgreSQL trên máy host.
Chọn kết nối mạng đúng môi trường, chỉ cho coordinator đi tới DB.
Không mount Docker socket, thư mục cá nhân, source secret hoặc host root.
Compiler/runner con không nhận DATABASE_URL; không có filesystem/network WASI.

Trước một hệ thống thi công khai cần kiểm thử image, pin image digest,
giới hạn tổng memory/CPU, phân tách coordinator với sandbox executor bằng
network namespace/microVM, test ẩn đủ mạnh, giám sát queue, chính sách lưu source,
và backup định kỳ. Giữ schema submission/lease để thay engine mà không đổi frontend.
Không chạy unrestricted native C++ trong API/Vercel Functions.

