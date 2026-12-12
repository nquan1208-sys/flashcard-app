# Kế hoạch làm lại giao diện web admin theo wireframe

Làm lại giao diện trong `web/` theo thứ tự từ nền tảng đến từng màn hình. Mục tiêu là khớp sát nhất có thể về bố cục, kiểu chữ, màu sắc, kích thước, vị trí thao tác và cách giao diện co lại trên màn hình nhỏ. Dùng wireframe đang chạy làm mẫu cho DOM và tương tác, dùng CSS của mẫu làm chuẩn cho kích thước. Dùng Supabase local và nghiệp vụ hiện hành để kiểm tra bằng dữ liệu thật. [Trang khởi tạo](../../wireframe/admin/index.html), [mã dựng màn](../../wireframe/admin/admin.js), [CSS mẫu](../../wireframe/admin/style.css).

## Điểm xuất phát

- Web admin đang chạy Vue + Vite với `@nuxt/ui` 4.11.3. Kế hoạch dùng Nuxt UI trên cấu hình đó và triển khai theo từng màn trong code hiện có. [package.json](../../web/package.json), [vite.config.ts](../../web/vite.config.ts).
- Đăng nhập hai cột, shell responsive, lọc tức thời có debounce, bảng bộ thẻ dùng chung, các modal tạo/sửa/xem trước và cột sắp xếp thẻ đã có. Dùng lại các luồng này làm nền để đối chiếu và chỉnh những điểm còn lệch. [App.vue](../../web/src/App.vue), [AdminContent.vue](../../web/src/screens/decks/AdminContent.vue), [CardManager.vue](../../web/src/screens/cards/CardManager.vue).
- Ảnh bìa đã có trong dữ liệu tóm tắt của tổng quan và danh sách, kèm kiểm thử SQL. Dùng lại hợp đồng này cho giao diện mới. Màn Người dùng và Nhật ký cần API và luồng quản trị của PH04. [Migration ảnh bìa](../../supabase/migrations/20261211150000_admin_deck_summary_cover.sql), [kiểm thử SQL](../../supabase/tests/admin_decks.test.sql), [phạm vi PH04](../flashcard-implementation-plan.md#ph04-hoàn-thiện-app-và-quản-trị-tài-khoản).

## Cách chọn component

1. Ưu tiên Nuxt UI cho thao tác, form, badge, dialog và bảng. Dùng props, theme/token chung rồi đến slots và cấu hình `ui` cục bộ để khớp mẫu. Kiểm tra mỗi lựa chọn ở trạng thái thường, hover, focus, disabled và lỗi trước khi áp dụng cho các màn khác.
2. Dùng HTML ngữ nghĩa và CSS Grid/Flex cho bố cục đặc thù của wireframe như shell, hero, lưới chỉ số và khung đăng nhập. Tái sử dụng `AdminBrand`, `FlashcardArt`, `AdminImage` và `ImageField`.
3. Với control đã thử Nuxt UI qua các điểm tùy biến trên mà vẫn còn sai khác nhìn thấy được hoặc mất hành vi cần thiết, dùng HTML native hoặc component Vue hiện có cho đúng phần đó. Ghi trong PR phần lệch, cách đã thử và cách kiểm tra lại. Giữ nhãn, điều hướng bàn phím, focus và trạng thái disabled của control được thay.

| Vùng | Lựa chọn khi triển khai |
|---|---|
| Nút, badge, trường nhập và form | Dùng `UButton`, `UBadge`, `UForm`, `UFormField`, `UInput`, `UTextarea`. Căn theo nút dạng pill, input bo 10 px và cao tối thiểu 42 px. Dùng chung kiểu cho nút chính, nút hàng và nút cảnh báo. |
| Bộ lọc và chọn ngôn ngữ | Dùng `USelect` với kiểu và slot phù hợp. Dùng lại `select` native trong `LanguagePicker` hoặc tại bộ lọc nếu biến thể Nuxt UI đã thử vẫn lệch về kích thước, nhãn hoặc thao tác bàn phím. |
| Bảng bộ và bảng thẻ | Thử `UTable` với slot cho thumbnail, tên, badge và thao tác. Chỉ thay bảng hiện có sau khi đối chiếu chiều cao hàng, padding, tiêu đề cột, ngữ nghĩa hàng và vùng cuộn ngang. Nếu vẫn lệch, giữ bảng HTML hiện có và các control Nuxt UI bên trong. |
| Modal và ảnh | Giữ `UModal` cho form, xem trước và xác nhận và dùng slot để căn tiêu đề, nút đóng, nội dung và footer. Dùng lại trường file native trong `ImageField` và các nút Nuxt UI cho thao tác ảnh. |

## Các bước triển khai

### 0. Lập mốc đối chiếu trước khi sửa

- Mở wireframe và web admin local với dữ liệu đủ để có bộ nháp, bộ đã xuất bản, ảnh bìa, bản dịch thiếu và tên dài. Đối chiếu theo từng vùng ở 1280, 1050, 800, 560 và 320 px bằng DOM và computed styles. Ghi sai khác cụ thể theo màn và trạng thái để dùng lại khi nghiệm thu.
- Thử tùy biến Nuxt UI trên một nút, một trường nhập, một hàng bảng và một modal. Chốt color tokens, kiểu control và lựa chọn bảng từ kết quả đối chiếu trước khi nhân rộng.

### 1. Nền giao diện, đăng nhập và shell

- Căn màu nền, đào/mint, màu chữ, viền, focus và kiểu chữ Plus Jakarta Sans theo CSS mẫu. Dùng token hiện có và đưa các kiểu lặp về CSS chung. Căn panel và modal bo 20 px. [style.css](../../web/src/style.css), [colors.css](../../web/src/styles/colors.css).
- Đăng nhập theo thứ tự logo → ngôn ngữ → tiêu đề/mô tả → email/mật khẩu → lỗi → Đăng nhập. Căn khung tối đa 960 px, tiêu đề 36 px, hai cột bằng nhau và minh họa ở cột phải. Từ 560 px trở xuống chỉ hiện cột form. Dùng trạng thái phiên và lỗi thật, ô thông tin đăng nhập trống và autocomplete phù hợp. [LoginScreen.vue](../../web/src/screens/login/LoginScreen.vue).
- Căn sidebar sticky rộng 236 px, còn 190 px ở 1050 px trở xuống. Ở 800 px trở xuống, đưa sidebar lên đầu, để menu xuống dòng và ẩn thông tin tài khoản theo mẫu. Trên desktop giữ logo trên cùng, mục đang chọn nền mint, tài khoản và đăng xuất ở đáy. Topbar có breadcrumb bên trái, ngôn ngữ bên phải. Giữ `main` tối đa 1320 px, skip link, `aria-current` và focus khi chuyển trang. Dùng thông tin phiên thật trên shell. [App.vue](../../web/src/App.vue).

### 2. Tổng quan và danh sách bộ thẻ

- Căn hero đào, minh họa và CTA cam **Tạo bộ thẻ**. Căn bốn ô chỉ số theo thứ tự **Bộ thẻ chính thức → Bộ đang nháp → Bộ đã xuất bản → Tổng số thẻ**, với biểu tượng trên nền đào/mint xen kẽ. Ẩn biểu tượng từ 1050 px trở xuống. Ở 560 px trở xuống dùng hai cột chỉ số và ẩn minh họa hero. Dùng tối đa bốn bộ vừa cập nhật từ `admin_deck_overview` và đặt **Xem tất cả** ở đầu panel. [OverviewScreen.vue](../../web/src/screens/overview/OverviewScreen.vue).
- Căn tiêu đề, mô tả và CTA của danh sách phía trên panel trắng. Trong panel, đặt thanh **Tìm theo tên hoặc chủ đề → Trạng thái → Cấp độ → Chủ đề**, tiếp đến bảng và footer số kết quả. Kiểm tra debounce, lọc ngay khi đổi lựa chọn, đặt lại trang đầu, bỏ phản hồi cũ và giữ phân trang 25 bộ/trang của `admin_list_decks`. Chỉ hiện điều khiển phân trang khi có nhiều trang. [AdminContent.vue](../../web/src/screens/decks/AdminContent.vue).
- Căn bảng dùng chung theo thứ tự **Bộ thẻ → Số thẻ → Trạng thái → Cập nhật → Thao tác**. Dùng thumbnail 44 px với ảnh hoặc `あ`, tên và cấp độ/chủ đề, badge, ngày theo locale và **Mở bộ →**. Giữ thông báo tải/rỗng/lỗi, xử lý ảnh lỗi qua `AdminImage` và xử lý phiên khi có 401/403. Hai CTA **Tạo bộ thẻ** mở cùng modal và giữ màn đang xem phía sau. [DeckTable.vue](../../web/src/screens/decks/DeckTable.vue).

### 3. Chi tiết bộ, biên tập và xuất bản

- Căn `#deck/<uuid>` theo thứ tự **← Tất cả bộ thẻ → Tên bộ và metadata → Khối ảnh bìa, mô tả và thao tác cấp bộ → Thẻ trong bộ**. Đặt nút xem trước, sửa và các thao tác trạng thái trong khối nền đào. Giữ liên kết trực tiếp, màn không tìm thấy và quy tắc hiển thị thao tác theo trạng thái.
- Căn panel **Thẻ trong bộ** với nút **Thêm thẻ** ở đầu và năm cột **Mặt trước → Nghĩa / đáp án → Trạng thái → Thứ tự → Thao tác**. Dùng thumbnail mặt trước hoặc số thứ tự, cách đọc dưới mặt trước, và hai nút lên/xuống có nhãn. Giữ điều kiện sắp xếp, sửa và duyệt revision hiện có. [CardManager.vue](../../web/src/screens/cards/CardManager.vue).
- Căn modal tạo/sửa bộ tối đa 600 px, nội dung cuộn trong khung, có nút Đóng/Hủy. Xếp tên Việt/Anh rồi mô tả Việt/Anh, cấp độ và chủ đề cùng hàng khi đủ chỗ, ảnh bìa ở cuối. Giữ `#decks/new` mở hộp thoại trên nền danh sách và chuyển sang chi tiết sau khi tạo thành công. Giữ nội dung đang nhập khi đổi ngôn ngữ hoặc lưu lỗi, xử lý xung đột `row_version` qua luồng tải lại hiện có. [DeckFields.vue](../../web/src/screens/decks/DeckFields.vue), [AdminContent.vue](../../web/src/screens/decks/AdminContent.vue).
- Căn modal thêm/sửa thẻ với trường song ngữ, ảnh riêng từng mặt và nút bật/tắt xem trước thẻ đang soạn. Căn modal xem nội dung đã lưu theo mẫu, dùng mặt trước nền đào và mặt sau nền mint, nút lật, bật/tắt cách đọc và chọn ngôn ngữ xem trước. Khi xem cả bộ, giữ ảnh bìa, bộ chọn thẻ và đưa về mặt trước khi đổi thẻ. Giữ nhãn báo dùng bản dịch thay thế. [CardPreview.vue](../../web/src/screens/cards/CardPreview.vue).
- Căn xác nhận xuất bản trong modal xem trước. Giữ cảnh báo thiếu bản dịch và điều kiện duyệt revision. Modal lưu trữ, gỡ khẩn cấp và khôi phục hiển thị tác động và yêu cầu lý do theo nghiệp vụ hiện hành. Xóa vĩnh viễn thẻ nháp tiếp tục được hoãn theo PH02.6. [ContentStatusMenu.vue](../../web/src/screens/cards/ContentStatusMenu.vue), [PH02.6](phase-02-admin-content-plan.md#ph026--lưu-trữ-gỡ-khẩn-cấp-và-khôi-phục).

### 4. Người dùng và Nhật ký khi PH04 sẵn sàng

- Thêm **Người dùng** với `#users` và `#users/<id>` để mở danh sách lọc sẵn khi đi từ Nhật ký. Căn thanh tìm email/mã và lọc vai trò/trạng thái, bảng **Tài khoản → Vai trò → Trạng thái → Ngày tạo → Thao tác**. Modal khóa/mở khóa và cấp/thu hồi vai trò hiển thị tác động, yêu cầu lý do và xác thực lại khi đổi vai trò. Nối API có kiểm tra admin active, bảo vệ admin active cuối cùng, thu hồi quyền/phiên theo nghiệp vụ và ghi audit.
- Thêm **Nhật ký** tại `#audit` với bộ lọc người thực hiện, hành động, đối tượng và khoảng ngày. Căn bảng **Hành động → Đối tượng → Người thực hiện → Thời điểm → Lý do**, số kết quả và phân trang. Dùng API chỉ đọc dành cho admin. Liên kết đến bộ hoặc danh sách người dùng lọc sẵn khi đối tượng vẫn truy cập được. Kiểm tra lọc kết hợp, bản ghi cuối ngày, đối tượng đã biến mất và tài khoản thiếu quyền.
- Đưa từng mục lên sidebar và breadcrumb khi API tương ứng hoạt động. Bàn giao phần giao diện PH02 sau bước 3. Mốc khớp toàn bộ wireframe bao gồm hai màn PH04. [Phạm vi PH04](../flashcard-implementation-plan.md#ph04-hoàn-thiện-app-và-quản-trị-tài-khoản).

## Kết quả đối chiếu bước 0–1

Đo DOM và computed styles ở 1280, 1050, 800, 560 và 320 px. Dùng bộ nháp có ảnh bìa, tên tiếng Việt dài và thiếu tên tiếng Anh cùng bộ đã xuất bản trên Supabase local.

| Vùng | Mốc trước khi sửa và kết quả |
|---|---|
| Đăng nhập | Ô ngôn ngữ từ 32 lên 42 px và nằm dưới nhãn. Font input từ 13,125 px lên 14 px, đậm 500. Vị trí tiêu đề và email lệch khoảng 1 px sau khi chỉnh. Form thực tế ngắn hơn do mẫu có hướng dẫn tài khoản thử và vùng thông báo trống. |
| Shell | Sidebar giữ các mốc 236/190 px và chuyển lên đầu ở 800 px. Topbar từ 65 lên 102 px ở 560–1280 px, bằng mẫu. Ở 320 px, web vẫn có một hàng điều hướng và topbar 102 px. Mẫu có thêm Người dùng, Nhật ký và nhãn dữ liệu mẫu, khiến menu xuống hai hàng và topbar cao 123 px. |
| Bảng và tổng quan | Hàng tên dài ở 1280 px cao 85 px trên web và 86 px trên mẫu. Ở 320 px, bảng vẫn cuộn trong panel và lưới chỉ số trên web cao 204 px so với 220 px của mẫu. Bản thử `UTable` rộng 1195 px ngay ở viewport 1280 px với tên dài, và ô tên được dựng thành `td` thay cho `th scope="row"`. Giữ bảng HTML có sẵn để xử lý tiếp ở bước 2. |
| Chi tiết và modal | Khối tiêu đề và mô tả chi tiết còn khác về thứ tự, nội dung và khoảng cách ở bước 3. Mẫu modal rộng 600 px trên desktop, trong khi lớp giới hạn mặc định của Nuxt UI giữ web ở 456 px. Sau khi chỉnh, modal web rộng 600 px trên desktop và 292 px ở 320 px. Chiều cao, bố trí trường và footer được đối chiếu tiếp ở bước 3. |

Để chạy lại kiểm thử DOM với web admin, dùng Chrome headless và web local đang chạy. Đặt thông tin hai tài khoản local vào JSON tạm ngoài repo, theo dạng `{"admin":{"email":"…","password":"…"},"learner":{"email":"…","password":"…"}}`. Danh sách bộ cần có ít nhất một ảnh bìa tải được. Từ thư mục gốc chạy `rtk proxy env ADMIN_DOM_FIXTURE=/path/to/temp.json ADMIN_DOM_URL=http://127.0.0.1:5173/ node --test wireframe/admin/dom.test.cjs`.

## Kết quả đối chiếu bước 2–3

Đối chiếu DOM và computed styles ở 1280, 1050, 800, 560 và 320 px. Tổng quan khớp các mốc ẩn biểu tượng, chuyển lưới hai cột và ẩn minh họa. Bảng bộ và bảng thẻ cuộn trong panel ở màn hẹp. Modal rộng tối đa 600 px, còn 292 px ở 320 px. Cấp độ/chủ đề trong form bộ và các cặp trường trong form thẻ xếp cùng hàng khi màn rộng hơn 560 px.

| Vùng | Khác biệt còn lại |
|---|---|
| Tổng quan và danh sách | Bảng HTML giữ tiêu đề theo hàng để hỗ trợ trình đọc màn hình. Bộ lọc Nuxt UI dùng menu tùy biến và danh sách hiện số kết quả từ Supabase với phân trang 25 bộ. Tên bộ tiếng Việt dùng thay thế ở giao diện English có nhãn riêng. |
| Chi tiết | Bảng thẻ giữ thao tác duyệt revision đang chờ. Xem trước cả bộ giữ ảnh bìa và bộ chọn thẻ. |
| Form và modal | Form thẻ có hai trường ảnh và giữ dữ liệu nhiều dòng trong các trường đã hỗ trợ. Các modal giữ thông báo lỗi API, trạng thái tải và luồng xử lý xung đột. |

Để chạy thêm nhánh kiểm thử ghi dữ liệu, bổ sung đối tượng `workflow` vào JSON tạm. Dùng `backend` là URL Supabase local, `key` là publishable key, `peer` là email và mật khẩu của admin local thứ hai, `coveredDeck` là UUID bộ có ảnh tải được, và `prefix` là tiền tố tìm kiếm riêng cho fixture. Tạo 26 bộ cùng cấp JLPT N5 và cùng chủ đề. Bộ `<prefix> 01` là bộ nháp cập nhật mới nhất, có ảnh, tên tiếng Việt dài và thiếu tên tiếng Anh. Bộ `<prefix> 02` đã xuất bản, 24 bộ còn lại ở trạng thái nháp. Dùng tài khoản và dữ liệu local dành riêng cho kiểm thử vì nhánh này tạo bộ, thẻ, ảnh và thay đổi trạng thái.

## Nghiệm thu trước khi bàn giao

- So lại các điểm đã ghi ở bước 0 qua DOM và computed styles tại cả năm kích thước. Kiểm tra thứ tự vùng, font, màu, viền, kích thước, khoảng cách, số cột, trạng thái đang chọn và phạm vi cuộn. Kiểm tra tiếng Việt và English, tên dài, ảnh lỗi, dữ liệu rỗng, trạng thái chờ và lỗi. Mọi sai khác còn lại cần ghi rõ theo màn và lý do. Thực hiện bằng kiểm tra mã, phân tích tĩnh và kiểm thử DOM.
- Dùng Supabase local kiểm tra đăng nhập/đăng xuất, từ chối quyền, hết phiên, đường dẫn trực tiếp, đổi ngôn ngữ, tìm/lọc/phân trang và luồng tạo bộ nháp → thêm/xếp thẻ → chọn/thay/gỡ ảnh → xem trước → xuất bản → lưu trữ/gỡ/khôi phục. Kiểm tra duyệt revision, lỗi lưu và hai admin cùng sửa. Dùng bàn phím kiểm tra focus trong modal, Escape/Hủy và đưa focus về nút mở hoặc tiêu đề đích khi chuyển màn. [Kiểm thử DOM wireframe](../../wireframe/admin/dom.test.cjs).
- Chạy `rtk proxy yarn typecheck`, `rtk proxy yarn test` và `rtk proxy yarn build:local` từ `web/` khi triển khai. Khi có thay đổi hợp đồng dữ liệu hoặc API PH04, chạy `rtk proxy supabase test db` ở repository root và kiểm tra phân trang, quyền truy cập và thu hồi quyền với fixture local.
