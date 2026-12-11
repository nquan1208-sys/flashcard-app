# Thiết kế database flashcard trên Supabase

**Phiên bản:** 1.1\
**Ngày:** 19/11/2026\
**Đặc tả:** [Use case](./flashcard-use-cases.md) và [Sơ đồ use case](./flashcard-use-case-diagrams.md)\
**Schema để dán vào dbdiagram:** [flashcard-schema.dbml](./flashcard-schema.dbml)

Thiết kế tập trung vào MVP P0: tài khoản, bộ thẻ chính thức và cá nhân, Kanji và Hiragana, ảnh, ghi chú riêng, học và ôn, đồng bộ, quản trị nội dung. Có 16 bảng nghiệp vụ trong schema `public` và một bảng `auth.users` được vẽ rút gọn để thấy liên kết tới Supabase Auth.

Đây là thiết kế để rà soát trước khi viết migration. Chưa tạo bảng, chạy migration hoặc thay đổi cấu hình dự án Supabase. Không có chức năng đổi email; đăng ký và đăng nhập không yêu cầu xác minh email.

## 1 Cách xem sơ đồ

1. Mở file `flashcard-schema.dbml`.
2. Copy toàn bộ nội dung, gồm cả `Project`, `Enum`, `Table`, `Ref` và `TableGroup`.
3. Mở [dbdiagram.io](https://dbdiagram.io), tạo diagram và dán vào editor ở chế độ DBML.
4. Các bảng được chia theo nhóm để xem từng phần.

File DBML dùng tên bảng và cột tiếng Anh; ghi chú giúp phân biệt quyền riêng tư và các ràng buộc nghiệp vụ. `auth.users` là bảng có sẵn của Supabase, chỉ hiển thị cột `id`. Khi viết migration thật không tạo lại bảng này và không chạy nguyên SQL export từ diagram lên Supabase.

## 2 Quyết định thiết kế

| Vấn đề | Thiết kế |
|---|---|
| Đăng nhập và mật khẩu | Supabase Auth quản lý; không tự tạo bảng mật khẩu, token hay phiên xác thực |
| Email | Nguồn dữ liệu là Auth; không sao chép email sang bảng hồ sơ và không có luồng đổi email trong ứng dụng |
| Hồ sơ và quyền | Thiết lập học gộp vào `profiles`; tách `profiles` khỏi `account_access` để việc sửa tên hoặc ảnh không mở quyền sửa role, trạng thái khóa |
| Nội dung chính thức và cá nhân | Dùng chung bảng `decks`, phân biệt bằng `kind`, quyền sở hữu và trạng thái |
| Chủ đề của bộ | Mỗi bộ tối đa một chủ đề qua `decks.topic_id`; cho phép chưa phân loại |
| Quan hệ thẻ và bộ | Một thẻ thuộc một bộ; chưa có chức năng dùng chung thẻ giữa nhiều bộ |
| Kanji và Hiragana | `front_text` và `reading` riêng; không ép mọi từ phải có Kanji |
| Ghi chú | `content_note` là giải thích của tác giả; `card_notes.body` là ghi chú riêng từng người |
| Lưu phiên bản | `cards` là định danh ổn định; `card_revisions` giữ nội dung bất biến theo từng phiên bản |
| Tiến độ và lịch sử | `card_progress` là trạng thái hiện tại; `review_events` là sự kiện đã được chấp nhận |
| Reset | Tăng `user_decks.learning_generation`, xóa tiến độ hiện tại, giữ lịch sử cũ và ghi chú |
| Đồng bộ nhiều thiết bị | Mã sự kiện chống ghi lặp, phiên bản tiến độ và `writer_epoch` cho quyền ghi phiên |
| Ảnh | Supabase Storage giữ tệp; `media_assets` giữ metadata và đường dẫn object |
| Thống kê | Tổng hợp từ dữ liệu đã xác nhận; chưa lưu thêm bảng counter có nguy cơ lệch dữ liệu |

## 3 Danh mục bảng

| Nhóm | Bảng | Vai trò | Phạm vi |
|---|---|---|---|
| Supabase | `auth.users` | Danh tính do Supabase quản lý, chỉ là stub trên diagram | Có sẵn |
| Tài khoản | `profiles` | Tên, ảnh, múi giờ, ngôn ngữ, thiết lập học và phiên bản chung | P0 |
| Tài khoản | `account_access` | Vai trò learner hoặc admin; trạng thái active, locked, deleting | P0 |
| Nội dung | `media_assets` | Metadata ảnh, owner, scope và trạng thái upload | P0 |
| Nội dung | `levels` | Danh mục cấp độ N5 đến N1 hoặc tùy chỉnh | P0 seed, CRUD P1 |
| Nội dung | `topics` | Danh mục chủ đề | P0 seed, CRUD P1 |
| Nội dung | `decks` | Bộ chính thức hoặc cá nhân, tối đa một chủ đề qua `topic_id` | P0 |
| Nội dung | `cards` | Định danh, trạng thái và vị trí thẻ | P0 |
| Nội dung | `card_revisions` | Chữ, cách đọc, nghĩa, ảnh, ví dụ và ghi chú nội dung theo phiên bản | P0 |
| Người học | `user_decks` | Thư viện, trạng thái theo học và thế hệ reset | P0 |
| Người học | `card_progress` | Trạng thái nhớ và lịch ôn hiện tại | P0 |
| Người học | `card_notes` | Ghi chú cá nhân theo người dùng và thẻ | P0 |
| Phiên học | `study_sessions` | Phiên học, thiết lập chụp tại thời điểm bắt đầu và quyền ghi | P0 |
| Phiên học | `study_session_items` | Danh sách thẻ trong phiên, nội dung đã xem, lượt thử và vị trí tiếp tục | P0 |
| Phiên học | `review_events` | Lịch sử đánh giá chính thức, chống trùng và dữ liệu tính lịch | P0 |
| Quản trị | `admin_audit_logs` | Nhật ký quản trị chỉ ghi thêm | P0 |
| Quản trị | `account_deletion_jobs` | Tiến trình xóa tài khoản có checkpoint | P0 |

Các chức năng P1 vẫn nằm trong roadmap use case nhưng các bảng hỗ trợ chưa thuộc DBML MVP. Không giữ khóa ngoại hoặc cột import dự phòng khi bảng đích chưa có.

### 3.1 Những phần đã tinh gọn

| Điều chỉnh | Áp dụng trong MVP | Mở rộng sau |
|---|---|---|
| Gộp `user_settings` vào `profiles` | Bảy trường thiết lập nằm cùng hồ sơ; dùng chung `row_version` | Tách lại khi thiết lập có vòng đời hoặc quyền khác |
| Bỏ `deck_topics` | `decks.topic_id` nullable; mỗi bộ tối đa một chủ đề | Bổ sung bảng nối nếu cần nhiều chủ đề |
| Hoãn `card_favorites` | Chưa có mục yêu thích ST09 | P1 tạo bảng và tính năng tương ứng |
| Hoãn `content_reports` | Chưa có gửi và xử lý báo lỗi ST15, AD08 | P1 bổ sung báo lỗi theo revision |
| Hoãn `import_jobs` | Admin tạo thẻ bằng form; chưa có AD05 | P1 bổ sung import CSV và khóa ngoại liên quan |

Hồ sơ và thiết lập dùng chung một phiên bản. RPC chỉ cập nhật các trường được gửi, kiểm tra `row_version`, tăng phiên bản rồi trả bản mới. Nếu người dùng sửa tên và thiết lập ở hai thiết bị, bên dùng phiên bản cũ phải tải lại/hợp nhất; không gửi toàn bộ hồ sơ cũ để ghi đè các trường khác.

`levels` và `topics` vẫn có bảng riêng để seed danh mục thống nhất. Giao diện quản lý danh mục AD07 và thống kê vận hành AD12 vẫn là P1; chưa cần thêm bảng cho chúng. Thống kê cá nhân ST14 thuộc MVP và tổng hợp từ dữ liệu học hiện có.

## 4 Nội dung một flashcard

Ví dụ thẻ từ vựng:

**Ngôn ngữ** — `profiles.locale` nhận `vi` hoặc `en` và mặc định `vi`. Hồ sơ điều khiển giao diện và nội dung người học. Admin lưu ngôn ngữ giao diện theo trình duyệt. Hướng học `japanese_to_meaning` và `meaning_to_japanese` hoạt động với cả hai lựa chọn.

Các cột `back_text`, `example_translation`, `content_note` chứa bản Việt. Các cột cùng tên có hậu tố `_en` chứa bản Anh trong cùng revision. Tên và mô tả bộ chính thức dùng `title_en`, `description_en`; chủ đề dùng `name_en`. Giữ các cột gốc làm bản Việt. Một nghĩa có nội dung hoặc ảnh đáp án đáp ứng ràng buộc mặt sau. Luồng xuất bản PH02 kiểm tra dữ liệu theo loại thẻ và cho phép một bản nghĩa. Khi thiếu bản được chọn, hiển thị bản có sẵn kèm nhãn ngôn ngữ. Bản dịch ví dụ và ghi chú tác giả theo ngôn ngữ của nghĩa đang hiển thị. Phiên học vẫn dùng cùng revision, vị trí và lịch ôn khi đổi ngôn ngữ.

| Trường trong `card_revisions` | Giá trị |
|---|---|
| `front_text` | 学校 |
| `reading` | がっこう |
| `back_text` | Trường học |
| `front_asset_id` | ID ảnh trường học nếu có |
| `example_text` | 毎日、学校に行きます。 |
| `example_reading` | まいにち、がっこうにいきます。 |
| `example_translation` | Hằng ngày tôi đến trường. |
| `content_note` | Giải thích do tác giả cung cấp |

Với thẻ generic, một mặt có thể chỉ có ảnh; `front_asset_id` và `back_asset_id` cho phép hai mặt dùng ảnh khác nhau. CHECK bảo đảm mỗi mặt có chữ hoặc ảnh. Với thẻ `vocabulary`, RPC còn kiểm tra từ và nghĩa bắt buộc, cách đọc bắt buộc khi có Kanji, không chấp nhận chuỗi cách đọc chỉ gồm khoảng trắng. Từ chỉ có Kana vẫn hợp lệ.

Chưa thêm trường âm On, âm Kun hoặc cấu trúc furigana từng cụm; đó là loại nội dung mở rộng, không nên ép vào `reading` của thẻ từ vựng.

## 5 Phiên bản nội dung và phát hành

`cards.current_revision_id` trỏ tới nội dung đang phục vụ. `draft_revision_id` trỏ tới bản chỉnh sửa chưa công khai. Cả hai dùng khóa ngoại ghép với `cards.id` để không thể trỏ sang nội dung của thẻ khác.

Quy trình tạo và sửa:

1. Tạo bản ghi `cards` ở trạng thái nháp, chưa có con trỏ nội dung.
2. Tạo `card_revisions` với số phiên bản tăng dần trong cùng thẻ.
3. Kiểm tra dữ liệu, ảnh và quyền; gắn bản nháp vào `draft_revision_id`.
4. Với bộ cá nhân, thao tác Lưu có thể áp dụng ngay bản mới. Với nội dung chính thức, admin kiểm tra rồi áp dụng trong giao dịch xuất bản.
5. Đổi `current_revision_id`, xóa con trỏ nháp và tăng `row_version`. Không sửa nội dung revision cũ.

Thao tác áp dụng bản sửa nhỏ lên thẻ chính thức có thể diễn ra ngay sau khi admin kiểm tra và xác nhận Lưu; không yêu cầu một vai trò người duyệt thứ hai. Con trỏ nháp giúp không phát tán dữ liệu chưa hoàn tất.

Phiên học lưu `card_revision_id` trong item. Người học chỉ được xem revision hiện hành hoặc revision được pin trong phiên của chính mình và còn quyền truy cập; không được đọc toàn bộ lịch sử revision của bộ chính thức.

Nếu thẻ hoặc bộ bị gỡ khẩn cấp, backend kiểm tra trạng thái trước khi phục vụ lại revision đã pin. Việc pin không vượt qua quyền gỡ nội dung. Trường hợp nội dung sửa là kiến thức khác, tạo `cards.id` mới thay vì tái sử dụng ID cũ.

## 6 Tiến độ lịch ôn và reset

### 6.1 Lưu một lượt đánh giá

Client không tự ghi `card_progress` hoặc `review_events`. Dùng một RPC nghiệp vụ, ví dụ `submit_review`:

1. Xác định người dùng từ phiên Auth, kiểm tra tài khoản active.
2. Kiểm tra `client_event_id`. Nếu sự kiện cùng người dùng đã thành công, trả kết quả cũ mà không tính lịch lần nữa. Payload khác nhưng cùng khóa phải bị từ chối, không được đổi kết quả đã lưu.
3. Khóa phiên và item theo thứ tự ổn định; kiểm tra chủ sở hữu, trạng thái phiên, mode, thiết bị giữ quyền ghi và `writer_epoch`.
4. Kiểm tra bộ đang theo học, nội dung còn khả dụng, đáp án đã được mở, attempt và generation của item còn khớp thư viện.
5. Khóa quan hệ `user_decks` tương ứng để không đua với reset; khóa progress nếu có. So sánh phiên bản kỳ vọng, với 0 là chưa có progress. Khóa membership giúp hai giao dịch tạo progress đầu tiên không ghi đè nhau.
6. Tính lịch tại backend bằng thuật toán có phiên bản, ghi event, upsert progress và cập nhật item trong cùng giao dịch.
7. Trả kết quả đã lưu cùng phiên bản mới; chỉ lúc đó giao diện chuyển sang trạng thái đã lưu.

Unique `(user_id, client_event_id)` chống gửi lại một sự kiện. Unique `(session_item_id, attempt)` ngăn hai mã sự kiện khác nhau cùng được chấp nhận cho một bước. `writer_epoch` và `row_version` kiểm soát các loại xung đột còn lại; unique riêng lẻ không thay thế giao dịch và kiểm tra quyền.

`review_events` chỉ lưu đánh giá trong phiên chính thức. `free_practice` cập nhật vị trí item nhưng không ghi sự kiện tính lịch, không tăng thống kê lượt ôn chính thức. Học lại nhiều lần trong cùng buổi tăng attempt của item; lịch sử tham chiếu item bất biến về card, revision, deck và generation.

### 6.2 Reset và gỡ bộ

- Gỡ bộ: đổi `user_decks.status` thành `removed`, điền `removed_at`, giữ progress và note; kết thúc phiên liên quan để không nhận lượt mới.
- Thêm lại: đổi về `active`, xóa `removed_at`, không đổi generation.
- Reset: khóa theo cùng thứ tự với RPC review, kết thúc phiên liên quan, tăng generation và xóa progress của bộ trong một giao dịch. Không xóa review event hoặc note.
- Phiên cũ gửi lượt học sau reset: generation không khớp nên bị từ chối. Nếu chỉ gửi lại sự kiện đã lưu trước reset, có thể trả kết quả cũ cho mục đích xác nhận, không khôi phục progress cũ.
- Đếm thẻ mới: thẻ hoạt động không có progress hiện tại; không cần tạo sẵn một hàng progress cho mọi thẻ của mọi người.

Thống kê tiến độ hiện tại dùng generation hiện tại. Thống kê lịch sử dùng sự kiện cũ và thể hiện đúng phạm vi, không tự cộng dữ liệu chu kỳ trước vào số thẻ hiện tại đã nhớ.

### 6.3 Múi giờ

Mốc thời gian là `timestamptz`. Thời gian chấp nhận review do backend quyết định. Event lưu thêm `study_local_date` và `study_timezone` để lịch sử ngày học không bị viết lại mỗi lần người dùng đổi múi giờ. Thiết lập múi giờ mới áp dụng cho sự kiện mới; `due_at` tuyệt đối không dịch chuyển. Nếu sau này cần xem toàn bộ lịch sử quy đổi về múi giờ hiện tại, tính trong truy vấn riêng và ghi rõ ý nghĩa.

## 7 Quyền dữ liệu và RLS cần triển khai

DBML mô tả bảng, CHECK, unique và khóa ngoại; nó không tự triển khai RLS, grants, trigger hay quyền gọi RPC. Migration thật phải bổ sung các chính sách sau.

| Nhóm dữ liệu | Khách | Chủ dữ liệu | Admin ứng dụng |
|---|---|---|---|
| Hồ sơ và thiết lập học trong `profiles` | Không | Đọc và sửa các trường được phép | Chỉ hồ sơ của mình; lookup tài khoản qua endpoint giới hạn |
| `account_access` | Không | Đọc trạng thái của mình, không tự sửa | Đổi vai trò hoặc khóa qua RPC có kiểm tra và audit |
| Bộ và thẻ chính thức | Xem bộ đã xuất bản và tối đa 5 thẻ preview | Xem nội dung phù hợp trạng thái và quan hệ thư viện | Quản lý nội dung chính thức |
| Bộ và thẻ cá nhân | Không | Chỉ chủ bộ | Không được đọc chỉ vì là admin |
| Revision cũ hoặc nháp | Không | Chỉ tác giả hoặc bản pin hợp lệ trong phiên của mình | Quản lý revision của nội dung chính thức |
| Thư viện và progress | Không | Đọc dữ liệu mình; ghi qua RPC tương ứng | Không quản lý thay người học |
| Notes | Không | Chỉ người có `user_id = auth.uid()` và quyền tạo tương ứng | Không đọc notes của người khác |
| Phiên, item và review | Không | Chỉ dữ liệu mình; ghi qua RPC | Chỉ dữ liệu học của mình; thống kê toàn hệ thống qua endpoint tổng hợp |
| Audit | Không | Không có quyền đặc biệt | Đọc phạm vi vận hành được phép; ghi audit do backend |
| Tác vụ xóa tài khoản | Không | Yêu cầu qua RPC, không đọc checkpoint nội bộ | Chỉ xem tổng hợp đã loại thông tin nhạy cảm |

Các lưu ý triển khai:

- Bật RLS trên mọi bảng nghiệp vụ được expose. Với bảng chỉ ghi qua RPC, không cấp quyền INSERT, UPDATE hoặc DELETE trực tiếp cho client.
- RLS là kiểm soát theo hàng, không ngăn tự sửa cột role trong một hàng được phép update. Tách `account_access` và dùng grants/RPC để bảo vệ cột nhạy cảm; không lấy quyền admin từ user metadata do người dùng sửa được.
- Giới hạn 5 thẻ preview không thể thực hiện an toàn bằng `LIMIT 5` ở client. Không cấp anon quyền SELECT tự do trên toàn bộ cards/revisions; dùng endpoint/RPC preview với thứ tự thẻ cố định cho mỗi bộ. Gửi lại request không được duyệt sang các nhóm thẻ khác.
- Hàm kiểm tra quyền truy cập nội dung cần phân biệt official/personal, published/archived/withdrawn, trạng thái card và quan hệ thư viện.
- Notes còn được xem theo chính sách giữ dữ liệu sau khi gỡ bộ, nhưng không tự cấp lại quyền đọc toàn bộ nội dung bộ đã bị gỡ khẩn cấp.
- Nếu dùng `SECURITY DEFINER`, đặt `search_path` an toàn, định danh đầy đủ schema, giới hạn EXECUTE và kiểm tra `auth.uid()`, role, trạng thái tài khoản ngay trong hàm. Hàm đặc quyền không tự làm phát sinh quyền đọc notes cho admin.
- Đổi role và khóa tài khoản phải được backend kiểm tra lại; không chỉ chờ JWT cũ hết hạn. Tài khoản bị khóa hoặc deleting phải bị chặn ở các truy vấn riêng tư và RPC ghi.
- Trigger đăng ký tạo `profiles` có thiết lập mặc định và `account_access` nguyên tử. Role mặc định luôn learner, status active; không nhận role/status từ form đăng ký.

## 8 Ảnh và Supabase Storage

`media_assets` không thay thế `storage.objects`. Không thêm FK từ bảng nghiệp vụ vào cấu trúc Storage nội bộ trong bản thiết kế này; liên kết bằng cặp bucket và object path để không phụ thuộc vòng đời metadata do dịch vụ quản lý.

Đề xuất dùng các bucket private cho ảnh cá nhân và ảnh chính thức. MVP chỉ upload ảnh; chưa có bucket hoặc tác vụ import CSV.

1. Backend kiểm tra quyền rồi cấp quyền upload tới path phù hợp.
2. Tạo asset pending; kiểm tra MIME thực tế, kích thước và định dạng.
3. Sau khi upload và kiểm tra thành công, đổi asset ready rồi mới cho gắn vào nội dung.
4. Khi gắn ảnh, kiểm tra ảnh cá nhân thuộc cùng chủ bộ hoặc hồ sơ; nội dung chính thức chỉ dùng ảnh official. FK tồn tại không thay thế kiểm tra scope/owner.
5. Khi đọc, kiểm tra quyền theo hồ sơ hoặc nội dung tham chiếu rồi cấp URL ngắn hạn hoặc stream qua endpoint kiểm soát.
6. Gỡ ảnh chỉ xóa liên kết hiện tại. Nếu revision lịch sử còn tham chiếu, giữ ảnh cho lịch sử hợp lệ; không xóa tệp chỉ vì UI đang không còn hiển thị.
7. Dọn pending không còn dùng và xóa tệp qua Storage API sau khi kiểm tra mọi tham chiếu, rồi mới xóa metadata ứng dụng.

URL ký đã cấp có thể còn dùng được đến khi hết hạn; không cam kết gỡ khẩn cấp có thể thu hồi mọi bản ảnh đã được tải hoặc cache. Với nội dung cần thu hồi mạnh hơn, dùng proxy có kiểm tra quyền mỗi request và chính sách cache phù hợp.

## 9 Các ràng buộc cần bổ sung trong SQL

### 9.1 Chỉ một phiên học chính thức chưa kết thúc

DBML đã ghi index truy vấn, nhưng index unique có điều kiện cần bổ sung ở migration:

```sql
CREATE UNIQUE INDEX study_sessions_one_open_scheduled
ON public.study_sessions (user_id)
WHERE mode <> 'free_practice'
  AND status IN ('active', 'paused');
```

Không áp dụng cho phiên free practice. Khi gỡ bộ hoặc reset, đóng các phiên có item liên quan, kể cả phiên trộn nhiều bộ, để không giữ phiên cũ ở trạng thái có quyền ghi.

### 9.2 Tác vụ xóa tài khoản đang xử lý

```sql
CREATE UNIQUE INDEX account_deletion_one_unfinished
ON public.account_deletion_jobs (user_id)
WHERE user_id IS NOT NULL AND status <> 'completed';
```

Retry sử dụng cùng job thay vì tạo job mới. Chỉ worker được cập nhật checkpoint và trạng thái.

### 9.3 Quy tắc không thể chỉ dùng CHECK theo hàng

- Không được làm mất admin active cuối cùng: mọi thao tác đổi role, khóa hoặc bắt đầu xóa admin dùng cùng một advisory transaction lock hoặc hàng khóa singleton trước khi đếm lại.
- Không chuyển learned card sang deck khác; không thay card kind của kiến thức đã học thành một loại khác qua cập nhật tùy ý.
- Không xuất bản bộ rỗng, thẻ thiếu trường bắt buộc hoặc ảnh chưa ready. Không cho personal deck dùng trạng thái công khai.
- Revision có nội dung bất biến sau insert; một bản nháp đang sửa được thay bằng revision mới. `revision_number` cấp trong khóa card để tránh trùng khi hai thiết bị sửa.
- Không dùng revision của thẻ khác: đã có composite FK. Khi tạo mới, insert card draft trước, insert revision rồi cập nhật pointer trong một giao dịch.
- `learning_generation` trong progress/item phải khớp membership khi ghi; `card_progress` lưu một hàng hiện tại, không dùng FK generation làm khóa để giữ toàn bộ chu kỳ.
- Session item không được đổi card, revision, deck, generation hoặc chủ sở hữu sau khi bắt đầu. Nếu session có `deck_id`, mọi item phải thuộc bộ đó.
- Session free practice không được sinh review event. Không nhận rating trước khi mở đáp án; `answer_revealed_at` do RPC ghi, không do client tự khai.
- Các thao tác nhạy cảm có audit trong cùng giao dịch nếu cùng database. Lỗi audit phải làm thất bại thao tác hoặc có bảo đảm lưu tương đương.
- `updated_at` và `row_version` được backend/trigger cập nhật; không tin phiên bản mới hoặc timestamp do client tự gán.

### 9.4 Index và tìm kiếm

DBML có index phía FK, thư viện theo user, thẻ theo deck/status/order, progress theo user/due và lịch sử theo ngày. Không tạo GIN cho mọi JSONB khi chưa có nhu cầu truy vấn.

Khi triển khai tìm kiếm, nên đánh giá `pg_trgm` cho tên bộ và chuỗi Nhật; không mặc định tokenizer toàn văn tiếng Anh sẽ tách từ tiếng Nhật đúng yêu cầu. Cần kiểm thử bộ dữ liệu Nhật thực tế trước khi chọn index. Tìm trong thư viện phải luôn kết hợp quyền user và trạng thái quan hệ theo học.

## 10 Xóa dữ liệu và giữ lịch sử

Không chỉ gọi xóa `auth.users` rồi chờ cascade giải quyết tất cả. Worker xóa tài khoản thực hiện theo checkpoint và có khả năng retry:

1. Xác thực lại, đặt access status deleting, chặn ghi mới và thu hồi phiên Auth theo cơ chế dịch vụ.
2. Kiểm tra admin cuối cùng; chuyển ownership của bộ official sang admin vận hành khác, giữ ảnh official và nội dung đã xuất bản.
3. Xóa phiên học, item và review của tài khoản theo cascade; xóa membership/progress, notes và dữ liệu riêng cần xóa.
4. Xóa personal decks và revisions sau khi loại các tham chiếu học riêng.
5. Dọn ảnh cá nhân qua Storage API và metadata; xóa avatar link khi cần. Ảnh official hoặc còn phục vụ nội dung official không được xóa theo admin cũ.
6. Loại danh tính khỏi audit cần giữ theo chính sách; không giữ nguyên nội dung tự do có thông tin cá nhân nếu chính sách yêu cầu xóa hoặc biên tập.
7. Xóa Auth user qua API đặc quyền. FK xóa profile và dữ liệu tài khoản liên quan. Đánh dấu job completed, xóa `subject_auth_user_id` khỏi job và tối thiểu hóa checkpoint.

FK `decks.owner_id` dùng RESTRICT để buộc xử lý ownership thay vì vô tình xóa nội dung official theo admin. `media_assets.owner_id` dùng SET NULL cho ảnh official; CHECK không cho ảnh personal mồ côi nên worker phải dọn ảnh personal trước khi xóa profile. Các FK RESTRICT giữ lịch sử thẻ; các đường xóa nghiệp vụ phải được kiểm thử theo đúng thứ tự.

Xóa thẻ chưa từng học cần dọn item của phiên chưa có event và dữ liệu phụ liên quan trước; nếu còn tham chiếu lịch sử, chọn lưu trữ thay vì ép xóa. Không xóa revision đang được pin trong lịch sử còn giữ.

## 11 Các RPC và endpoint nghiệp vụ dự kiến

Tên dưới đây là định hướng để chia phần triển khai, chưa phải API đã có.

| Nhóm | Thao tác |
|---|---|
| Tài khoản | Bootstrap hồ sơ và thiết lập mặc định; sửa hồ sơ/thiết lập theo version chung; request account deletion |
| Nội dung công khai | List public decks; get deck preview giới hạn cố định |
| Thư viện | Add deck; remove deck; reset deck progress |
| Nội dung riêng | Save personal deck; create card revision; apply revision; archive hoặc restore |
| Học tập | Start session; reveal answer; submit review; advance practice item; pause/resume; take over writer |
| Cá nhân | Save hoặc delete note theo version |
| Admin | Save official content; publish/archive/withdraw; lock account; change role |
| Hệ thống | Cleanup assets; process account deletion; aggregate learner statistics |

Không cần API đổi email, bảng email verification, bảng password reset token hoặc bảng đăng nhập tự xây. Khôi phục mật khẩu dùng Supabase Auth; quản lý phiên xác thực dùng dịch vụ Auth, không dùng `study_sessions`.

## 12 Kiểm tra trước khi tạo migration

- DBML parse được và mọi composite FK trỏ tới PK hoặc UNIQUE tương ứng.
- Tạo profile kèm thiết lập mặc định và account_access sau đăng ký không cho tự nâng quyền.
- Anon không vượt qua giới hạn preview bằng truy vấn trực tiếp hoặc phân trang.
- Người học và admin không đọc notes/bộ riêng của tài khoản khác.
- Hai review cùng sự kiện, hai sự kiện cùng attempt, review đua reset và chuyển thiết bị đều cho kết quả nhất quán.
- Sửa nội dung không reset tiến độ; session truy được revision đúng.
- Thẻ/bộ withdrawn không được phục vụ chỉ vì còn trong phiên đã lưu.
- Xóa tài khoản với personal deck, phiên trộn bộ, ảnh avatar, ảnh cũ trong revision và ownership official không bị kẹt FK hay xóa nhầm nội dung.
- Chuỗi thống kê phân biệt số sự kiện, thẻ duy nhất và generation hiện tại; free practice không làm tăng lượt ôn chính thức.
- Không có FK hoặc index trỏ tới bảng/cột P1 đã hoãn; mỗi bộ chỉ tham chiếu tối đa một chủ đề.

## 13 Tài liệu kỹ thuật tham chiếu

- [Cú pháp DBML](https://dbml.dbdiagram.io/docs/): enum, index, CHECK, khóa ngoại ghép và hành vi xóa.
- [Supabase quản lý dữ liệu người dùng](https://supabase.com/docs/guides/auth/managing-user-data): liên kết hồ sơ với `auth.users` và quản lý vòng đời tài khoản.
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security): kiểm soát quyền theo hàng và lưu ý về metadata.
- [Supabase Storage schema](https://supabase.com/docs/guides/storage/schema/design): metadata do dịch vụ quản lý; thao tác tệp qua API.
