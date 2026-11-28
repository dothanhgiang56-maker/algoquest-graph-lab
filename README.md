# AlgoQuest

Prototype học Prefix Sum bằng React, Vite, Tailwind CSS và lucide-react. Giao diện dùng tiếng Anh. Tiến trình lưu trên trình duyệt tại khóa `algoquest:v1`.

## Graph Lab

Mở **Simulator → Graph Lab** để tạo đồ thị và chạy BFS, DFS hoặc Dijkstra. Có thể sửa đỉnh/cạnh, trọng số, hướng cạnh, chọn điểm đầu/cuối, kéo thả, thu phóng và theo dõi từng bước. Editor đồ thị dùng **tập con JavaScript**, bộ phân tích AST Acorn và API `graph`/`viz`; không nhận diện tên thuật toán để phát animation. Bảng biến, Queue/Stack, khoảng cách và đường đi lấy từ lần thực thi code thực tế trong Worker có giới hạn tài nguyên. Công cụ C++ và Prefix Sum cũ ở tab **Algorithm**.

Xem [hướng dẫn Graph Lab](src/graph/README.md) và [báo cáo kiểm thử](src/graph/VERIFICATION.md). Bản HTML ngoại tuyến bao gồm cả Graph Lab. `npm test` hiện chạy 18 kiểm thử, gồm 8 kiểm thử cũ và 10 kiểm thử đồ thị.

## Trình diễn ngay

Mở **dist/AlgoQuest.html** bằng Microsoft Edge hoặc Chrome. Tệp đã nhúng JavaScript, CSS, font và hình minh họa. Có thể chép riêng tệp này sang máy trình diễn và mở khi máy mất mạng.

1. Chọn **Start Quest** trên Dashboard. Dùng **Play** để chạy hoặc **Next Step** để giải thích từng phép tính.
2. Ở bước 9, tổng đang là 7 và `pre[2]` còn trống. Bước 10 ghi giá trị 7. **Previous Step** khôi phục chính xác bước 9.
3. Ở bước 17, đọc `pre[4] − pre[1] = 15 − 6 = 9` và đối chiếu với `1 + 5 + 3 = 9`.
4. Trong **Quests**, mở một thử thách, nhập chương trình C++26 và chọn **Submit solution**. Mở từng ca kiểm thử để xem input, expected output, actual output và nguyên nhân lỗi. Vượt qua toàn bộ ca của bài để nhận XP và BYTE.
5. Hoàn thành cả ba để nhận **Prefix Explorer**, 250 XP và tổng cộng 450 BYTE. Chọn **View Achievement** để xem mã xác minh mô phỏng và đổi ba collectible.
6. Dùng **Reset Demo** ở cuối sidebar hoặc trong menu trên mobile để chuẩn bị lượt trình diễn mới. **Reset** bên trong Simulator chỉ đưa mô phỏng về bước 1.

Để tiếp tục một lượt học, dùng cùng trình duyệt và cùng địa chỉ hoặc đường dẫn tệp.

## Quản lý máy chấm

Dữ liệu đề và phần thưởng nằm trong `src/model.js`. Mỗi ID Quest liên kết tới một bộ ca công khai trong `src/judge/suites.js`. Mỗi ca có dạng `[tên, input, expectedOutput]`. Khi thêm hoặc sửa ca, cập nhật `version` của bộ đề và chạy `npm test`. Bài Range Sum dùng một đoạn đóng, Multiple Range Queries dùng nhiều đoạn trên cùng mảng và Subarray Sum đếm đoạn con liên tiếp có tổng bằng mục tiêu. Chỉ các token số nguyên và thứ tự câu trả lời được so sánh. Dấu cách và xuống dòng được chấp nhận.

Clang biên dịch một lần cho mỗi lần nộp. Mỗi ca chạy trong một Web Worker và một WASI instance riêng, với stdin/stdout/stderr cục bộ. Giới hạn chương trình là 64 MiB bộ nhớ tuyến tính, 2 giây mỗi ca và tổng cộng 4 KiB stdout/stderr. Mã nguồn tối đa 16.000 ký tự, thời hạn biên dịch 120 giây. Đóng dialog sẽ hủy lần chấm đang chạy.

Trình duyệt lưu bài nộp gần nhất của từng Quest trong trường tùy chọn `attempts` của khóa `algoquest:v1`, cùng một lần ghi với tiến trình và phần thưởng. Mở lại dialog để xem kết quả đã lưu. Lần nộp sai sau khi đã đạt vẫn được ghi nhận, thành tích và số dư đã kiếm được được bảo toàn. Máy chấm dùng cho luyện tập ngoại tuyến với test công khai. Người kiểm soát trình duyệt có thể đọc test và sửa localStorage.

