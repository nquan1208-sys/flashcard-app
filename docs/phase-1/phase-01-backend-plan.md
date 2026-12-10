# PH01 — Nền tảng backend

**Trạng thái** — PH01.1 đã nghiệm thu local. PH01.2–PH01.4 chờ triển khai.

Dựng Supabase local có đủ 16 bảng nghiệp vụ, đăng ký email/mật khẩu và phân quyền nền. Kết thúc PH01, người làm web admin có thể dựng lại dữ liệu mẫu, đăng nhập bằng tài khoản admin thử nghiệm và bắt đầu PH02.

Nguồn phạm vi và schema: [Kế hoạch tổng thể](../flashcard-implementation-plan.md#ph01-nền-tảng-backend) · [Thiết kế database](../flashcard-database-design.md) · [DBML](../flashcard-schema.dbml) · [Use case](../flashcard-use-cases.md).

## Hiện trạng

- `supabase/` có cấu hình local, migration tài khoản và seed giữ chỗ. Auth email đã bật đăng ký và tắt xác minh email trong cấu hình local.
- Stack local đã khởi động với CLI `2.117.0`. Auth health endpoint và truy vấn `select 1` đều phản hồi.
- `web/`, `web-user/` và `app/` đã có cấu hình Supabase của starter. PH01 xác nhận luồng qua Auth và Data API local. UI và các hợp đồng nghiệp vụ được triển khai tại phase sở hữu tính năng.

## Thứ tự triển khai

| Mốc | Đầu ra | Phụ thuộc | PR dự kiến |
|---|---|---|---|
| PH01.1 | Supabase local và tài khoản mặc định | — | 1 |
| PH01.2 | Schema nội dung, phiên bản thẻ và quyền đọc nền | PH01.1 | 2 |
| PH01.3 | Schema thư viện, học tập và quản trị nội bộ | PH01.2 | 3 |
| PH01.4 | Seed, bootstrap admin và nghiệm thu tích hợp | PH01.1–PH01.3 | 4 |

Mỗi PR chứa migration và kiểm thử cho phần nó mở ra. Bật RLS và giới hạn grants ngay trong migration tạo bảng. Chỉ cấp quyền trực tiếp cho các thao tác đã có quy tắc và kiểm thử. Kiểm tra cả quyền tới bảng và quyền trên từng hàng. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

### PH01.1 — Môi trường local và Auth

- [x] Tại root, kiểm tra `rtk proxy supabase --version`, chạy `rtk proxy supabase start`, rồi xác nhận API và truy vấn DB local hoạt động. Ghi lại lỗi khởi động nếu gặp và giữ baseline CLI `2.117.0`.
- [x] Tạo `profiles` và `account_access` tham chiếu `auth.users` có sẵn. Tạo cột `profiles.avatar_asset_id` ở bước này và gắn FK sau khi có `media_assets` ở PH01.2.
- [x] Trigger trên Auth tạo hồ sơ, thiết lập học mặc định và quyền `learner` / `active` trong cùng giao dịch. Lấy vai trò và trạng thái từ `account_access` khi kiểm tra quyền. Chủ tài khoản active được đọc hồ sơ và trạng thái của mình. Luồng chỉnh hồ sơ theo `row_version` thuộc PH04.
- [x] **Nghiệm thu:** Đăng ký bằng publishable key nhận phiên ngay và tạo đúng một hàng ở mỗi bảng. Metadata lúc đăng ký không đổi được vai trò hoặc trạng thái. Khách và tài khoản khác không đọc được hồ sơ riêng. Người dùng không tự cập nhật được `account_access`.
- **Kết quả local:** `rtk proxy supabase migration up --local` áp dụng migration và backfill tài khoản Auth thử nghiệm có từ trước. `rtk proxy supabase test db --local` đạt 13/13 và `rtk proxy supabase db advisors --local` không báo vấn đề. Smoke test với hai phiên đăng ký thật xác nhận đủ các điều kiện trên. Access token cấp trước khi chuyển sang `locked` hoặc `deleting` bị chặn đọc cả hai bảng. Đã dọn các tài khoản thử nghiệm sau khi kiểm tra.

### PH01.2 — Nội dung và phiên bản thẻ

- [ ] Tạo `levels`, `topics`, `media_assets`, `decks`, `cards`, `card_revisions` theo thứ tự phụ thuộc. Bổ sung FK avatar sau `media_assets`. Tạo `cards` trước `card_revisions`, rồi bổ sung hai FK ghép cho con trỏ current/draft sau khi có đích `UNIQUE`.
- [ ] Áp dụng CHECK, FK, UNIQUE và index theo DBML. Mở quyền đọc danh mục và bộ official đã xuất bản theo phạm vi MVP. Giới hạn dữ liệu personal cho chủ sở hữu active, kể cả khi người gọi có role admin. Quyền quản trị nền của admin chỉ áp dụng cho nội dung official.
- [ ] Giữ quyền đọc trực tiếp cards/revisions ở phạm vi cần thiết cho admin quản lý official và chủ nội dung personal. Luồng preview tối đa 5 thẻ, phân phối revision theo phiên, ghi nội dung và upload ảnh được mở khi PH02–PH04 có hợp đồng tương ứng. Media giai đoạn này gồm metadata, chưa mở upload hay bucket công khai.
- [ ] **Nghiệm thu:** Tạo được card draft, revision và gắn con trỏ đúng card. FK từ chối revision của card khác. Khách thấy bộ official đã xuất bản nhưng không thấy draft hoặc đọc trực tiếp thẻ/revision. Learner và admin không đọc được nội dung personal của người khác.

### PH01.3 — Thư viện, học tập và quản trị nội bộ

- [ ] Tạo `user_decks`, `card_progress`, `card_notes`, `study_sessions`, `study_session_items`, `review_events`, `admin_audit_logs` và `account_deletion_jobs`. Tạo các bảng cha trước progress, item và event tương ứng.
- [ ] Bổ sung các FK ghép về chủ sở hữu, bộ thẻ và revision. Áp dụng UNIQUE chống trùng sự kiện và attempt, cùng hai unique index có điều kiện cho phiên học chính thức đang mở và job xóa tài khoản chưa hoàn tất.
- [ ] Giới hạn đọc dữ liệu học cho chủ tài khoản active theo thiết kế. Audit và checkpoint xóa tài khoản để nội bộ dùng. Quyền ghi dữ liệu học sẽ đi qua RPC của PH03–PH04. Những quy tắc cần giao dịch, gồm lưu lượt đánh giá, reset và bảo vệ admin active cuối cùng, được triển khai cùng RPC hoặc worker tương ứng.
- [ ] **Nghiệm thu:** Đủ 16 bảng. DB từ chối item sai owner, deck hoặc revision, lượt đánh giá trùng và phiên chính thức mở thứ hai. Learner và admin chỉ đọc được dữ liệu học của mình, tài khoản locked/deleting bị chặn và client không ghi trực tiếp progress, event, audit hay job.

### PH01.4 — Seed, bootstrap admin và nghiệm thu

- [ ] Seed danh mục `levels` và `topics` trong `supabase/seed.sql`. Tách dữ liệu demo phụ thuộc tài khoản thành bước chạy sau seed. Tạo ít nhất một bộ official published, một bộ official draft, một bộ personal, revision nháp và ghi chú riêng để nghiệm thu. Dùng định danh cố định cho dữ liệu demo để chạy lại không nhân bản.
- [ ] Bootstrap local/test qua hai bước: đăng ký tài khoản thử nghiệm bằng Auth rồi dùng SQL đặc quyền trên DB local/test đổi role đúng Auth user ID trong `account_access`. Hướng dẫn chạy lại sau reset, giữ mật khẩu ngoài Git và xác nhận tài khoản đăng nhập được bằng publishable key.
- [ ] Tại root, chạy `rtk proxy supabase db reset --local` trên DB thử nghiệm có thể xóa, sau đó chạy bootstrap và nạp dữ liệu demo. Dùng `rtk proxy supabase test db --local` cho kiểm thử SQL/pgTAP và chạy smoke test Auth/Data API bằng publishable key cùng phiên đăng nhập thực. [Kiểm thử Supabase local](https://supabase.com/docs/guides/local-development/testing/overview)
- [ ] **Nghiệm thu:** Một người khác dựng lại môi trường từ hướng dẫn, chạy được bộ test và tạo được admin thử nghiệm cho PH02. Ghi kết quả lần chạy vào PR bàn giao.

## Ma trận nghiệm thu quyền

| Phiên gọi | Hành vi cần xác nhận |
|---|---|
| Khách | Đọc danh mục và bộ official published. Không truy cập trực tiếp cards/revisions, bộ personal hoặc hồ sơ. |
| Learner A | Đọc hồ sơ, trạng thái và dữ liệu học của mình. Không tự đổi role/status, sửa official hay ghi trực tiếp tiến độ. |
| Learner B | Không đọc được bộ personal, notes, progress hoặc phiên học của A dù biết ID hàng. |
| Admin active | Đọc được nội dung official dành cho quản trị, gồm draft. Không đọc dữ liệu personal của A hoặc B theo quyền admin. |
| Tài khoản locked/deleting | Bị chặn truy cập riêng tư và quyền quản trị, kể cả với access token cấp trước khi đổi trạng thái. |

PH01 hoàn thành khi DB dựng lại được, dữ liệu mẫu hợp lệ, ma trận trên chạy qua và PH02 có tài khoản admin local/test để tích hợp. Các tác vụ trên hosted Supabase thuộc phase triển khai môi trường đích.
