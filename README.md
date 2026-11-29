# AlgoQuest

Không gian học thuật toán bằng React, Vite, Tailwind CSS và lucide-react. Chọn một thuật toán, chạy mô phỏng từng bước, giải bài C++ và theo dõi thành tích trên cùng giao diện.

## Phạm vi hiện tại

Đợt nâng cấp này tập trung vào giao diện và trải nghiệm học, theo yêu cầu làm UX/UI trước. **Chưa triển khai database, đăng ký, đăng nhập hay hồ sơ tài khoản.** Tiến độ hiện được lưu trong trình duyệt trên thiết bị đang dùng, không đồng bộ giữa thiết bị. Không cần API key hoặc dịch vụ trả phí.

## Chạy dự án

Yêu cầu Node.js 22 trở lên và npm.

```sh
npm ci
npm run dev
```

Mở địa chỉ được in trong terminal, mặc định là `http://127.0.0.1:5173/`.

```sh
npm test
npm run build
npm run preview
```

Không có bước khởi tạo database, migration, seed hoặc `.env` trong giai đoạn giao diện này. `npm ci` tải thư viện từ npm; quá trình học và chấm bài không cần dịch vụ AI hoặc máy chủ bên ngoài. Dự án chưa cấu hình lệnh lint hay TypeScript.

## Giao diện và điều hướng

- **Dashboard:** 5 thẻ thuật toán, có tìm kiếm và lọc theo Searching / Graphs / Arrays. Toàn bộ thẻ bấm được bằng chuột hoặc bàn phím.
- **Simulator:** tự mở đúng thuật toán từ URL, có giải thích, độ phức tạp, điều khiển bước và tốc độ. Không còn thanh chọn Algorithm / Graph Lab.
- **Quests:** 19 bài, lọc theo thuật toán, độ khó, trạng thái và từ khóa. Cửa sổ bài tập chia đề/code trên desktop; trên màn hình nhỏ có tab Problem và Code & tests. Code đang soạn được giữ trong phiên trình duyệt.
- **Achievements:** 11 thành tích với tiến độ, trạng thái khóa/mở và ngày mở khóa, được tính từ những bài đã chấm thành công.
- **Rewards:** giữ cửa hàng BYTE và các collectible đã có. Thành tích chuyển sang trang Achievements; không hiển thị xác minh blockchain mô phỏng.
- Thanh điều hướng bên trái chuyển thành thanh dưới trên điện thoại. Các nút, biểu mẫu và cửa sổ có trạng thái focus; hiệu ứng tôn trọng reduced motion.

Các URL có thể mở trực tiếp, tải lại và dùng nút Back/Forward:

| Màn hình                    | Đường dẫn sau tên miền                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| Dashboard                   | `#dashboard`                                                                                    |
| Binary Search               | `#simulator/binary-search`                                                                      |
| DFS                         | `#simulator/dfs`                                                                                |
| BFS                         | `#simulator/bfs`                                                                                |
| Dijkstra                    | `#simulator/dijkstra`                                                                           |
| Prefix Sum và C++ tùy chỉnh | `#simulator/prefix-sum`                                                                         |
| Tất cả bài tập              | `#quests`                                                                                       |
| Bài tập một thuật toán      | `#quests/dfs`, `#quests/bfs`, `#quests/dijkstra`, `#quests/binary-search`, `#quests/prefix-sum` |
| Thành tích                  | `#achievements`                                                                                 |
| Collectible                 | `#rewards`                                                                                      |

URL cũ `#simulator`, `#quests` và `#rewards` vẫn hoạt động. `#simulator` mặc định mở Prefix Sum.

## Mô phỏng

**Binary Search:** nhập 1–20 số nguyên đã sắp xếp và mục tiêu. Mô phỏng tính các bước từ dữ liệu này, chỉ rõ lo/mid/hi, vùng loại bỏ và kết quả tìm thấy/không tìm thấy. Có Play/Pause/Replay, tiến/lùi, Reset và tốc độ. Dữ liệu không hợp lệ có thông báo và không thay thế lần mô phỏng hợp lệ trước đó.

**DFS / BFS / Dijkstra:** giữ canvas chỉnh đỉnh/cạnh, hướng cạnh, trọng số, chọn điểm đầu/cuối, kéo thả, zoom, fit, auto layout, code editor, bảng biến, frontier, khoảng cách và đường đi. Mỗi thuật toán giữ bản nháp đồ thị/code riêng trong phiên. BFS mặc định dùng đồ thị không trọng số; Dijkstra dùng trọng số không âm.

Các đồ thị chạy từ code thật trong tập con JavaScript được thông dịch bằng Acorn trong Worker. Không dùng tên thuật toán để phát animation định sẵn. [Hướng dẫn API và giới hạn](src/graph/README.md).

**Prefix Sum:** giữ mô phỏng chạy tổng và truy vấn đoạn. Nút **Load code** tiếp tục mở công cụ C++ hiện có: Compile & run chạy Clang/libc++/WASI trong Worker; Simulate code tạo trace cho tập con C++ được hỗ trợ. Ví dụ có tìm max, bubble sort, binary search và C++26 pack indexing. Biên dịch C++ và trace C++ là hai khả năng khác nhau; trace không hỗ trợ mọi cú pháp mà Clang biên dịch được.

## Bài tập và chấm bài

Ba bài Prefix Sum cũ được giữ lại. Các bài mới gồm:

