# PH02 — Web admin quản lý nội dung

**Trạng thái** — PH02.1 đến PH02.4 đã nghiệm thu local. PH02.5 và PH02.6 chưa triển khai.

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
- [ ] Kiểm tra bộ có ít nhất một thẻ hợp lệ, các trường bắt buộc đầy đủ và ảnh được tham chiếu đều `ready`. Cho xuất bản với một bản nghĩa hợp lệ và cảnh báo bản còn thiếu. Khi xuất bản bộ, xác nhận tập thẻ sẽ công khai.
- [ ] Khi thêm hoặc sửa thẻ trong bộ đã xuất bản, duyệt riêng để đưa revision nháp thành revision hiện hành. Cập nhật trạng thái, con trỏ revision và audit trong cùng giao dịch. Giữ định danh thẻ, tiến độ, ghi chú và các revision đã được lịch sử tham chiếu.
- [ ] Cung cấp danh sách, chi tiết bộ `official/published` và preview công khai tối đa 5 thẻ `active` theo thứ tự cố định, chỉ lấy revision hiện hành. Giới hạn do backend áp dụng và không cho lấy thêm thẻ bằng offset, ID trực tiếp hoặc truy vấn bảng. Chỉ cấp ảnh bìa và ảnh của nội dung được phép đọc qua đường công khai.
- [ ] Bàn giao shape dữ liệu gồm các trường Anh/Việt và quy tắc gắn nhãn khi hiển thị bản thay thế, bộ lọc, phân trang danh sách, giới hạn preview và cách xử lý khi bộ không còn khả dụng cho PH03.
- [ ] **Nghiệm thu** — Admin tạo bộ có Kanji, Hiragana và ảnh, xem trước rồi xuất bản. Client chỉ dùng publishable key đọc được bộ và preview đúng phạm vi. Bộ rỗng, thẻ lỗi hoặc ảnh chưa sẵn sàng bị từ chối xuất bản. Learner không đọc được bản nháp bằng URL hoặc truy cập dữ liệu trực tiếp (`AT18`).
- [ ] **Nghiệm thu** — Sau khi duyệt revision, nội dung mới xuất hiện và tiến độ vẫn giữ (`AT11`). Lỗi ghi audit làm giao dịch thất bại (`AT27`).

## PH02.6 — Lưu trữ, gỡ khẩn cấp và khôi phục

- **Mockup và use case** — Menu trạng thái bộ/thẻ, hộp thoại xác nhận, lý do gỡ khẩn cấp và khôi phục về nháp (`AD06`, `BR07`, `BR15`, `BR19`).
- [ ] Bộ lưu trữ rời đường công khai và không cho thêm mới. Backend vẫn cho người đang theo học tiếp tục theo chính sách. Thẻ lưu trữ riêng ngừng tham gia lượt học mới và giữ lịch sử.
- [ ] Gỡ khẩn cấp bộ hoặc thẻ yêu cầu lý do và chặn cấp nội dung hoặc quyền đọc ảnh mới cho mọi người học, kể cả khi phiên đang mở đã pin revision. Nếu dùng URL ảnh ký sẵn, ghi rõ thời hạn URL đã cấp và yêu cầu xử lý cache khi bàn giao.
- [ ] Khôi phục về nháp, giữ trạng thái riêng của từng thẻ và yêu cầu duyệt trước khi công khai lại. Ghi audit cho các thay đổi trạng thái.
- [ ] **Đối chiếu schema khi triển khai** — Mockup cho lưu trữ cả thẻ nháp, trong khi schema hiện yêu cầu `current_revision_id` cho mọi thẻ ngoài `draft`. Chốt chuyển trạng thái hợp lệ trong PR này để thẻ chưa từng duyệt không bị đặt revision hiện hành chỉ nhằm lưu trữ. Với thao tác xóa thẻ nháp trong mockup, chỉ mở khi backend xác nhận không còn lượt học hoặc tham chiếu cần giữ.
- [ ] **Nghiệm thu** — Dùng fixture membership và phiên học để xác nhận người đang theo học vẫn truy cập bộ lưu trữ theo chính sách (`AT19`), còn revision bị gỡ khẩn cấp bị từ chối dù đã pin (`AT20`).
- [ ] **Nghiệm thu** — Khôi phục bộ không tự bật lại thẻ đã lưu trữ riêng. Tiến độ và lịch sử còn nguyên. PH03 dùng tín hiệu từ backend để bỏ qua thẻ hoặc dừng phiên có thông báo.

## Nghiệm thu và bàn giao PH02

- [x] Kiểm tra bộ chọn ngôn ngữ trên màn đăng nhập và thanh trên cùng, gồm đổi bằng bàn phím, trạng thái lỗi và lưu lựa chọn qua tải lại.
- [ ] Web admin local đi qua luồng đăng nhập → tạo bộ → thêm và xếp thẻ → gắn ảnh → xem trước → xuất bản → lưu trữ, gỡ khẩn cấp và khôi phục về nháp.
- [ ] Kiểm thử backend trên local/test với khách, learner, người đang theo học, admin active và tài khoản mất quyền. Kiểm tra RLS/grants, hợp đồng đọc/ghi, lịch sử revision, ảnh và audit. Dùng fixture học tập cho các điều kiện PH03 chưa có UI.
- [ ] Ghi kết quả kiểm thử UI, kiểm tra kiểu và build từ `web/`, cùng kết quả kiểm thử DB từ repository root theo quy ước `rtk`.
- [ ] Bàn giao bộ mẫu đã xuất bản và cách gọi hợp đồng đọc để PH03 dùng được ngay.
