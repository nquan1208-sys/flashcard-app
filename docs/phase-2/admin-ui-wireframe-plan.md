# Kế hoạch khớp web admin với wireframe

Đưa web admin trong `web/` về cùng bố cục, thứ tự nội dung, cách điều hướng và thao tác với wireframe. Đối chiếu mã dựng màn, CSS và tương tác được nạp từ trang khởi tạo. Dùng Supabase local để nghiệm thu với dữ liệu thật. [Trang khởi tạo](../../wireframe/admin/index.html), [mã dựng màn](../../wireframe/admin/admin.js), [CSS](../../wireframe/admin/style.css).

## Hiện trạng và đích cần đạt

| Màn hình | Web hiện tại | Đích theo wireframe |
|---|---|---|
| Đăng nhập | Đã có hai cột, logo, bộ chọn ngôn ngữ và minh họa. Khoảng cách tiêu đề, kích thước ô nhập và cách hiển thị lỗi khác mẫu. | Căn lại cột form và cột minh họa. Dùng ô nhập viền bo 10 px, nút cam bo tròn toàn chiều rộng và lỗi ngay trước nút. |
| Sidebar và thanh trên | Có Tổng quan và Bộ thẻ. Sidebar thiếu bố cục danh sách dọc có khoảng cách rõ ở desktop. | Logo trên cùng, mục đang chọn nền mint, tài khoản và Đăng xuất ở đáy. Breadcrumb ở trái, ngôn ngữ ở phải. Thêm Người dùng và Nhật ký khi có luồng PH04. |
| Tổng quan | Đã có hero, bốn chỉ số và bảng gần đây. Chỉ số thiếu biểu tượng, lưới tự co giãn và CTA mở trang tạo riêng. | Hero có CTA cam mở hộp thoại. Bốn ô chỉ số theo đúng thứ tự, có biểu tượng nền xen kẽ. Panel Bộ thẻ vừa cập nhật có nút Xem tất cả. |
| Danh sách bộ thẻ | Form lọc và bảng nằm ở hai panel, cần bấm Tìm. Bảng có bốn cột, mở bộ qua link tiêu đề. | Tiêu đề, mô tả và CTA Tạo bộ thẻ nằm trên panel chứa thanh lọc, bảng và số kết quả. Bảng có ảnh đại diện, badge trạng thái và cột thao tác với nút **Mở bộ →**. |
| Chi tiết bộ thẻ | Form sửa thông tin hiển thị thường trực. Thao tác cấp bộ nằm trong khối thẻ và thẻ được dựng bằng danh sách dọc. | Link quay lại, tên bộ kèm cấp độ/chủ đề/trạng thái, khối ảnh bìa và mô tả cùng thao tác cấp bộ. Panel Thẻ trong bộ dùng bảng năm cột, với nút Thêm thẻ ở đầu panel. |
| Biên tập, xem trước, xuất bản | Form thẻ và xem trước đã lưu mở ngay trong trang. Xác nhận vòng đời đã có modal riêng. | Form tạo/sửa và xem trước đã lưu dùng hộp thoại cùng kiểu. Xem trước thẻ đang soạn nằm trong form. Xuất bản có xem trước và xác nhận, thao tác trạng thái có mô tả tác động. |
| Người dùng và Nhật ký | `App.vue` chưa có route cho hai màn. Backend đã ghi nhật ký nội dung. Hai màn thuộc PH04. | Người dùng có bảng, bộ lọc và hộp thoại đổi trạng thái hoặc vai trò. Nhật ký chỉ đọc có bộ lọc, phân trang và liên kết đối tượng. |

## Thứ tự triển khai

### 1. Chuẩn hóa giao diện chung, đăng nhập và điều hướng

- Dùng lại `AdminBrand`, `LanguagePicker`, `FlashcardArt` và token màu hiện có. Căn CSS của nút, trường nhập, badge, panel và hộp thoại theo mẫu. Kiểm tra lớp Nuxt UI ở các trạng thái mặc định, hover, focus và disabled.
- Chỉnh màn đăng nhập và CSS đi kèm. Giữ thứ tự logo → ngôn ngữ → tiêu đề/mô tả → email/mật khẩu → lỗi → Đăng nhập. Căn khung tối đa 960 px, tiêu đề 36 px và chiều cao điều khiển 42 px. Giữ kiểm tra phiên, thử lại, từ chối truy cập và autocomplete phù hợp cho email/mật khẩu. Bỏ qua thông tin tài khoản mẫu, mật khẩu điền sẵn và nhãn dữ liệu mẫu trên topbar. Từ 560 px hiển thị một cột, ẩn minh họa. [LoginScreen.vue](../../web/src/screens/login/LoginScreen.vue)
- Sidebar sticky rộng 236 px trên desktop, 190 px từ 1050 px trở xuống, chuyển thành điều hướng trên cùng và xuống dòng từ 800 px. Căn `main` tối đa 1320 px cho cả Tổng quan và Bộ thẻ. Trang tạo và chi tiết bộ giữ mục Bộ thẻ đang chọn. Giữ `aria-current`, skip link, chuyển focus khi đổi trang và vị trí bộ chọn ngôn ngữ. [App.vue](../../web/src/App.vue), [style.css](../../web/src/style.css)