| Nhóm          | Bài tập                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Binary Search | Find the Target                                                                                |
| DFS           | Into the Depths; Who's Next?; Separate Worlds; Full Circle; A Way Through                      |
| BFS           | One Layer at a Time; Your Place in Line; The Shortest Way; Count the Hops; Across the Grid     |
| Dijkstra      | The Cost of a Journey; Every Destination; Leave a Trail; Beyond Reach; One Source, Many Routes |

Mỗi bài có đề, định dạng input/output, giới hạn, ví dụ, gợi ý, yêu cầu kết quả, độ khó, XP/BYTE và các test công khai. Các bài đồ thị quy định rõ thứ tự duyệt và cách xử lý hòa để đáp án xác định.

Nộp bài dùng lại bộ chấm C++ hiện có: biên dịch một lần, chạy từng test trong Worker/WASI riêng và đối chiếu các token số nguyên. Thời hạn biên dịch 120 giây; mỗi test có giới hạn 2 giây, 64 MiB bộ nhớ tuyến tính và 4 KiB output. Có thông báo tiến độ, Cancel run, lỗi biên dịch, kết quả từng test và bài nộp gần nhất. Đóng cửa sổ bài tập hủy lần chấm đang chạy.

Chỉ vượt toàn bộ test mới được ghi hoàn thành. XP/BYTE chỉ thưởng một lần cho mỗi bài, kể cả nộp lặp. Test và dữ liệu được xử lý trong trình duyệt, phù hợp học và luyện tập; đây chưa phải hệ thống thi có xác thực máy chủ.

## Thành tích và lưu tiến độ

- Prefix Explorer: hoàn thành cả 3 bài Prefix Sum.
- Search Party: hoàn thành bài Binary Search đầu tiên.
- DFS Beginner / BFS Beginner / Shortest Path Beginner: hoàn thành bài đầu tiên của nhóm tương ứng.
- Deep Explorer / Level Explorer / Path Finder: hoàn thành 5 bài của nhóm tương ứng.
- DFS Master / BFS Master / Dijkstra Master: hoàn thành tất cả bài của nhóm tương ứng.

Mỗi nhóm đồ thị hiện có 5 bài nên mốc 5 bài và mốc hoàn thành cả nhóm sẽ mở cùng lúc. Cơ chế đánh giá tập trung có thể mở rộng theo danh mục bài tập về sau.

Tiến độ dùng tiếp khóa `algoquest:v1`: completed, xp, bytes, owned, attempts và achievements. Dữ liệu cũ, số dư và collectible được đọc tương thích; Prefix Explorer cũ được nhận lại từ ngày hoàn thành. Một lần ghi lưu đồng thời bài nộp và phần thưởng; Web Locks tuần tự hóa thay đổi giữa các tab khi trình duyệt hỗ trợ.

Level = 1 + floor(XP / 100). Ngày mở thành tích lấy từ ngày hoàn thành bài đạt ngưỡng, không lấy ngày tải lại giao diện. Reset progress có xác nhận trước khi xóa tiến độ tại thiết bị; Reset trong Simulator chỉ đưa mô phỏng về đầu.

## Các tệp chính

- `src/algorithms.js`, `src/navigation.js`: danh mục thuật toán và URL.
- `src/Dashboard.jsx`, `src/AlgorithmVisual.jsx`: thư viện thẻ và hình minh họa SVG.
- `src/Simulator.jsx`, `src/BinarySearchSimulator.jsx`, `src/binary-search.js`: chọn đúng mô phỏng và Binary Search.
- `src/graph/GraphSimulator.jsx`: mô phỏng đồ thị và bản nháp theo thuật toán.
- `src/Challenges.jsx`: danh mục bài, cửa sổ giải bài, thành tích và Rewards.
- `src/learning/quests.js`, `src/learning/achievements.js`: đề/test mới và điều kiện mở thành tích.
- `src/model.js`, `src/judge/`: tiến độ cục bộ và bộ chấm C++.
- `src/main.jsx`, `src/experience.css`: khung ứng dụng, điều hướng và giao diện responsive.
- `tests/learning.test.mjs`: tính đúng của đề mới, Binary Search, URL, tương thích dữ liệu và chống thưởng lặp.

## Build và phát hành

`npm run build` tạo ứng dụng tĩnh tại `dist/` với đường dẫn tài nguyên tương đối cho GitHub Pages. Workflow `.github/workflows/deploy-pages.yml` build và deploy khi push lên `main`; repo dùng Pages source **GitHub Actions**.

Build cũng tạo `dist/AlgoQuest.html`, nhúng giao diện và bộ công cụ C++ để mở bằng Chrome/Edge từ đĩa. Dữ liệu trình duyệt phụ thuộc origin/đường dẫn tệp; bản trên localhost, GitHub Pages và tệp HTML có kho tiến độ riêng.

## Kiểm tra đợt giao diện

`npm test`: 24 bài kiểm tra đạt, gồm 18 bài cũ và 6 bài cho luồng học mới. Kiểm tra mới đối chiếu đáp án bằng duyệt độc lập/Floyd–Warshall, Binary Search ở biên và khi không có mục tiêu, route cũ/mới, dữ liệu tiến độ cũ, thành tích và nộp lặp.

Trên trình duyệt đã chạy lời giải C++ thực tế cho DFS traversal, BFS grid và Dijkstra all-distances: 12/12 test đạt. Nộp lại DFS giữ nguyên XP; tải lại trang giữ kết quả và thành tích. Đã xem giao diện desktop 1280px, tablet 768px và mobile 390px; các trang được kiểm tra không tràn chiều ngang. Không ghi nhận lỗi JavaScript trong lượt kiểm tra này.

Các kiểm tra bổ sung sau cùng được ghi trong [báo cáo giao diện](docs/UI-REDESIGN.md).
