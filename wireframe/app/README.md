# Nihongo Cards · Mobile MVP mockup

Mockup HTML tương tác cho **34 màn hình**, giao diện tiếng Việt, sáng/tím đồng bộ mockup admin. Không cần package, build step hoặc kết nối mạng.

## Mở bản mockup

Mở `wireframe/app/index.html` bằng Chrome, Safari hoặc trình duyệt hiện đại. Có thể dùng lệnh từ repository root:

```sh
rtk proxy open wireframe/app/index.html
```

Desktop hiển thị app trong khung điện thoại 390px, danh mục màn ở bên trái. Trên mobile, app dùng toàn chiều rộng; mở **Review ＋** phía trên để chọn màn hoặc tình huống.

- Mặc định đang xem người học **Minh Anh**. Tài khoản giả: `demo@nihongo.test` / `demo1234`.
- **Xem khách** xóa dữ liệu riêng trong bộ nhớ demo và mở Khám phá. **Người học** mở lại dữ liệu người học mẫu.
- **Reset dữ liệu mẫu** hoặc tải lại trang sẽ khôi phục dữ liệu ban đầu. Không lưu vào localStorage/cookie/database.
- Chỉ nhập thông tin giả. Các luồng đăng nhập/đăng ký/mật khẩu không dùng dịch vụ xác thực thật.
- Mỗi màn có URL hash, ví dụ `index.html#/deck?id=n5`, `index.html#/library?scope=archived`, `index.html#/reset-password?scenario=expired-link`.
- Khi mở trực tiếp màn học, mockup chuẩn bị phiên mẫu. Màn kết quả chưa có phiên hoàn tất hiển thị **kết quả minh họa**, không cộng vào thống kê.

## Ba luồng review chính

1. **Khách → học:** Xem khách → Khám phá → chi tiết bộ → Học thử → lật và chuyển tối đa 5 thẻ → tạo tài khoản hoặc đăng nhập → thêm bộ → học mới/ôn → tự đánh giá → kết quả. Lượt thử không trở thành tiến độ thật trong demo. Đăng ký xong chuyển Đăng nhập, không có xác minh email.
2. **Nội dung riêng:** Thư viện → Tự tạo → Tạo bộ → thêm thẻ Kanji/cách đọc/nghĩa/ảnh → xem trước hai mặt → lưu → học → viết ghi chú → lưu trữ/khôi phục. Thẻ chưa học có thể xóa; thẻ đã học chuyển sang lưu trữ. Khôi phục bộ không tự khôi phục thẻ lưu trữ riêng.
3. **Tài khoản:** Quên mật khẩu → thông báo chung → mở liên kết mẫu → mật khẩu mới; Cá nhân → hồ sơ/cài đặt/đổi mật khẩu/xóa tài khoản. Xóa tài khoản có xác thực lại, xác nhận ảnh hưởng và trạng thái **đang xử lý**, không báo đã xóa hoàn tất.

## Tình huống review

Chọn ở bảng review; lựa chọn được ghi trong URL dưới dạng `scenario`.

| Tình huống | Hành vi |
|---|---|
| Bình thường | Dữ liệu mẫu và tương tác đầy đủ |
| Đang tải | Skeleton và nút hoàn tất tải mẫu |
| Không có dữ liệu | Trạng thái rỗng, đường bắt đầu lại/tạo bộ |
| Lỗi mạng | Giữ bộ lọc và bản nhập; Thử lại quay về màn thường |
| Đang lưu | Khóa điều khiển app, chờ xác nhận mẫu; đổi tình huống để tiếp tục |
| Lưu thất bại | Chọn rồi thao tác lưu/đánh giá; dữ liệu không đổi và bản nhập còn nguyên. Chuyển Bình thường rồi thử lại |
| Phiên hết hạn | Đăng nhập lại và quay về màn trước, giữ dữ liệu đã xác nhận trong phiên demo |
| Tài khoản bị khóa | Thông báo hạn chế truy cập, đường khám phá với tư cách khách |
| Nội dung bị gỡ | Ngừng học nội dung và chọn bộ khác |
| Xung đột thiết bị | Form: dùng bản mẫu mới nhất hoặc giữ bản nhập để hợp nhất. Màn học: chuyển quyền phiên giả lập |
| Link mật khẩu hết hạn | Áp dụng Quên mật khẩu/Đã gửi yêu cầu/Đặt mật khẩu mới, cho yêu cầu liên kết mới |

