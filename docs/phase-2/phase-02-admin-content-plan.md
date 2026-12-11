# PH02 — Web admin quản lý nội dung

**Trạng thái** — PH02.1 đến PH02.6 đã triển khai và kiểm thử local.

Admin có thể tạo bộ flashcard chính thức, biên tập thẻ và ảnh, xem trước, rồi xuất bản qua web admin. Kết thúc PH02, PH03 có nội dung thật và hợp đồng đọc để xây luồng khám phá và học thử.

Tham chiếu [kế hoạch tổng thể](../flashcard-implementation-plan.md#ph02-web-admin-quản-lý-nội-dung), [mockup admin](../../wireframe/admin/index.html), [phạm vi mockup](../../wireframe/admin/design.md), [use case](../flashcard-use-cases.md) và [thiết kế database](../flashcard-database-design.md).

## Đầu vào

- [PH01 đã nghiệm thu local](../phase-1/phase-01-backend-plan.md). Có Auth, `account_access`, danh mục seed, bảng nội dung và revision, RLS đọc nền, dữ liệu demo và bảng audit nội bộ. Dùng [hướng dẫn local](../phase-1/local-backend.md) để dựng lại môi trường và tạo admin thử nghiệm.
- `web/` là web admin và đã có Supabase client. `web-user/` phục vụ người học ở PH05. Mockup admin dùng dữ liệu trong bộ nhớ. Mỗi màn hình PH02 cần nối dữ liệu thật trong mốc triển khai tương ứng.
- PH04 sở hữu màn hình Người dùng và Nhật ký (`AD09`–`AD11`). PH02 ghi audit cho các thao tác nội dung nhạy cảm. Import CSV, xử lý báo lỗi, quản lý danh mục động và thống kê nâng cao thuộc phạm vi sau MVP.

## Thứ tự triển khai

| Mốc | Màn hình hoặc chức năng | Phụ thuộc | PR dự kiến |
|---|---|---|---|
| PH02.1 | Đăng nhập, đăng xuất và khung quản trị | PH01 | 1 |
| PH02.1.2 | Cấu hình ngôn ngữ và giao diện bộ chọn | PH02.1 | 2 |
| PH02.2 | Tổng quan, danh sách và thông tin bộ thẻ | PH02.1.2 | 3 |
| PH02.3 | Soạn thẻ, sắp xếp và xem trước bản nháp | PH02.2 | 4 |
| PH02.4 | Ảnh bìa và ảnh thẻ | PH02.3 | 5 |
| PH02.5 | Xuất bản và cung cấp nội dung công khai | PH02.4 | 6 |
| PH02.6 | Lưu trữ, gỡ khẩn cấp và khôi phục | PH02.5 | 7 |

Mỗi PR bàn giao giao diện, hợp đồng backend và kiểm thử của chức năng tương ứng. Điều hướng chỉ hiện các chức năng đã dùng được. Các màn hình có trạng thái tải, rỗng, lỗi và đang lưu phù hợp với thao tác.

## PH02.1 — Đăng nhập và quyền quản trị

- **Mockup và use case** — Form đăng nhập, đăng xuất và sidebar quản trị (`AC03`, `AC05`, `AD01`).
- [x] Dựng form đăng nhập, sidebar và khung quản trị trong `web/` bằng Nuxt UI theo mockup. Tách màn đăng nhập vào `src/screens/login/` và bảng màu dùng chung vào `src/styles/colors.css`.
- [x] Dùng Supabase Auth email/mật khẩu và publishable key. Khôi phục phiên khi tải lại và kiểm tra quyền trước khi mở đường dẫn admin trực tiếp.
- [x] Dùng `account_access` với `role = admin` và `status = active` để xác định quyền quản trị. Backend kiểm tra quyền hiện hành ở mỗi thao tác quản trị. UI thoát khu vực quản trị khi nhận phản hồi mất quyền hoặc hết phiên.
- [x] **Nghiệm thu** — Admin active vào được và tải lại vẫn giữ phiên hợp lệ. Khách, learner, tài khoản locked hoặc deleting bị từ chối cả ở đường dẫn UI và yêu cầu dữ liệu quản trị.
- [x] **Nghiệm thu** — Token admin cấp trước khi khóa hoặc thu hồi quyền bị chặn ở lần gọi quản trị tiếp theo. Đăng xuất chặn truy cập lại khu vực quản trị, kể cả ở tab khác. Khi mất mạng, phiên cục bộ được xóa.
- [x] Ghi kết quả local. Test web, typecheck, build local, 137 kiểm tra pgTAP và kiểm thử DOM với Chrome headless đều qua.

## PH02.1.2 — Cấu hình ngôn ngữ và giao diện bộ chọn

- [x] Dùng `vue-i18n` ở chế độ Composition API với cấu hình dùng chung trong `web/` và bản dịch Tiếng Việt (`vi`), English (`en`). Lưu lựa chọn theo trình duyệt bằng `localStorage` và dùng Tiếng Việt khi chưa có lựa chọn hoặc giá trị lưu không hợp lệ. [Tài liệu Vue I18n](https://vue-i18n.intlify.dev/guide/advanced/composition)
- [x] Dùng chung một component Vue theo [bộ chọn trong wireframe](../../wireframe/app/languages.js#L734). Đặt dưới logo và trước tiêu đề trên màn đăng nhập, đồng thời đặt bên phải thanh trên cùng của web admin. Hiển thị nhãn **Ngôn ngữ giao diện** hoặc **Language** theo ngôn ngữ hiện tại, cùng danh sách thả xuống gồm **Tiếng Việt** rồi **English**.
- [x] Cập nhật ngay nội dung đăng nhập và khung quản trị khi đổi ngôn ngữ, gồm trạng thái tải, lỗi, tiêu đề trang và thuộc tính `lang` của tài liệu. Giữ dữ liệu đang nhập. Dùng cấu hình này để dịch các màn mới khi triển khai, kể cả các màn PH04.
- [x] **Nghiệm thu** — Bộ chọn ở cả hai vị trí khớp wireframe, dùng được bằng bàn phím và vừa màn hình hẹp. Trình duyệt mới mở bằng Tiếng Việt. Đổi sang English từ màn đăng nhập, đăng nhập rồi tải lại vẫn giữ English. Đổi về Tiếng Việt từ thanh trên cùng, đăng xuất và kiểm tra màn đăng nhập hiển thị Tiếng Việt.
- [x] Ghi kết quả local. Qua 5 bài kiểm thử, kiểm tra kiểu, build local và kiểm tra DOM bằng Chrome headless ở 320 px và 1280 px. Đã kiểm tra đổi ngôn ngữ khi đang tải phiên hoặc đang hiển thị lỗi, cùng luồng đăng nhập và đăng xuất bằng tài khoản admin local.

## PH02.2 — Tổng quan và quản lý bộ thẻ

- **Mockup và use case** — Tổng quan nội dung, bộ vừa cập nhật, danh sách có tìm kiếm và lọc, form tạo/sửa thông tin bộ (`AD01`, `AD02`).
- [x] Hiển thị số bộ chính thức, bộ nháp, bộ đã xuất bản, tổng số thẻ và các bộ vừa cập nhật từ dữ liệu thật. Danh sách hỗ trợ tìm theo tên hoặc chủ đề, lọc trạng thái, cấp độ và chủ đề.
- [x] Tạo bộ `official` ở trạng thái `draft`. Sửa tên và mô tả Anh/Việt, cấp độ và tối đa một chủ đề từ danh mục active. Giữ ID bộ, đối chiếu `row_version` để phát hiện chỉnh sửa đồng thời và báo cách tải lại dữ liệu. Phần ảnh bìa được nối ở PH02.4.
- [x] **Nghiệm thu** — Tạo hoặc sửa bộ rồi tải lại vẫn thấy dữ liệu. Tổng quan và danh sách phản ánh thay đổi. Bộ chính thức không thể chuyển thành bộ cá nhân.
- [x] **Nghiệm thu** — Khi hai admin cùng sửa, yêu cầu mang phiên bản cũ bị từ chối và dữ liệu đã lưu được giữ. Bộ nháp và bộ cá nhân không xuất hiện ở đường đọc công khai.
- [x] Chạy local qua 5 test web, typecheck, build và 168 kiểm tra pgTAP. Chrome headless kiểm tra mở đường dẫn trực tiếp, tạo rồi tải lại, giữ dữ liệu khi đổi ngôn ngữ, lọc, cập nhật tổng quan, xử lý xung đột giữa hai admin và thoát khi bị thu hồi quyền.
- Lưu thông tin bộ đã xuất bản có hiệu lực ngay trên đường đọc hiện có, giữ nguyên ID và trạng thái, đồng thời tăng `row_version`.

## PH02.3 — Biên tập thẻ và xem trước

- **Mockup và use case** — Danh sách thẻ trong bộ, form thêm/sửa, nút đưa lên/xuống và xem trước hai mặt (`AD02`, `AD03`).
- [x] Hỗ trợ thẻ từ vựng và thẻ thông thường. Form có mặt trước, cách đọc riêng, ví dụ và cách đọc ví dụ dùng chung. Nghĩa/đáp án, bản dịch ví dụ và ghi chú nội dung có trường Anh và Việt. Từ vựng chứa Kanji phải có cách đọc.
- [x] Xem trước nội dung đang soạn và nội dung đã lưu, có chọn ngôn ngữ xem trước, lật thẻ, bật/tắt cách đọc và chuyển thẻ trong bộ. Xem trước admin chỉ dành cho admin active.
- [x] Tạo thẻ nháp và revision trong cùng giao dịch. Mỗi lần lưu nội dung tạo revision bất biến mới và cập nhật `draft_revision_id`. Với thẻ đã công khai, giữ `current_revision_id` cho đến lần duyệt ở PH02.5. Thẻ mới trong bộ đã xuất bản cũng bắt đầu ở nháp.
- [x] Lưu thứ tự thẻ nhất quán và kiểm tra xung đột khi lưu hoặc đổi thứ tự.
- [x] **Nghiệm thu** — Soạn, sắp xếp, tải lại và xem trước đúng thứ tự, cách đọc và nội dung hai mặt. Từ chối dữ liệu sai và cập nhật từ phiên bản cũ.
- [x] **Nghiệm thu** — Sửa nghĩa giữ `cards.id` và revision trước đó. Khi đổi sang kiến thức khác, dùng thao tác thêm để tạo thẻ với ID mới. Thao tác lưu trữ thẻ cũ được triển khai ở PH02.6.
- [x] **Kết quả local** — Qua 7 test web, kiểm tra kiểu, build local và 205 kiểm tra pgTAP. Supabase advisors không báo vấn đề. Chrome headless ở 320 px kiểm tra đăng nhập thật, lưu thông tin bộ, biên tập hai loại thẻ, kiểm tra cách đọc, xem trước bằng bàn phím, sắp xếp, tải lại, xung đột giữa hai admin và thoát khi bị thu hồi quyền.

## PH02.4 — Ảnh bìa và ảnh thẻ

- **Mockup và use case** — Chọn, xem trước, thay hoặc gỡ ảnh ngay trong form bộ và từng mặt thẻ (`AD04`, `BR08`).
- [x] Dùng bucket private `official-media` và bảng `media_assets`. Edge Function `admin-media` kiểm tra quyền hiện hành, giới hạn 5 MiB và giải mã JPEG, PNG hoặc WebP trước khi upload. Bộ giải mã giới hạn kích thước mỗi chiều ở 8192 px và số khung ở 128 để kiểm soát tài nguyên.
- [x] Chỉ gắn ảnh `official` ở trạng thái `ready`. Mỗi lượt tải ảnh kiểm tra quyền admin và tham chiếu từ bìa bộ hoặc revision nháp/hiện hành của thẻ chính thức. PH02.5 mở ảnh được phép công khai cùng hợp đồng đọc nội dung.
- [x] Lưu ảnh cùng thay đổi của form và kiểm tra phiên bản trong cùng giao dịch DB. Gỡ ảnh chỉ bỏ liên kết đang chỉnh. Khi lưu thất bại, dữ liệu đã lưu tiếp tục dùng ảnh cũ.
- [x] Cleanup kiểm tra cả bìa, hồ sơ và revision lịch sử. Asset đủ 24 giờ và hết tham chiếu được đánh dấu `pending_delete`, xóa qua Storage API rồi xóa metadata. Chạy lại để tiếp tục một lần dọn bị gián đoạn.
- [x] **Kết quả local** — Qua 8 test web, typecheck, build, 232 kiểm tra pgTAP và Supabase advisors. Kiểm thử Edge Function và Storage với cả ba định dạng, tệp đúng hoặc vượt giới hạn, tệp lỗi, quyền truy cập và cleanup. Chrome headless dùng DOM ở 320 px để kiểm tra lưu và tải lại ảnh, lật thẻ bằng bàn phím, hủy thay đổi, upload lỗi và xung đột giữa hai admin.

Chạy từ repository root sau khi khởi động Supabase local. Lệnh đầu chỉ áp dụng các migration còn thiếu. Giữ Edge Function chạy trong một terminal khi dùng web hoặc chạy bài kiểm thử tích hợp.

```sh
rtk proxy supabase migration up --local
rtk proxy supabase functions serve admin-media
```

```sh
rtk proxy python3 -B supabase/test_official_media.py
rtk proxy python3 -B supabase/cleanup_official_media.py
```

Người vận hành chạy cleanup thủ công trên máy có quyền lấy `service_role` từ Supabase CLI local. Admin trên web dùng publishable key cùng phiên đăng nhập. Lệnh cleanup in số ảnh đã dọn và có thể chạy lại sau khi xử lý lỗi Storage.

## PH02.5 — Xuất bản và cung cấp nội dung công khai

- **Mockup và use case** — Xem trước trước khi xuất bản, xác nhận xuất bản bộ và duyệt thẻ riêng trong bộ đã xuất bản (`AD06`, hợp đồng đọc cho `G01`–`G03`).
- [x] Kiểm tra bộ có ít nhất một thẻ hợp lệ, các trường bắt buộc đầy đủ và ảnh được tham chiếu đều `ready`. Cho xuất bản với một bản nghĩa hợp lệ và cảnh báo bản còn thiếu. Khi xuất bản bộ, xác nhận tập thẻ sẽ công khai.
- [x] Khi thêm hoặc sửa thẻ trong bộ đã xuất bản, duyệt riêng để đưa revision nháp thành revision hiện hành. Cập nhật trạng thái, con trỏ revision và audit trong cùng giao dịch. Giữ định danh thẻ, tiến độ, ghi chú và các revision đã được lịch sử tham chiếu.
- [x] Cung cấp danh sách, chi tiết bộ `official/published` và preview công khai tối đa 5 thẻ `active` theo thứ tự cố định, chỉ lấy revision hiện hành. Giới hạn do backend áp dụng và không cho lấy thêm thẻ bằng offset, ID trực tiếp hoặc truy vấn bảng. Chỉ cấp ảnh bìa và ảnh của nội dung được phép đọc qua đường công khai.
- [x] Bàn giao shape dữ liệu gồm các trường Anh/Việt và quy tắc gắn nhãn khi hiển thị bản thay thế, bộ lọc, phân trang danh sách, giới hạn preview và cách xử lý khi bộ không còn khả dụng cho PH03.
- [x] **Nghiệm thu** — Admin tạo bộ có Kanji, Hiragana và ảnh, xem trước rồi xuất bản. Client chỉ dùng publishable key đọc được bộ và preview đúng phạm vi. Bộ rỗng, thẻ lỗi hoặc ảnh chưa sẵn sàng bị từ chối xuất bản. Learner không đọc được bản nháp bằng URL hoặc truy cập dữ liệu trực tiếp (`AT18`).
- [x] **Nghiệm thu** — Sau khi duyệt revision, nội dung mới xuất hiện và tiến độ vẫn giữ (`AT11`). Lỗi ghi audit làm giao dịch thất bại (`AT27`).
- [x] **Kết quả local** — Qua 8 test web, kiểm tra kiểu, build, 288 kiểm tra pgTAP và Supabase advisors. Chrome headless kiểm tra DOM ở 320 px qua luồng tạo bộ có ảnh, lật thẻ bằng bàn phím, xác nhận, xử lý thay đổi đồng thời, tải lại và duyệt revision. Kiểm thử HTTP dùng publishable key kiểm tra bộ nháp, giới hạn 5 thẻ, ảnh bìa, ảnh thẻ trong preview và từ chối ảnh của thẻ thứ sáu.

### Hợp đồng đọc cho PH03

Gọi RPC qua Supabase SDK hoặc gửi `POST /rest/v1/rpc/<tên_rpc>` với header `apikey` chứa publishable key và body JSON. Khách dùng publishable key, learner có phiên gửi thêm access token. Sau khi [nạp demo local](../phase-1/local-backend.md), bộ **Chào hỏi / Greetings** có ID `14000000-0000-4000-8000-000000000101`.

| RPC | Đầu vào | Đầu ra |
|---|---|---|
| `list_public_decks` | Các trường tùy chọn `p_query`, `p_level_id`, `p_topic_id`, `p_sort`, `p_page` | `{ rows, total }`. Tìm chuỗi con trong tên Việt và Anh, không phân biệt hoa thường. Mỗi trang 25 bộ, bắt đầu từ 1. `newest` mặc định sắp theo ngày xuất bản giảm dần, `title` sắp theo tên Việt tăng dần. Trùng giá trị thì sắp theo ID. |
| `get_public_deck` | `{ p_deck_id }` | `{ deck, preview }`. Preview gồm tối đa 5 thẻ `active` đầu tiên theo `sort_order, id`, dùng revision hiện hành. Thiếu bộ khả dụng trả HTTP 404 với mã `PT404`. |

`rows` và `deck` có cùng shape gồm `id`, `title`, `title_en`, `description`, `description_en`, `cover_asset_id`, `level_id`, `level_name`, `topic_id`, `topic_name`, `topic_name_en`, `author_name`, `published_at` và `card_count`. Số thẻ gồm toàn bộ thẻ đang hoạt động. Có thể lấy bộ lọc đang hoạt động từ bảng `levels` và `topics`.

Mỗi phần tử `preview` có `id`, `kind`, `revision_id`, `front_asset_id`, `back_asset_id` và `content`. Trong `content`, `front_text`, `reading`, `example_text` và `example_reading` dùng chung. Các cặp `back_text` / `back_text_en`, `example_translation` / `example_translation_en` và `content_note` / `content_note_en` lần lượt là bản Việt và Anh. Với từng cặp, hiển thị bản theo ngôn ngữ đã chọn. Nếu bản đó trống, dùng bản còn lại kèm nhãn **Tiếng Việt** hoặc **English** và đặt thuộc tính `lang` tương ứng. Ẩn trường tùy chọn nếu cả hai bản đều trống. Áp dụng cùng quy tắc cho tên, mô tả và chủ đề.

Gọi `GET /functions/v1/public-media?deck=<deck_id>&id=<asset_id>` với publishable key để tải byte ảnh. Bỏ qua trường ảnh `null`. Mỗi lượt tải kiểm tra lại ảnh bìa hoặc ảnh của thẻ trong preview và trả `Cache-Control: private, no-store`. Khi RPC chi tiết trả 404, hiển thị thông báo bộ không còn khả dụng và cho quay lại danh sách. Khi một ảnh trả 404, tải lại chi tiết để cập nhật nội dung.

```ts
const catalog = await supabase.rpc('list_public_decks', { p_query: 'Greetings', p_page: 1 })
const detail = await supabase.rpc('get_public_deck', {
  p_deck_id: '14000000-0000-4000-8000-000000000101',
})
```

Chạy `rtk proxy supabase migration up --local` tại repository root. Giữ `rtk proxy supabase functions serve` chạy để phục vụ các hàm ảnh. Luồng HTTP tái hiện bằng `rtk proxy python3 -B supabase/test_official_media.py`.

## PH02.6 — Lưu trữ, gỡ khẩn cấp và khôi phục

- **Mockup và use case** — Menu trạng thái bộ/thẻ, hộp thoại xác nhận, lý do gỡ khẩn cấp và khôi phục về nháp (`AD06`, `BR07`, `BR15`, `BR19`).
- [x] Bộ lưu trữ rời đường công khai và ngừng nhận membership mới. Người có membership active tiếp tục học thẻ đủ điều kiện. Thẻ lưu trữ riêng rời lượt học mới và giữ lịch sử.
- [x] Gỡ khẩn cấp bộ hoặc thẻ yêu cầu lý do và chặn nội dung cùng ảnh của mục đã pin. Mốc gỡ tiếp tục chặn phiên cũ sau khi xuất bản lại.
- [x] Khôi phục về nháp, giữ trạng thái riêng của từng thẻ và yêu cầu duyệt trước khi công khai lại. Ghi audit trong cùng giao dịch với thay đổi trạng thái.
- [x] Thẻ nháp có thể lưu trữ với `current_revision_id` rỗng. Xóa vĩnh viễn thẻ nháp được hoãn.
- [x] Web admin gọi `admin_set_deck_status` với `p_deck_id`, `p_status`, `p_expected_version` và `p_reason`. `admin_set_card_status` nhận thêm `p_card_id`. Bắt buộc có lý do khi chuyển sang `withdrawn`. Nếu phiên bản cũ, RPC trả 409 để tải lại.
- [x] **Nghiệm thu** — Fixture membership và phiên học bao phủ `AT19`, `AT20`, quyền sở hữu mục học, thế hệ học, thu hồi quyền, xung đột phiên bản và rollback audit. Khôi phục bộ giữ thẻ lưu trữ riêng, tiến độ, ghi chú và lịch sử.
- [x] **Kết quả local** — Qua 8 test web, kiểm tra kiểu, build local, 327 kiểm tra pgTAP và Supabase advisors. Kiểm thử HTTP dùng phiên đăng nhập thật xác nhận ảnh đã pin đọc được sau khi lưu trữ bộ và trả 410 sau khi gỡ khẩn cấp.
- [x] **Kết quả DOM** — Chrome headless ở 320 px kiểm tra đăng nhập, tạo bộ có ảnh, thêm thẻ, lật thẻ, xuất bản và thao tác trạng thái bằng bàn phím. Escape đóng hộp thoại và trả tiêu điểm về menu. Gỡ khẩn cấp yêu cầu lý do. Sau khi tải lại, thẻ lưu trữ riêng vẫn giữ trạng thái.

### Hợp đồng vòng đời cho PH03

Khi thêm hoặc kích hoạt lại membership, gọi `private.lock_official_deck_for_enrollment(p_deck_id)` trong cùng giao dịch ghi. Hàm chỉ chấp nhận bộ chính thức `published` và giữ khóa chia sẻ đến cuối giao dịch. Khi tạo phiên, chọn thẻ `active` của bộ `published` hoặc bộ từng xuất bản đã `archived` với membership active có trước lúc lưu trữ. Khóa bộ trước khi lấy danh sách thẻ, ghi thời điểm bắt đầu từ đồng hồ backend sau khi lấy khóa và lưu revision hiện hành vào item.

Gọi `get_official_study_item({ p_item_id })` bằng publishable key và access token. Kết quả gồm `id` của item, `deck_id`, `card_id`, `kind`, `revision_id`, `front_asset_id`, `back_asset_id` và `content` có các trường song ngữ như preview. Dùng `GET /functions/v1/study-media?item=<item_id>&id=<asset_id>` với cùng header để tải ảnh của revision đã pin. Proxy trả `Cache-Control: private, no-store`.

| Tín hiệu | Xử lý trong PH03 |
|---|---|
| 410, `card_unavailable` | Bỏ qua mục học, xóa nội dung và ảnh đang giữ cho mục đó, rồi thông báo. |
| 410, `deck_unavailable` | Dừng phiên theo bộ, hoặc bỏ qua các mục thuộc bộ đó trong phiên trộn, rồi thông báo. |
| 404 | Mục không còn khả dụng hoặc không thuộc phiên đang mở của người dùng. Tải lại trạng thái phiên. |
| 401 / 403 | Xử lý hết phiên hoặc mất quyền truy cập. |

RPC trả mã nghiệp vụ trong `message` của lỗi `PT410`. Proxy ảnh trả mã trong `code` của JSON. Kiểm tra lại quyền khi tiếp tục phiên hoặc yêu cầu nội dung đã ghim. Ảnh được gửi dưới dạng byte qua proxy. Thiết bị đã tải nội dung có thể vẫn giữ bản sao cho đến khi ứng dụng xử lý tín hiệu thu hồi.

## Nghiệm thu và bàn giao PH02

- [x] Kiểm tra bộ chọn ngôn ngữ trên màn đăng nhập và thanh trên cùng, gồm đổi bằng bàn phím, trạng thái lỗi và lưu lựa chọn qua tải lại.
- [x] Web admin local đi qua luồng đăng nhập → tạo bộ → thêm và xếp thẻ → gắn ảnh → xem trước → xuất bản → lưu trữ, gỡ khẩn cấp và khôi phục về nháp.
- [x] Kiểm thử backend trên local/test với khách, learner, người đang theo học, admin active và tài khoản mất quyền. Kiểm tra RLS/grants, hợp đồng đọc/ghi, lịch sử revision, ảnh và audit. Dùng fixture học tập cho các điều kiện PH03 chưa có UI.
- [x] Ghi kết quả kiểm thử UI, kiểm tra kiểu và build từ `web/`, cùng kết quả kiểm thử DB từ repository root theo quy ước `rtk`.
- [x] Bàn giao bộ mẫu đã xuất bản và cách gọi hợp đồng đọc để PH03 dùng được ngay.