**Kiểm thử Judge System.** Trên Edge ở localhost và trên tệp HTML mở khi tắt mạng, ba lời giải đúng đạt tổng cộng 15/15 ca. Ba lời giải chỉ in đáp án ví dụ đạt 1/5 ca mỗi bài. Đã kiểm tra số âm, số 0, tổng 64-bit, kết quả sai định dạng, lỗi cú pháp, chương trình trap, timeout, vượt giới hạn output và giới hạn tăng bộ nhớ WASM. Các lượt kiểm tra bao gồm đọc lại kết quả sau reload, dữ liệu tiến trình từ phiên bản trước, nộp lặp, mở khóa achievement và đổi đủ ba vật phẩm. Lệnh `npm test` hiện chạy 18 test, gồm cả Graph Lab. Build production thành công. Dự án chưa cấu hình lệnh lint.

## Mô phỏng mã C++ của bạn

Trong **Simulator → Load code**, nút **Compile & run** dùng Clang 22.1.8 để biên dịch và chạy chương trình có `main()` trong một Web Worker. Mặc định là **C++26 (preview)** với cờ `-std=c++26`. Chọn **C++23** để dùng `-std=c++23`. Trình biên dịch, linker và thư viện libc++/WASI đều nằm trong bản bàn giao. Lần biên dịch đầu tiên nạp toolchain khi cần. Bản HTML độc lập cũng đã nhúng bộ công cụ này.

Để thử tính năng mới, chọn **Insert example → C++26 pack indexing → Compile & run**. Kết quả là `42`. Có thể nhập văn bản cho chương trình ở **Standard input**, xem output, exit code và chẩn đoán của Clang. Nút **Stop** kết thúc tác vụ đang chạy. Mục tiêu biên dịch là `wasm32-wasi`; các tính năng ngôn ngữ và thư viện phụ thuộc Clang/libc++ được đóng gói. Header tương thích `bits/stdc++.h` tập hợp các header chuẩn thường dùng trong Competitive Programming.

**Simulate code** tạo snapshot cho tập con C++ mô tả bên dưới. Bộ điều khiển bước và highlight biến áp dụng cho chế độ này.

1. Mở **Simulator → Load code**. Dán các câu lệnh hoặc một chương trình có `int main()`. Có thể chọn ví dụ tìm giá trị lớn nhất, bubble sort hoặc binary search trong **Insert example**.
2. Nếu dùng `cin`, nhập các số nguyên cách nhau bằng dấu cách hoặc xuống dòng trong **Standard input**. Chọn **Simulate code** để tạo các bước từ chính mã và dữ liệu này.
3. Dùng **Next Step**, **Previous Step**, **Play**, **Pause** và **Reset**. Ô cyan biểu thị lần đọc, ô tím biểu thị lần ghi. Mỗi bước lưu dòng nguồn, biến đang trong phạm vi, giá trị mảng, lượng input đã đọc và nội dung `cout`. Các bước lặp có thể quay lại cùng một dòng mã.
4. **Edit code** cho phép sửa chương trình và chạy lại. **Back to Prefix Sum** quay về bài học. Mã đã áp dụng và input được giữ khi tải lại trong cùng tab. **Reset Demo** xóa cả chương trình tùy chỉnh của tab.

Bộ mô phỏng chạy ngoại tuyến với một tập con C++ cho thuật toán số nguyên. Hỗ trợ `int`, `long long`, `bool`, mảng một chiều, `vector`, `if/else`, `for`, `while`, `break`, `continue`, `cin/cout`, `min`, `max`, `abs`, `swap`, `size()` và `push_back()`. Dùng `++` và `--` trong câu lệnh riêng hoặc phần cập nhật của `for`. Giới hạn mỗi trace là 1.500 bước, mỗi mảng hoặc vector là 128 phần tử. Phép tính số nguyên nằm trong miền chính xác ±(2⁵³ − 1). Hàm tự định nghĩa, đệ quy, con trỏ và các thư viện C++ khác nằm ngoài phạm vi phiên bản này.

Biểu thức hỗ trợ hằng số thập phân, `pow()`, `sqrt()` và ép kiểu `int(...)`. Ví dụ `kt = int(pow(a, 0.5));` cho `kt = 10` với `a = 100` và `kt = 31` với `a = 1000`.

Lỗi cú pháp, thiếu input, truy cập ngoài mảng và vòng lặp vượt giới hạn hiển thị ngay trong trình soạn thảo. Có thể sửa rồi chạy lại hoặc nhấn Escape để trở về lần mô phỏng trước.

