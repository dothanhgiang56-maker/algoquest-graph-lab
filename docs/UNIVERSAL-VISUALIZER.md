# Universal 2D Code Visualizer

Simulator dùng ba lớp độc lập, không gắn renderer với tên thuật toán:

1. **Safe tracing** — C++ subset, JavaScript và pseudocode được phân tích thành AST,
   thực thi trong Web Worker với giới hạn cứng 1.000 bước, 100.000 phép tính,
   64 tầng gọi hàm, 8.000 ký tự input/output và timeout 5 giây. JavaScript không
   dùng `eval`/`Function` và không được truy cập DOM, network, storage hoặc import.
2. **Universal trace JSON** — mọi ngôn ngữ xuất cùng `TraceStep`: `step`, `line`,
   `action`, `variables`, `changedVars`, `arrays`, `graphs`, `callStack`,
   `consoleOutput`, `inputConsumed`. Đây là hợp đồng duy nhất của UI.
3. **Automatic 2D renderer** — UI tự chọn bảng biến, mảng 1D, ma trận 2D, graph
   SVG, call stack và console từ dữ liệu trace. Không có nhánh riêng cho sort,
   search, traversal hay một thuật toán cụ thể.

Các trang Binary Search, DFS, BFS và Dijkstra đều nạp sẵn một chương trình C++
và input mẫu qua cùng pipeline ở trên. Nút **Load C++ code** mở đúng mã nguồn
của thuật toán đang xem; người học có thể sửa code/input rồi bấm **Simulate
code** để tạo lại toàn bộ trace. Prefix Sum vẫn giữ bài hướng dẫn trực quan sẵn
có và dùng chung cửa sổ nhập code khi người học muốn chạy chương trình riêng.

## Ngôn ngữ

- C++ subset: `int`, `long long`, `double`, `bool`, `string`, mảng 1D/2D,
  `vector`, `queue`, `stack`, hàm/đệ quy scalar, `for`/`while`, `if`/`else`,
  `swap`, `cin`/`cout` và các hàm toán học thông dụng.
- JavaScript subset: primitive, mảng 1D/2D, hàm/đệ quy, loop/branch,
  `console.log`, `Math`, `read()`/`input()` và các method array an toàn.
- Pseudocode: `LET`, `SET`, `INPUT`, `PRINT`, `IF/ELSE/END IF`,
  `WHILE/END WHILE`, `FOR ... FROM ... TO ...`, `FUNCTION` và `RETURN`.

Những chương trình cần pointer, class/template phức tạp, filesystem, thread,
network hoặc toàn bộ C++ standard library vẫn dùng **Compile & run** thay vì
step visualizer. Compile & run là chức năng khác và không làm yếu sandbox trace.

## Offline

`npm run build` tạo `dist/AlgoQuest.html`. Bundle một tệp ưu tiên Worker; nếu
trình duyệt không cho tải module worker từ file đơn, nó chuyển sang cùng AST
interpreter có guardrail trong event-loop task. Tài khoản và server judge vẫn
cần API, nhưng visualizer hoạt động offline.