### 2. Khớp Tổng quan và danh sách bộ thẻ

- Dùng `admin_deck_overview` cho bốn chỉ số theo thứ tự **Bộ thẻ chính thức, Bộ đang nháp, Bộ đã xuất bản, Tổng số thẻ** và tối đa bốn bộ cập nhật gần nhất. Hiển thị lưới 4 cột trên desktop, 2 cột từ 560 px. Ẩn biểu tượng chỉ số từ 1050 px và minh họa hero từ 560 px theo mẫu. [OverviewScreen.vue](../../web/src/screens/overview/OverviewScreen.vue), [AdminContent.vue](../../web/src/screens/decks/AdminContent.vue)
- Đưa tìm theo tên/chủ đề và ba bộ lọc trạng thái, cấp độ, chủ đề vào toolbar của cùng panel với bảng. Bộ lọc áp dụng ngay. Tìm kiếm theo lúc nhập có debounce ngắn. Đưa về trang đầu khi đổi tiêu chí và bảo đảm phản hồi cũ không ghi đè kết quả mới. Giữ phân trang 25 bộ/trang của `admin_list_decks`, đặt cạnh số kết quả và chỉ hiện khi có nhiều trang.
- Dùng chung bảng cho cả hai màn. Xếp cột **Bộ thẻ → Số thẻ → Trạng thái → Cập nhật → Thao tác**. Dòng có ảnh bìa hoặc ký tự `あ`, tên kèm cấp độ/chủ đề, badge trạng thái, ngày theo locale và nút Mở bộ. Bổ sung `cover_asset_id` vào dữ liệu tóm tắt mà `admin_list_decks` và `admin_deck_overview` dùng qua migration bổ sung, cập nhật `DeckSummary` và tải ảnh qua `AdminImage` với quyền admin hiện hành. Dùng `あ` khi thiếu ảnh hoặc tải ảnh lỗi. Giữ điều hướng đăng nhập khi ảnh trả 401/403. [DeckTable.vue](../../web/src/screens/decks/DeckTable.vue)
- Nghiệm thu khi bấm Xem tất cả đến đúng danh sách, CTA ở hai màn mở cùng form, bộ lọc kết hợp đúng với phân trang, bảng cuộn ngang trong panel và có trạng thái tải/rỗng/lỗi.

### 3. Dựng lại chi tiết bộ, form và hộp thoại