## Chạy từ mã nguồn

Trong thư mục chứa `package.json`, dùng Node.js 22.12 trở lên và npm.

```sh
npm ci
npm test
npm run dev
```

Mở địa chỉ Local do Vite in ra trong terminal. Sau lần cài dependency đầu tiên, các lệnh chạy và build sử dụng tài nguyên cục bộ.

```sh
npm run build
npm run preview
```

Build tạo ứng dụng tĩnh trong `dist/` và bản trình diễn độc lập `dist/AlgoQuest.html`. Máy dùng để bàn giao chạy Node.js 26.13.1, npm 11.20.0 và Vite 6.4.6. Lệnh build đã hoàn tất với exit code 0.

## Kết quả kiểm thử trực tiếp

Đã chạy bằng Microsoft Edge headless với Playwright, trên máy chủ local và trên tệp HTML mở từ ổ đĩa. Các ca kiểm thử dùng hồ sơ trình duyệt riêng.

| Luồng | Kết quả quan sát |
| --- | --- |
| Dashboard → Simulator | Start Quest dùng được bằng Enter. Bước 1 vô hiệu hóa Previous Step. |
| Tua lùi | Bước 10 → 9 trả `pre[2]` về “—”, giữ `sum = 7` và chọn dòng 3. |
| Phát mô phỏng | Pause giữ nguyên bước sau 2,1 giây. Next Step khi đang phát dừng autoplay. Rời màn hình dừng timer và quay lại giữ đúng bước. |
| Truy vấn cuối | Bước 17 cho `pre = [2, 6, 7, 12, 15]`, kết quả 9 và phép cộng đối chiếu đúng. Play, Next Step đều bị vô hiệu hóa. |
| Easy và Daily Quest | Hai lần bấm hoàn thành liên tiếp chỉ nhận 50 XP, 100 BYTE, tiến độ 1/3. Mở lại và tải lại vẫn giữ nguyên. Daily Quest hiển thị Completed today. |
| Đổi avatar | Số dư giảm từ 100 về 0. Avatar vẫn là Owned sau reload. Vật phẩm thiếu tiền bị khóa và ghi rõ phần còn thiếu. |
| Medium và Hard | Sau khi đã mua avatar, số dư là 350 BYTE, 250 XP, Level 3, tiến độ 3/3. Popup mở khóa dẫn đến Rewards. Refresh giữ nguyên transaction ID và popup không tự mở lại. |
| Hai vật phẩm cuối | Đổi hết 350 BYTE, cả ba vật phẩm hiển thị Owned. |
| Hai loại Reset | Reset trong Simulator giữ toàn bộ tiến trình học. Escape hủy dialog Reset Demo. Xác nhận Reset Demo trên mobile trả về Dashboard ban đầu, dừng timer và giữ khóa localStorage của ứng dụng khác. |
| Ngày và dữ liệu lỗi | Cả khóa hoàn thành từ ngày trước hiển thị Course complete. JSON hỏng trả về Level 1 và 0/3. |
| Bố cục và ngoại tuyến | Đã chụp và xem Dashboard, Simulator ở 390 px và 1440 px. Cả hai kích thước đều vừa chiều ngang. Các lượt kiểm thử bật reduced motion, chặn HTTP ngoài localhost và ghi nhận 0 yêu cầu ra ngoài, 0 lỗi JavaScript. |
| C++ tùy chỉnh | Trên localhost và HTML ngoại tuyến, đã chạy bubble sort ra `1 2 3 4 5`, binary search với input 9 ra chỉ số 4 và chương trình dán mới dùng `cin`, `swap`, `cout` ra `5 8`. |
| Điều khiển của mã tùy chỉnh | Đã kiểm tra highlight dòng và hai ô bị hoán đổi, lùi qua cin/swap/cout, Play/Pause, tự dừng cuối, Reset, sửa mã lỗi, Escape, reload và chuyển về Prefix Sum. Ở 390 px, vùng mảng tự cuộn tới ô 99 mà trang vẫn vừa chiều ngang. |
| Trình biên dịch | Trên Edge qua localhost và tệp HTML với mạng tắt, C++26 chạy ví dụ pack indexing ra 42 và trả `__cplusplus = 202400L`. C++23 báo lỗi cú pháp đó, trả `__cplusplus = 202302L` và chạy được `std::expected`, hàm đệ quy và stdin. Đã kiểm tra `ranges::sort`, mã thoát 2, dừng chương trình đang chạy, biên dịch lại và chuyển về mô phỏng. |
