> Báo cáo giai đoạn UX/UI trước đây. Trạng thái database/tài khoản hiện tại xem [ARCHITECTURE.md](ARCHITECTURE.md) và [LOCAL-DEVELOPMENT.md](LOCAL-DEVELOPMENT.md).

# UX/UI update — 28/11/2026

Thực hiện trực tiếp trong dự án React/Vite hiện có. Theo yêu cầu mới nhất của người dùng, database, đăng nhập/đăng ký và hồ sơ tài khoản được hoãn. Không thêm dịch vụ hoặc thư viện chạy ứng dụng mới.

## Kết quả

- Dashboard ưu tiên tìm và chọn thuật toán, với 5 thẻ nhấn được toàn bộ.
- URL theo thuật toán mở đúng simulator, hỗ trợ refresh và lịch sử điều hướng. Bỏ thanh Algorithm / Graph Lab.
- Binary Search có dữ liệu nhập, kiểm tra mảng đã sắp xếp, trace thật và các nút điều khiển.
- Các mô phỏng đồ thị và công cụ Prefix Sum/C++ hiện có được tích hợp trong luồng mới.
- Danh mục Quests có 19 bài đầy đủ: 3 Prefix Sum cũ, 1 Binary Search, 5 DFS, 5 BFS, 5 Dijkstra.
- Bố cục giải bài gồm đề, ví dụ, code, tiến độ biên dịch và kết quả test. Mobile có tab Problem / Code & tests và giữ bản nháp code trong sessionStorage.
- Achievements có 11 mốc mở tự động từ kết quả chấm. Giữ Rewards và tiến độ cũ tại localStorage.
- Thống nhất sidebar/bottom navigation, màu nhấn, typography, filter, trạng thái trống và focus. Không có UI đăng nhập hoặc tài khoản giả.

## Kiểm tra

- `npm test`: 24/24 đạt.
- `npm run build`: thành công, xuất ứng dụng tĩnh và HTML độc lập.
- C++ thực tế trên trình duyệt: DFS traversal 4/4, BFS grid 4/4, Dijkstra all-distances 4/4.
- Nộp lặp DFS không thưởng lại XP; thành tích và kết quả còn sau khi refresh.
- Bài Binary Search chỉ in đáp án cố định được báo Failed (2/5), không cộng XP/BYTE. Code được giữ khi đóng/mở lại cửa sổ bài tập; đã kiểm tra tab Problem / Code & tests trên mobile.
- Tìm kiếm có/không có kết quả; lọc nhóm thuật toán; mở đúng BFS/DFS/Binary Search; không còn thanh mode cũ.
- Kiểm tra tiến/lùi BFS và Binary Search; Binary Search tự chạy tới kết quả không tìm thấy.
- Công cụ C++ cũ vẫn tạo được trace từ ví dụ tìm max và quay lại Prefix Sum; kiểm tra Next Step của Prefix Sum hoạt động.
- Quan sát desktop 1280px, tablet 768px, mobile 390px. Các trang đã kiểm tra vừa chiều ngang. Không ghi nhận lỗi JavaScript.

## Giới hạn đúng phạm vi

Tiến độ chỉ nằm trong trình duyệt hiện tại và có thể bị người dùng chỉnh sửa; chưa có tài khoản, đồng bộ hoặc xác minh máy chủ. Bộ chấm dùng test công khai cho luyện tập. Đây là giai đoạn giao diện và hệ thống học cục bộ; chưa phải giai đoạn database/authentication.
