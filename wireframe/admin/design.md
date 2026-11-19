# Wireframe admin quản lý nội dung

- **Ngày:** 2026-11-19
- **Trạng thái:** Chờ người dùng review spec
- **Nguồn:** `docs/flashcard-implementation-plan.md` (PH02), `docs/flashcard-use-cases.md` (AD01–AD06)

## Mục tiêu

Tạo một HTML mockup độc lập để chốt luồng admin quản lý nội dung chính thức trước khi triển khai UI Vue. Mockup bắt đầu ở đăng nhập giả lập, rồi cho admin tạo bộ có Kanji, Hiragana và ảnh, xem trước như người học, sau đó xuất bản.

## Hướng đã chọn

Chọn **A — sidebar cố định + vùng làm việc chính**. Giữ giao diện sáng, gọn, trung tính; dùng dữ liệu mẫu có thật như bộ N5 và từ vựng Nhật, thay vì lorem ipsum. Không dựng các hướng B/C sau khi người dùng chọn A.

## Deliverable

- `wireframe/admin/index.html` — mockup HTML/CSS/JS.
- `wireframe/admin/README.md` — cách mở và phạm vi mô phỏng.
- `wireframe/app/` và `wireframe/web/` — được tạo làm chỗ dành sẵn; chưa dựng wireframe trong lần này.

## Cấu trúc và luồng

1. **Đăng nhập giả lập:** form email/mật khẩu đưa vào dashboard bằng dữ liệu demo; không xác thực thật.
2. **Tổng quan:** số bộ nháp, đã xuất bản và tổng số thẻ; danh sách bộ vừa cập nhật; lỗi một chỉ số không làm ẩn điều hướng.
3. **Danh sách bộ:** tìm kiếm, lọc theo nháp/đã xuất bản/đã lưu trữ, tạo bộ và mở chỉnh sửa.
4. **Biên tập bộ:** tên, mô tả, một cấp độ, một chủ đề seed và ảnh bìa.
5. **Biên tập thẻ:** thêm/sắp xếp thẻ với Kanji, cách đọc Hiragana, nghĩa, ví dụ, ghi chú nội dung và ảnh; xem rõ trạng thái nháp. Chỉ xóa thẻ nháp chưa có lịch sử; thẻ đã có lượt học chỉ được lưu trữ.
6. **Xem trước:** trình bày theo mặt thẻ người học và checklist điều kiện xuất bản. Bộ rỗng hoặc không có thẻ hợp lệ không thể xuất bản trong mockup.
7. **Vòng đời nội dung:** lưu nháp, xuất bản, lưu trữ, khôi phục và gỡ khẩn cấp. Lưu trữ và gỡ khẩn cấp có xác nhận riêng; gỡ khẩn cấp yêu cầu lý do. Khôi phục không tự xuất bản nội dung chưa duyệt.

Sidebar chỉ có **Tổng quan** và **Bộ thẻ**; thao tác ảnh nằm trong form bộ/thẻ. Phiên bản này giả định admin đã được cấp quyền sau khi đăng nhập.

## Tương tác của mockup

- Điều hướng giữa các màn hình; tìm kiếm/lọc danh sách; thêm, sửa, xóa thẻ nháp chưa có lịch sử và đổi thứ tự.
- Form báo lỗi trường bắt buộc; lưu/xuất bản hiển thị trạng thái đang xử lý rồi thông báo kết quả.
- Chọn ảnh chỉ mô phỏng tên tệp/xem trước, không tải tệp lên.
- Các hành động lưu trữ, khôi phục và gỡ nội dung có hộp xác nhận phù hợp.
- Tất cả thay đổi chỉ nằm trong trạng thái trang; tải lại sẽ khôi phục dữ liệu mẫu.

## Ngoài phạm vi

- Kết nối Supabase, đăng nhập/phân quyền thật, lưu dữ liệu, upload hoặc xóa ảnh thật.
- Quản lý tài khoản/role/audit (PH04), báo lỗi nội dung, import CSV, quản lý danh mục động và thống kê vận hành nâng cao (P1).
- Bộ/thẻ cá nhân, ghi chú riêng của người học và giao diện học.
- Triển khai UI Vue hoặc thay đổi cấu trúc production của `web/`.

## Tiêu chí nghiệm thu

- Có thể đi hết luồng đăng nhập giả lập → tạo bộ → thêm thẻ Kanji/Hiragana có ảnh → xem trước → xuất bản.
- Trạng thái nháp, đã xuất bản, lưu trữ và gỡ khẩn cấp dễ phân biệt; lưu trữ không bị nhầm với gỡ khẩn cấp.
- Form thiếu dữ liệu chặn xuất bản và nêu rõ phần cần sửa.
- Các thao tác chính có phản hồi; mockup không gọi API và không làm lộ dữ liệu thật.
- HTML/CSS/JS độc lập, mở trực tiếp trong trình duyệt; không thêm package hay build step.
