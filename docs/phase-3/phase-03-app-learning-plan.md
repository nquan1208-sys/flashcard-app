# PH03 — App học tập cốt lõi

**Trạng thái** — Kế hoạch đề xuất, chưa triển khai. Mục tiêu là dùng Flutter để đăng ký, thêm bộ do admin xuất bản, học mới, đóng app rồi quay lại ôn đúng lịch.

Đối chiếu [roadmap](../flashcard-implementation-plan.md#ph03-app-học-tập-cốt-lõi), [use case](../flashcard-use-cases.md), [thiết kế dữ liệu](../flashcard-database-design.md), [PH02](../phase-2/phase-02-admin-content-plan.md) và [wireframe mobile](../../wireframe/app/README.md).

## Thứ tự PR

Mỗi dòng là một PR có thể merge sau khi đạt các ca kiểm thử bên dưới. Cột phụ thuộc ghi các PR cần có trước khi bắt đầu.

| Mốc | PR | Phụ thuộc | Có thể kiểm tra ngay |
|---|---|---|---|
| PH03.1 | 1 · Khám phá và chi tiết | PH02 | Khách tìm và mở bộ thật |
| PH03.2 | 2 · Học thử song ngữ | 1 | Lật thẻ, đổi ngôn ngữ, kết thúc lượt thử |
| PH03.3 | 3 · Tài khoản và phiên đăng nhập | 2 | Đăng ký, đăng nhập, mở lại app, đăng xuất |
| PH03.4 | 4 · Khôi phục mật khẩu | 3 | Mở link từ email và đặt mật khẩu mới |
| PH03.5 | 5 · Thư viện | 3 | Thêm, tìm, gỡ và thêm lại bộ |
| PH03.6 | 6 · Phiên học và lịch ôn ở backend | 5 | Test trọn phiên qua RPC với hai client |
| PH03.7 | 7 · Học mới trên app | 6 | Cấu hình, đánh giá, tiếp tục và xem kết quả |
| PH03.8 | 8 · Ôn đến hạn trên app | 7 | Ôn một bộ hoặc toàn thư viện |

PR 4 có thể làm song song với PR 5–8. Cần đủ cả tám PR để đóng PH03. Giữ bộ riêng, ghi chú, reset, thống kê đầy đủ và giao diện chuyển thiết bị cho PH04. Web người học thuộc PH05.

Các liên kết **Wireframe FE** trỏ đến đoạn mã trong [mockup mobile](../../wireframe/app/index.html). Dùng bố cục, nhãn và tương tác làm mẫu cho Flutter. Bỏ bảng Review, tài khoản mẫu và dữ liệu giả.

## Chuẩn bị và quy ước kiểm thử

- Dựng [Supabase local](../phase-1/local-backend.md). Dùng admin PH02 xuất bản bộ A có 6 thẻ song ngữ, gồm thẻ có ảnh, thẻ không ảnh và thẻ không có cách đọc. Tạo bộ B có 2 thẻ và bộ C còn nháp. Dùng hai người học riêng và hai phiên đăng nhập của cùng một người để kiểm tra quyền.
- Tại root chạy `rtk proxy supabase migration up --local` khi có migration và `rtk proxy supabase functions serve` cho ảnh. Dùng publishable key trên app. Mỗi PR đổi backend kèm test quyền và dữ liệu trên local, ghi lệnh chạy trong PR.
- Trong `app/` chạy `rtk flutter analyze` và `rtk flutter test` cho PR Flutter. Theo mẫu Counter cho screen/store/provider/router. Bổ sung widget test cho luồng chính và trạng thái lỗi. Chỉ hiện thao tác đã nối được dữ liệu thật.

## PH03.1 — Khám phá và chi tiết

**Wireframe FE** — [deckItem và filters](../../wireframe/app/app.js#L63-L70), [discover](../../wireframe/app/app.js#L95-L98), [deckView](../../wireframe/app/app.js#L104-L113), [áp dụng bộ lọc](../../wireframe/app/app.js#L387-L390), [điều hướng dưới](../../wireframe/app/app.js#L270-L276) · [danh sách](../../wireframe/app/style.css#L376-L416), [lọc và chi tiết](../../wireframe/app/style.css#L523-L600). Chỉ dựng nhánh bộ công khai. Bổ sung tải tiếp và sắp xếp theo API.

- Mở Khám phá khi chưa đăng nhập. Dùng `list_public_decks` để tìm theo tên, lọc cấp độ/chủ đề, sắp xếp và tải tiếp. Dùng `get_public_deck` và `public-media` cho chi tiết và ảnh.
- [ ] A và B xuất hiện, C không hiện kể cả khi mở trực tiếp. Đổi bộ lọc giữa hai lần tải không trộn kết quả. Quay lại giữ tiêu chí.
- [ ] Tìm không thấy có cách xóa lọc. Mất mạng rồi thử lại được. Ảnh lỗi vẫn đọc được nội dung chữ.

## PH03.2 — Học thử song ngữ

**Wireframe FE** — [studyCard](../../wireframe/app/app.js#L141-L146), [study ở chế độ trial](../../wireframe/app/app.js#L151-L161), [kết quả học thử](../../wireframe/app/app.js#L168-L175), [bắt đầu](../../wireframe/app/app.js#L462), [lật, gợi ý, tiếp và thoát](../../wireframe/app/app.js#L474-L479), [chọn ngôn ngữ và báo ngôn ngữ thay thế](../../wireframe/app/languages.js#L710-L748) · [hai mặt thẻ](../../wireframe/app/style.css#L774-L857), [bộ chọn ngôn ngữ](../../wireframe/app/style.css#L1113-L1115). Dùng nút Tiếp thay cho đánh giá.

- Dùng dữ liệu mẫu của bộ công khai, tối đa 5 thẻ. Cho lật, chuyển thẻ và kết thúc. Lưu lựa chọn English/Tiếng Việt trên máy khi là khách. Đổi cả giao diện và nghĩa trên cùng revision.
- [ ] A dừng ở 5, B dừng ở 2. Đổi ngôn ngữ giữa lượt giữ đúng thẻ và mặt đang xem. Mở lại app giữ lựa chọn.
- [ ] Không tạo phiên chính thức, sự kiện đánh giá hay tiến độ. Khi bộ bị gỡ khẩn cấp, ngừng hiển thị ngay khi nhận phản hồi và không phát lại ảnh cũ.

## PH03.3 — Tài khoản và điều hướng

**Wireframe FE** — [auth cho login và register](../../wireframe/app/app.js#L221-L239), [đăng ký và quay về màn trước](../../wireframe/app/app.js#L393-L404), [yêu cầu đăng nhập](../../wireframe/app/app.js#L454-L455), [đăng xuất](../../wireframe/app/app.js#L377-L384), [xác nhận đăng xuất](../../wireframe/app/app.js#L490) · [trường nhập, lỗi và khung đăng nhập](../../wireframe/app/style.css#L621-L700). Để trống email và mật khẩu khi mở form.

- Nối Supabase Auth. Đăng ký không cần xác minh email, chuyển sang đăng nhập theo wireframe. Khôi phục phiên hợp lệ khi mở app, kiểm tra quyền tài khoản và đưa người học về bộ đang xem. Nối lời mời đăng nhập sau học thử khi PR 2 đã có.
- Dùng lựa chọn của khách khi tạo hồ sơ mới. Với tài khoản cũ, đọc và lưu ngôn ngữ qua `profiles.locale` theo đúng chủ sở hữu.
- [ ] Đăng ký bằng email mới rồi đăng nhập ngay. Sai mật khẩu có lỗi chung. Mở lại giữ phiên và locale. Đăng xuất rồi bấm quay lại không xem được dữ liệu riêng.
- [ ] Token hết hạn không làm mới được hoặc tài khoản bị khóa thì dừng thao tác riêng, xóa dữ liệu hiển thị của tài khoản cũ và báo rõ cách tiếp tục.

## PH03.4 — Khôi phục mật khẩu

**Wireframe FE** — [tiêu đề forgot và reset-password](../../wireframe/app/app.js#L226-L227), [form và emailSent](../../wireframe/app/app.js#L231-L240), [điều hướng sau khi gửi](../../wireframe/app/app.js#L405-L407), [liên kết hết hạn](../../wireframe/app/app.js#L243-L252), [xin link mới](../../wireframe/app/app.js#L457) · [dùng lại form PR 3](../../wireframe/app/style.css#L621-L700). Tách luồng khôi phục khỏi đổi mật khẩu trong hồ sơ.

- Nối yêu cầu email, cấu hình URL quay về app cho Android/iOS và xử lý link recovery khi app đang mở hoặc đã tắt. Chỉ mở form đặt lại với phiên khôi phục hợp lệ.
- [ ] Email đã đăng ký và email lạ nhận cùng thông báo trên app. Mở thư local, đặt mật khẩu mới, xác nhận mật khẩu cũ thất bại và mật khẩu mới đăng nhập được.
- [ ] Link hết hạn hoặc đã dùng không đổi được mật khẩu, có đường yêu cầu lại. Không ghi token vào log.

## PH03.5 — Thư viện (ST01–ST03)

**Wireframe FE** — [library](../../wireframe/app/app.js#L99-L103), [dòng bộ, tab và bộ lọc](../../wireframe/app/app.js#L63-L70), [thao tác trong chi tiết](../../wireframe/app/app.js#L104-L113), [enroll và remove-deck](../../wireframe/app/app.js#L463-L468), [hộp xác nhận](../../wireframe/app/app.js#L332-L338), [Bộ đang học trên trang chủ](../../wireframe/app/app.js#L92-L93) · [tab và số kết quả](../../wireframe/app/style.css#L539-L562). Chỉ hiện bộ đang theo học, chưa bật tab bộ riêng và lưu trữ cá nhân.

- Bổ sung RPC thêm, liệt kê, tìm/lọc và gỡ qua `user_decks`. Lấy người dùng từ phiên xác thực. Gỡ chuyển sang `removed`, giữ tiến độ, ghi chú và `learning_generation`. Thêm lại phục hồi quan hệ cũ.
- [ ] Nhấn thêm A hai lần chỉ có một dòng. Gỡ A khỏi thư viện người thứ nhất không ảnh hưởng người thứ hai. Dùng tiến độ mẫu để kiểm tra thêm lại giữ nguyên lịch.
- [ ] Bộ lưu trữ vẫn đọc được với người đang theo học, người mới không thêm được. Bộ gỡ khẩn cấp bị chặn cả khi gọi trực tiếp. Không cho đọc hay sửa thư viện người khác.

## PH03.6 — Phiên học và lịch ôn ở backend (ST04–ST07, SYS02–SYS03)

**Wireframe FE** — Không thêm màn hình. Đối chiếu [startSession](../../wireframe/app/mock.js#L180-L193), [flip và rate](../../wireframe/app/mock.js#L194-L214) với [gửi cấu hình](../../wireframe/app/app.js#L421-L428) và [thao tác trong phiên](../../wireframe/app/app.js#L474-L483) để xác định dữ liệu cho PR 7–8. Mock dùng chỉ số 0–3 và khoảng ôn cố định. Flutter gửi mức 1–4 theo thứ tự Chưa nhớ → Dễ, server tính lịch.

PR này nghiệm thu bằng test tích hợp RPC trước khi nối nút học trên app. Dùng các bảng PH01 và đường đọc `get_official_study_item`, `study-media` của PH02.

- **Mở phiên** — Nhận chế độ, phạm vi bộ, giới hạn, thứ tự và cấu hình hiển thị. Chốt danh sách, revision và vị trí trong `study_session_items`. Học mới chỉ lấy thẻ chưa đánh giá. Ôn lấy thẻ có `due_at <= now()` sớm nhất trước. Không tạo phiên rỗng. Chỉ một phiên chính thức đang học hoặc tạm dừng mỗi tài khoản.
- **Ghi đánh giá** — Nhận item, attempt, mức 1–4, `client_event_id`, `writer_epoch` và phiên bản tiến độ dự kiến. Kiểm tra chủ sở hữu, quyền hiện tại, thế hệ học và phiên bản dưới khóa giao dịch. Ghi `review_events`, cập nhật `card_progress`, item và phiên trong cùng giao dịch. Retry cùng mã và nội dung trả kết quả đã ghi, đổi nội dung cùng mã bị từ chối. Trả vị trí tiếp theo hoặc kết quả cuối phiên.
- **Tạm dừng và tiếp tục** — Đọc lại trạng thái đã xác nhận, kiểm tra phiên bản phiên khi đổi trạng thái. Chuyển quyền ghi tăng epoch, thiết bị cũ phải tải lại. Kết thúc sớm giữ lượt đã ghi. Gỡ bộ khỏi thư viện ngừng học bộ đó. Bỏ qua thẻ bị gỡ khẩn cấp, dừng nếu không còn thẻ hợp lệ.

### Lịch ôn v1 đề xuất

Mỗi thẻ được đánh giá một lần trong phiên. Chưa nhớ quay lại ở phiên ôn kế tiếp khi đến hạn. Backend lưu phiên bản thuật toán và khoảng cách trong `scheduler_state`. Tính từ lúc server nhận đánh giá theo UTC, hiển thị theo múi giờ hồ sơ. Gọi d là khoảng cách trước tính bằng ngày, tối thiểu 1.

| Mức | Lần đầu | Các lần sau |
|---|---|---|
| 1 · Chưa nhớ | 10 phút | 10 phút |
| 2 · Khó | 1 ngày | 1,2 × d ngày |
| 3 · Nhớ | 3 ngày | 2 × d ngày |
| 4 · Dễ | 7 ngày | 3 × d ngày |

- [ ] Test thời gian cố định cho cả bốn mức, trước hạn và đúng hạn. Xem/lật không đổi lịch. Dùng dữ liệu local đặt hạn trong quá khứ để test nhanh.
- [ ] Hai yêu cầu mở phiên đồng thời chỉ tạo một phiên. Gửi lại sau mất phản hồi, gửi hai mã cho cùng attempt và ghi từ epoch cũ đều không tăng số lượt lần hai.
- [ ] Từ chối phiên bản cũ, tài khoản bị khóa và item của người khác. Lỗi giữa giao dịch không để lại sự kiện hoặc tiến độ dở dang.

## PH03.7 — Học mới, tiếp tục và kết quả

**Wireframe FE** — [studyOptions, config và studyCard](../../wireframe/app/app.js#L131-L146), [thiết lập mặc định](../../wireframe/app/app.js#L220), [câu hỏi và đáp án](../../wireframe/app/app.js#L151-L161), [lật, gợi ý, đánh giá và tạm dừng](../../wireframe/app/app.js#L474-L483), [kết quả và paused](../../wireframe/app/app.js#L168-L180), [tiếp tục từ trang chủ](../../wireframe/app/app.js#L86) · [thẻ, bốn nút đánh giá và tổng kết](../../wireframe/app/style.css#L774-L911). Dùng lại thẻ PR 2, bỏ nút ghi chú thuộc PH04.

- Từ thư viện chọn số thẻ, thứ tự, mặt trước tiếng Nhật/nghĩa/ảnh và Hiragana hiện/ẩn/chạm để xem. Lưu mặc định hoặc dùng riêng cho phiên. Chế độ ảnh chỉ lấy thẻ có ảnh phù hợp.
- Lật để mở bốn mức đánh giá. Khóa nút khi đang lưu, giữ mã sự kiện khi thử lại, chỉ chuyển thẻ sau xác nhận. Khi mở lại, đối chiếu server trước khi gửi lại lượt chưa rõ kết quả.
- [ ] Chọn 3 thẻ, đánh giá 1, tạm dừng rồi đóng app. Mở lại tiếp tục thẻ 2 đúng cấu hình. Hoàn tất hiện 3 thẻ và phân bố mức tự đánh giá. Phiên đã xong mở lại chỉ hiện kết quả.
- [ ] Ẩn Hiragana không làm lộ cách đọc. Đổi locale giữ revision. Chế độ ảnh hết thẻ có thông báo. Mất mạng lúc lưu không nhảy thẻ hoặc cộng trùng khi thử lại.
- [ ] Nếu còn phiên dở, cho tiếp tục hoặc kết thúc trước khi mở phiên mới. Gỡ khẩn cấp giữa phiên có thông báo và bỏ qua nội dung bị gỡ.

## PH03.8 — Ôn đến hạn và nghiệm thu toàn luồng

**Wireframe FE** — [home và nút ôn](../../wireframe/app/app.js#L71-L85), [ôn trong bộ](../../wireframe/app/app.js#L104-L113), [cấu hình phiên ôn](../../wireframe/app/app.js#L134-L140), [kết quả](../../wireframe/app/app.js#L168-L175) · [khối Ôn hôm nay](../../wireframe/app/style.css#L311-L325), [tổng kết](../../wireframe/app/style.css#L883-L911). Mock chọn bộ đến hạn đầu tiên. Trên app, nút ở trang chủ lấy toàn thư viện, nút trong chi tiết chỉ lấy bộ hiện tại. Bổ sung số còn hạn và thời điểm ôn kế tiếp.

- Nối Ôn hôm nay trên toàn thư viện và Ôn trong bộ vào luồng học của PR 7. Hiển thị số đã ôn, số thẻ còn đến hạn và lần ôn gần nhất sắp tới khi hàng đợi rỗng.
- [ ] Đặt 2 thẻ A và 1 thẻ B đến hạn xen kẽ, thêm 1 thẻ tương lai. Ôn riêng A chỉ lấy A. Với dữ liệu ban đầu, ôn toàn thư viện giới hạn 2 lấy đúng hai thẻ đến hạn sớm nhất và báo còn 1.
- [ ] Đổi giờ thiết bị không làm thẻ đến hạn sớm. Khi thiết bị khác đã ghi, tải lại hàng đợi và không chấm trùng. Gỡ bộ thì ngừng ôn, thêm lại giữ lịch.

**Điều kiện đóng PH03** — Dùng tài khoản mới học thử A, đăng ký, đăng nhập, thêm A, học mới, tạm dừng, mở lại và hoàn tất. Chọn Chưa nhớ cho một thẻ, quay lại sau 10 phút để ôn. Đối chiếu lịch mới và đúng hai sự kiện cho thẻ đó kể cả khi retry. Ghi kết quả kiểm thử vào PR 8 và cập nhật trạng thái roadmap sau khi đạt.