- Tách phần đọc và phần sửa trong `AdminContent.vue`. `#deck/<uuid>` mở trang chi tiết với link **← Tất cả bộ thẻ**, tên bộ, cấp độ, chủ đề, badge, ảnh bìa/mô tả và các nút xem trước, sửa thông tin, xuất bản, lưu trữ, gỡ khẩn cấp hoặc khôi phục theo trạng thái. Giữ luồng tải trực tiếp theo UUID và màn không tìm thấy. Giữ `#decks/new` để mở trực tiếp hộp thoại với danh sách làm nền. Khi mở từ CTA, giữ màn hiện tại phía sau hộp thoại. Khi tạo thành công chuyển đến chi tiết bộ mới.
- Đưa form bộ vào modal dùng chung cho tạo và sửa. Giữ thứ tự tên Việt/Anh, mô tả Việt/Anh, cấp độ, chủ đề và ảnh bìa. Tên/mô tả chiếm cả hàng. Cấp độ và chủ đề nằm cạnh nhau khi đủ chỗ. Hộp thoại tối đa 600 px, cuộn nội dung trong khung, có nút Đóng và Hủy. Giữ dữ liệu đang nhập khi đổi ngôn ngữ hoặc lưu lỗi. Giữ xử lý `row_version` và tải lại khi gặp xung đột.
- Chuyển danh sách thẻ thành bảng **Mặt trước → Nghĩa / đáp án → Trạng thái → Thứ tự → Thao tác**. Dùng ảnh mặt trước hoặc số thứ tự làm thumbnail và hiển thị cách đọc dưới mặt trước. Tách nút lên/xuống thành cột riêng, có nhãn cho trình đọc màn hình và tuân theo giới hạn sắp xếp hiện có. Đặt Thêm thẻ ở đầu panel và đưa các thao tác cấp bộ lên phần tóm tắt chi tiết. [CardManager.vue](../../web/src/screens/cards/CardManager.vue)
- Dùng modal cho thêm/sửa thẻ và xem trước nội dung đã lưu. Trong form thẻ, giữ trường song ngữ, ảnh riêng từng mặt và nút mở/ẩn xem trước nội dung đang nhập. Dùng lại phần xem trước cho nền đào/mint của hai mặt, lật thẻ, bật/tắt cách đọc và chọn ngôn ngữ xem trước. Dùng bộ chọn thẻ như wireframe khi xem trước cả bộ và đưa về mặt trước khi đổi thẻ. Giữ ảnh bìa trong phần xem trước cả bộ và nhãn ngôn ngữ thay thế khi thiếu bản dịch. [CardPreview.vue](../../web/src/screens/cards/CardPreview.vue)
- Đưa phần xác nhận xuất bản vào hộp thoại xem trước, giữ cảnh báo thiếu bản dịch và điều kiện duyệt revision. Đồng bộ kiểu hộp thoại thao tác trạng thái, gồm tác động và lý do bắt buộc khi gỡ khẩn cấp. Giữ quy tắc hiện hành cho bộ/thẻ đã lưu trữ hoặc đã gỡ. Xóa vĩnh viễn thẻ nháp vẫn theo quyết định hoãn của PH02.6. [ContentStatusMenu.vue](../../web/src/screens/cards/ContentStatusMenu.vue), [PH02.6](phase-02-admin-content-plan.md#ph026--lưu-trữ-gỡ-khẩn-cấp-và-khôi-phục).
- Nghiệm thu luồng tạo bộ nháp → thêm và xếp thẻ → chọn/thay/gỡ ảnh → xem trước → xuất bản → lưu trữ/gỡ/khôi phục. Kiểm tra cả duyệt revision thẻ trong bộ đã xuất bản, lỗi lưu, hết phiên và hai admin cùng sửa. Escape và Hủy trả focus về nút đã mở hộp thoại, hoặc tiêu đề đích nếu màn đã đổi.

### 4. Hoàn thiện hai màn PH04 để đủ bốn mục sidebar

- Người dùng (`#users`, `#users/<id>`) có tìm theo email hoặc mã, lọc vai trò/trạng thái và bảng **Tài khoản, Vai trò, Trạng thái, Ngày tạo, Thao tác**. Modal khóa/mở khóa và cấp/thu hồi quyền có thông tin tác động, lý do bắt buộc và xác thực lại khi đổi quyền. Nối với backend PH04 gồm kiểm tra admin active, bảo vệ admin active cuối cùng, thu hồi quyền/phiên theo nghiệp vụ và ghi audit.
- Nhật ký (`#audit`) có lọc người thực hiện, hành động, đối tượng, khoảng ngày và phân trang. Hiển thị **Hành động, Đối tượng, Người thực hiện, Thời điểm, Lý do**. Dùng API đọc phân trang dành cho admin, liên kết bộ hoặc lọc sẵn người dùng nếu đối tượng còn truy cập được. Kiểm tra các bộ lọc kết hợp, mục cuối ngày, đối tượng đã biến mất và việc từ chối đọc với tài khoản thiếu quyền.
- Thêm mục điều hướng và breadcrumb cho từng màn khi API và luồng tương ứng dùng được. Bàn giao phần khớp UI PH02 sau bước 3. Chỉ đánh dấu toàn bộ wireframe đã khớp sau khi hoàn tất bước 4. [Phạm vi PH04](../flashcard-implementation-plan.md#ph04-hoàn-thiện-app-và-quản-trị-tài-khoản)

## Nghiệm thu trước khi bàn giao

- Đối chiếu DOM và CSS với wireframe ở 1280, 1050, 800, 560 và 320 px. Kiểm tra thứ tự các vùng, kích thước và màu chủ đạo, trạng thái đang chọn, số cột lưới, cuộn ngang giới hạn trong bảng và cuộn trong hộp thoại. Kiểm tra cả tiếng Việt và English, tên dài, ảnh lỗi và dữ liệu rỗng. Kiểm tra bằng mã, computed styles và kiểm thử DOM.
- Từ `web/`, chạy `rtk proxy yarn typecheck`, `rtk proxy yarn test` và `rtk proxy yarn build:local`. Kiểm thử DOM trên web thật với Supabase local cho đăng nhập/đăng xuất, đường dẫn trực tiếp, chuyển ngôn ngữ, tìm/lọc, mở/đóng modal bằng bàn phím và các luồng ở bước 3. Dùng kiểm thử DOM của wireframe để đối chiếu thứ tự thao tác. [Kiểm thử DOM của wireframe](../../wireframe/admin/dom.test.cjs)
- Khi bổ sung hợp đồng dữ liệu ảnh bìa hoặc API PH04, chạy `rtk proxy supabase test db` ở repository root. Kiểm tra nội dung trả về, phân trang, quyền truy cập và các trường hợp bị thu hồi quyền bằng fixture local.
