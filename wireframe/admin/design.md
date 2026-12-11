# Nihongo Cards · Mockup web admin MVP

Mở `wireframe/admin/index.html` trực tiếp trong trình duyệt, hoặc chạy từ repository root.

```sh
rtk proxy open wireframe/admin/index.html
```

Đăng nhập bằng `admin@nihongo.test` và mật khẩu `demo1234`. Dùng cùng mật khẩu với `learner@nihongo.test` hoặc `locked@nihongo.test` để xem thông báo từ chối. Mọi thay đổi và tệp ảnh chỉ tồn tại trong bộ nhớ của trang. Tải lại để khôi phục dữ liệu mẫu.

## Phạm vi

| Màn hình | Use case MVP |
|---|---|
| Đăng nhập, đăng xuất và tổng quan nội dung | AC03, AC05, AD01 |
| Danh sách bộ, thông tin bộ, biên tập và sắp xếp thẻ, xem trước hai mặt | AD02, AD03 |
| Chọn, thay, gỡ ảnh bìa và ảnh thẻ | AD04 |
| Xuất bản, lưu trữ, gỡ khẩn cấp và khôi phục về nháp | AD06 |
| Quản lý trạng thái tài khoản, cấp và thu hồi quyền admin | AD09, AD10 |
| Nhật ký chỉ đọc và bộ lọc | AD11 |

Form dùng cấp độ và chủ đề có sẵn. Tạo bộ mới luôn bắt đầu từ bản nháp. Trong bộ đã xuất bản, thẻ mới ở trạng thái Nháp đến khi được duyệt riêng. Tổng quan lấy số liệu trực tiếp từ các bộ và thẻ mẫu. Mockup mô phỏng cả xác thực lại và ràng buộc giữ ít nhất một admin hoạt động.

Phạm vi theo [Flashcard use cases](../../docs/flashcard-use-cases.md) và các giai đoạn PH02, PH04 trong [kế hoạch MVP](../../docs/flashcard-implementation-plan.md). Giao diện áp dụng màu, chữ, khoảng cách và góc bo từ [tài liệu Planz](../../docs/www.planz.ai-DESIGN.md), với điều hướng sidebar và bảng trên desktop.

Chọn English hoặc Tiếng Việt ở màn đăng nhập hoặc thanh trên cùng. Lựa chọn lưu trong trình duyệt. Khi xem trước, đổi bản ngôn ngữ của thẻ ngay trong hộp thoại. Có thể xuất bản khi đã có một bản nghĩa và nhận cảnh báo nếu thiếu bản còn lại.

## Kiểm thử

```sh
rtk proxy node --test wireframe/admin/admin.test.cjs
rtk proxy node wireframe/admin/dom.test.cjs
```

Bài kiểm thử DOM dùng Chrome headless. Có thể đặt `CHROME_PATH` nếu Chrome được cài ở vị trí khác.