Hộp xác nhận được mở từ hành động tương ứng: gỡ bộ, lưu trữ bộ/thẻ, xóa thẻ/ghi chú, reset tiến độ, rời form chưa lưu, bắt đầu phiên mới, đăng xuất và xóa tài khoản.

## Đối chiếu màn với use case

Nguồn phạm vi: `docs/flashcard-implementation-plan.md` PH03–PH04 và `docs/flashcard-use-cases.md`. Các màn dùng chung form cho tạo/sửa; trạng thái và dialog không được tính thêm thành màn độc lập.

| Nhóm | Route / màn | Use case |
|---|---|---|
| Trang chính | `home` – đến hạn, tiếp tục phiên, gợi ý | ST06, ST07, ST14 |
| Khám phá | `discover` – tìm kiếm, lọc cấp độ/chủ đề | G01 |
| Bộ chính thức | `deck` – xem trước, thêm/gỡ thư viện | G02, ST01, ST03 |
| Học thử | `trial`, `trial-result` | G03 |
| Tài khoản | `login`, `register` | AC01, AC03 |
| Khôi phục | `forgot`, `email-sent`, `reset-password` | AC04 |
| Thư viện | `library` – đang học/tự tạo/lưu trữ | ST02, ST13 |
| Bộ riêng | `owned-deck`, `deck-form`, `deck-edit` | ST11, ST13 |
| Thẻ riêng | `cards`, `card-form`, `card-edit`, `preview` | ST12, ST13 |
| Học/ôn | `session-config`, `study`, `answer`, `paused`, `result` | ST04–ST07, ST10, ST14 |
| Ghi chú riêng | `note` | ST08 |
| Thống kê | `progress`, `history`, `deck-progress` | ST14, ST16 |
| Cá nhân | `personal`, `profile`, `settings` | AC05, AC06 |
| Cách học | `study-settings` | ST10 |
| Mật khẩu | `change-password` | AC07 |
| Xóa tài khoản | `delete-account`, `deletion-status` | AC09 |

## Cấu trúc và kiểm tra

- `index.html`, `style.css`: shell và thiết kế responsive; không tải font từ bên ngoài.
- `mock.js`: dữ liệu/mô hình demo dùng chung với test.
- `app.js`: màn hình, điều hướng, bản nhập chưa lưu, dialog và tình huống.
- `assets/study.svg`: minh họa vector cục bộ, dùng cho ảnh bìa/thẻ.

Chạy tại repository root:

```sh
rtk proxy node --test wireframe/app/mock.test.cjs
rtk proxy node wireframe/app/dom.test.cjs
```

DOM test cần Node 22+ có WebSocket tích hợp và Chrome. Mặc định dùng Chrome trên macOS; đặt `CHROME_PATH` nếu khác. Test tạo profile Chrome tạm, kiểm tra DOM và kích thước bố cục ở 320px, rồi xóa profile. Không chụp ảnh màn hình, không điều khiển trình duyệt đang dùng.

Kết quả kiểm tra ngày 19/11/2026: 11 test mô hình đạt; 34 route có nội dung, nhãn form và liên kết hợp lệ. DOM test chạy các luồng học/tạo nội dung/tài khoản, kiểm tra chống nhấn đánh giá lặp, lỗi lưu/thử lại, tiếp tục sau xác thực lại, reset/lưu trữ/khôi phục và bố cục 320px.

## Giới hạn

- Không API, auth thật, upload thật, email thật, backend SRS hoặc đồng bộ đa thiết bị. Khoảng ôn 10 phút/1/3/7 ngày chỉ minh họa.
- Dữ liệu, mật khẩu giả và ảnh chọn từ máy chỉ tồn tại trong bộ nhớ trang. Tải lại mất mọi thay đổi. Quyền riêng tư chỉ được minh họa, không phải kiểm thử phân quyền backend.
- Giao diện chỉ có bản tiếng Việt. Chọn English lưu thiết lập giả và có ghi chú rõ, chưa đổi ngôn ngữ toàn bộ mockup.
- Không dựng yêu thích, báo lỗi, quản lý phiên đăng nhập khác, AI, offline, thanh toán hoặc chia sẻ cộng đồng. Không thay đổi Flutter, web người học, admin hay hosted project.
- Chưa xác minh hình thức bằng screenshot, trên thiết bị thật hoặc trình duyệt ngoài Chrome.
