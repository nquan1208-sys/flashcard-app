# Kế hoạch tổng thể triển khai flashcard MVP

**Phiên bản:** 2.0\
**Ngày cập nhật:** 19/11/2026\
**Nền tảng:** Supabase, web Vue 3 và app Flutter\
**Trạng thái:** Kế hoạch tổng thể, chưa triển khai các phase

Kế hoạch gồm 6 phase lớn để xác định thứ tự phát triển, phạm vi và kết quả cần đạt. Khi chuẩn bị thực hiện một phase, mới kiểm tra hiện trạng và lập kế hoạch các phase nhỏ cho giai đoạn đó. Số lượng phase nhỏ, PR và phương án kỹ thuật được chốt theo tình hình thực tế lúc bắt đầu.

## 1 Phạm vi sản phẩm

### 1.1 Tài liệu tham chiếu

- [Use case](./flashcard-use-cases.md).
- [Sơ đồ use case](./flashcard-use-case-diagrams.md).
- [Thiết kế database MVP](./flashcard-database-design.md).
- [DBML gồm 16 bảng nghiệp vụ](./flashcard-schema.dbml).

### 1.2 Nền tảng hiện có

| Thành phần | Cơ sở triển khai |
|---|---|
| Backend | Supabase Auth, PostgreSQL và Storage; database theo mô hình 16 bảng nghiệp vụ đã chốt |
| Web | Vue 3, TypeScript, Vite, Nuxt UI và Tailwind; một codebase có khu vực admin và người học |
| App | Flutter; Signals cho state, Riverpod cho dependency injection; theo cấu trúc Counter hiện có |
| Ngôn ngữ | English và Tiếng Việt cho giao diện người học, nội dung giải nghĩa và giao diện quản trị |

Tại thời điểm lập kế hoạch, repository mới có starter, chưa có các luồng nghiệp vụ flashcard. Khi mở mỗi phase phải kiểm tra lại code và kết quả những phase trước, không giả định hiện trạng vẫn giữ nguyên.

### 1.3 Phạm vi MVP đã chốt

**Bao gồm:** Tài khoản; bộ thẻ chính thức và cá nhân; Kanji, Hiragana, nghĩa, ảnh và ghi chú; khám phá và thư viện; học mới và ôn tập; tiếp tục phiên; đồng bộ và tiến độ; web admin; quản lý quyền và tài khoản; web người học; chuẩn bị phát hành.

**Các quyết định giữ nguyên:**

- Đăng ký không cần xác minh email; không có chức năng đổi email.
- Người học dùng một lựa chọn cho giao diện và phần giải nghĩa. Nếu thiếu bản nghĩa, hiển thị bản có sẵn kèm nhãn. Admin chọn ngôn ngữ giao diện theo trình duyệt và chọn ngôn ngữ xem trước ngay trong trình biên tập.
- Mỗi bộ tối đa một chủ đề; thiết lập học nằm trong hồ sơ.
- Nội dung cá nhân và ghi chú riêng chỉ thuộc người học, không tự mở quyền đọc cho admin.
- App và web dùng chung tài khoản, dữ liệu và quy tắc tính lịch ôn.

**Hoãn sau MVP:** Yêu thích, báo lỗi nội dung, import CSV, nhiều chủ đề trên một bộ, xác minh email, phát âm, furigana theo cụm, AI, offline và chia sẻ cộng đồng. Quản lý danh mục động và thống kê vận hành nâng cao vẫn thuộc P1; MVP có thể dùng danh mục seed và tổng quan cơ bản.

## 2 Cách sử dụng kế hoạch

### 2.1 Hai cấp kế hoạch

| Cấp | Vai trò | Thời điểm lập | Nội dung |
|---|---|---|---|
| Plan tổng thể này | Xác định các phase lớn và kết quả sản phẩm | Hiện tại | Mục tiêu, phạm vi, phụ thuộc, đầu ra, điều kiện hoàn thành và quyết định còn mở |
| Plan chi tiết của từng phase | Chia nhỏ công việc để triển khai | Khi chuẩn bị bắt đầu phase tương ứng | Phase nhỏ, thứ tự, DB/API/UI liên quan, kiểm thử và PR dự kiến |

Một phase lớn có thể gồm nhiều PR. Mỗi phase nhỏ nên có đầu ra kiểm tra được và thường tương ứng một PR. Các PR hoàn thành sau khi phụ thuộc cần thiết đã có; không phải đợi toàn bộ sản phẩm để merge.

Tài liệu này không cố định danh sách phase nhỏ, số PR, tên RPC, cấu trúc file mới hoặc lịch triển khai chi tiết cho cả dự án từ đầu.

### 2.2 Quy trình bắt đầu một phase lớn

1. Đọc mục tiêu và điều kiện đầu vào của phase trong plan tổng thể.
2. Rà soát code, database, các quyết định và phần đã hoàn thành ở phase trước.
3. Chốt các điểm còn mở ảnh hưởng tới phase đang chuẩn bị làm.
4. Tạo plan chi tiết trong thư mục của phase, ví dụ [kế hoạch PH01](./phase-1/phase-01-backend-plan.md).
5. Chia phase nhỏ theo đầu ra có thể triển khai và kiểm tra; ghi phụ thuộc, nghiệm thu và PR dự kiến.
6. Thực hiện theo plan chi tiết; nếu phạm vi thay đổi, cập nhật tài liệu liên quan.
7. Đối chiếu đầu ra của phase lớn rồi cập nhật trạng thái trong bảng tổng quan.

Chưa tạo trước các file plan chi tiết khi chưa bắt đầu phase đó. Quy ước mã phase nhỏ có thể dùng `PH01.1`, `PH01.2`; đây là cách đặt mã, không phải danh sách công việc đã chốt.

## 3 Tổng quan 6 phase lớn

| Phase | Giai đoạn | Đầu ra chính | Phụ thuộc | Trạng thái |
|---|---|---|---|---|
| PH01 | Nền tảng backend | Database, Auth, quyền nền và dữ liệu mẫu đủ để phát triển feature | Không | Chưa bắt đầu |
| PH02 | Web admin quản lý nội dung | Admin tạo, thêm ảnh và xuất bản bộ thẻ để người học sử dụng | PH01 | Chưa bắt đầu |
| PH03 | App học tập cốt lõi | Người dùng đăng ký, thêm bộ, học mới và ôn tập trên app | PH01, PH02 | Chưa bắt đầu |
| PH04 | Hoàn thiện app và quản trị tài khoản | Nội dung riêng, ghi chú, tiến độ, đồng bộ, hồ sơ và quản lý tài khoản | PH02, PH03 | Chưa bắt đầu |
| PH05 | Web người học | Học và quản lý nội dung trên web bằng cùng tài khoản với app | PH03, PH04 | Chưa bắt đầu |
| PH06 | Tích hợp và phát hành | Release candidate, kiểm tra liên nền tảng và hướng dẫn vận hành | PH02, PH04, PH05 | Chưa bắt đầu |

Thứ tự mặc định là PH01 đến PH06. Nếu cần ưu tiên khác, điều chỉnh khi đã xác định người phụ trách và các phần phụ thuộc thực sự sẵn sàng.

## 4 Phạm vi từng phase lớn

### PH01 Nền tảng backend

**Mục tiêu:** Có nền Supabase dùng chung, đủ an toàn và ổn định để xây admin và app.

**Phụ thuộc:** Không.

**Phạm vi chính:**

- Database theo thiết kế MVP 16 bảng, các ràng buộc dữ liệu và nền phân quyền.
- Supabase Auth, hồ sơ, vai trò và trạng thái tài khoản; đăng ký không cần xác minh email.
- Quy tắc truy cập nội dung chính thức, dữ liệu cá nhân và chức năng admin.
- Môi trường local/test, dữ liệu mẫu và cách khởi tạo admin phục vụ phát triển.

**Đầu ra và điều kiện hoàn thành:** Database có thể dựng lại trên môi trường thử nghiệm xác định; tài khoản mới được tạo đúng quyền; dữ liệu mẫu hợp lệ; các quyền nền được kiểm tra. Những bảng chưa có feature không bị mở quyền ghi tùy ý. Có đủ nền để bắt đầu PH02.

**Cần chốt khi lập plan nhỏ:** Thứ tự migration, phạm vi schema tạo trước, chiến lược kiểm thử quyền và cách bootstrap admin. Hợp đồng nghiệp vụ chi tiết được bổ sung cùng feature sở hữu nó ở các phase sau.

**Lưu ý đầu vào:** Lần rà soát trước ghi nhận CLI Supabase lỗi ghi telemetry trong môi trường thực thi. Cần kiểm tra lại khả năng chạy và baseline 2.117.0 trước khi triển khai; không coi đây là kết luận môi trường phát triển của người dùng đang hỏng.

### PH02 Web admin quản lý nội dung

**Mục tiêu:** Admin tự tạo được bộ flashcard thật để cung cấp cho app và web người học.

**Phụ thuộc:** PH01 có database và quyền nền.

**Phạm vi chính:**

- Đăng nhập admin, điều hướng, kiểm tra quyền và tổng quan nội dung cơ bản.
- Tạo/sửa bộ và thẻ với phần Nhật dùng chung và các bản giải nghĩa Anh/Việt. Cho phép xuất bản với một bản nghĩa. Giao diện admin hỗ trợ cả hai ngôn ngữ.
- Ảnh bìa, ảnh thẻ và vòng đời tệp theo quyền truy cập.
- Xem trước, xuất bản, lưu trữ, khôi phục và gỡ nội dung.
- Backend phục vụ nội dung công khai, xem trước giới hạn và quản lý phiên bản thẻ.

**Đầu ra và điều kiện hoàn thành:** Admin tạo một bộ có chữ và ảnh từ giao diện, kiểm tra rồi xuất bản. Nội dung đã xuất bản có thể được đọc theo đúng quyền; nội dung nháp và dữ liệu riêng không lộ. Sửa thẻ giữ định danh và lịch sử cần thiết. Không cần chờ app hoàn thiện để sử dụng admin quản lý nội dung.

**Cần chốt khi lập plan nhỏ:** Bố cục admin, quy trình soạn/xuất bản, xử lý ảnh và các hợp đồng backend cho nội dung. Chưa làm import CSV, xử lý báo lỗi hoặc quản lý người dùng trong phase này.

### PH03 App học tập cốt lõi

**Mục tiêu:** Người học có thể dùng app để hoàn thành một vòng học và ôn với bộ do admin tạo.

**Phụ thuộc:** PH01 có nền tài khoản/quyền; PH02 cung cấp nội dung và đường truy cập thật.

**Phạm vi chính:**

- Đăng ký, đăng nhập, đăng xuất, khôi phục mật khẩu và điều hướng theo phiên.
- Khám phá, xem chi tiết, học thử và thêm/gỡ bộ trong thư viện.
- Chọn và lưu English/Tiếng Việt, đổi giao diện và phần giải nghĩa trong cùng revision. Cấu hình cách học, hiện/ẩn Hiragana, lật thẻ và đánh giá mức nhớ.
- Học thẻ mới, ôn thẻ đến hạn, tạm dừng/tiếp tục phiên và kết quả buổi học.
- Backend tính lịch ôn, lưu tiến độ và chống ghi trùng hoặc ghi đè sai.

**Đầu ra và điều kiện hoàn thành:** Người dùng đăng ký không cần xác minh email, chọn bộ đã xuất bản, học một phiên rồi quay lại ôn theo lịch. Đóng/mở app tiếp tục được trạng thái đã lưu. Retry hoặc thao tác lặp không tạo thêm lượt đánh giá. Có luồng xử lý mất quyền hoặc nội dung bị gỡ.

**Cần chốt khi lập plan nhỏ:** Thuật toán SRS, cách tổ chức phiên, thiết kế tương tác học và hợp đồng đồng bộ cốt lõi. Các bảo đảm dữ liệu khi có nhiều thiết bị phải có ngay trong backend của phase này; trải nghiệm chuyển thiết bị và thống kê đầy đủ được hoàn thiện ở PH04.

### PH04 Hoàn thiện app và quản trị tài khoản

**Mục tiêu:** Hoàn chỉnh trải nghiệm cá nhân và khả năng vận hành tài khoản cho MVP.

**Phụ thuộc:** PH02 có admin/content/media; PH03 có tài khoản và engine học ổn định.

**Phạm vi chính:**

- Người học tạo/sửa bộ và thẻ riêng có chữ, cách đọc, ảnh, nghĩa bằng một hoặc cả hai ngôn ngữ và ghi chú cá nhân.
- Lưu trữ/khôi phục nội dung cá nhân và xử lý xung đột chỉnh sửa.
- Tiến độ, lịch sử, reset và trải nghiệm tiếp tục học giữa các thiết bị.
- Hồ sơ, thiết lập học, đổi mật khẩu và xóa tài khoản.
- Web admin quản lý trạng thái tài khoản, cấp/thu hồi vai trò và xem audit.

**Đầu ra và điều kiện hoàn thành:** Người dùng tạo bộ riêng, học và ghi chú mà người khác/admin không đọc được dữ liệu riêng. Tiến độ đúng sau đổi thiết bị và reset. Các luồng hồ sơ, mật khẩu và xóa tài khoản hoạt động theo chính sách. Admin quản lý được quyền/trạng thái nhưng không làm mất admin hoạt động cuối cùng hoặc xóa nhầm nội dung chính thức.

**Cần chốt khi lập plan nhỏ:** Thứ tự giữa các nhóm feature, giao diện đồng bộ/xung đột, định nghĩa thống kê, chính sách xóa dữ liệu và cách vận hành tác vụ đặc quyền. Hoàn thành phase này tạo mốc MVP app và web admin đầy đủ, trước khi mở rộng sang web người học.

### PH05 Web người học

**Mục tiêu:** Người dùng có thể học và quản lý nội dung trên trình duyệt với dữ liệu dùng chung với app.

**Phụ thuộc:** PH03 và PH04 đã có các luồng nghiệp vụ cùng hợp đồng backend cần dùng lại.

**Phạm vi chính:**

- Khu vực người học tách khỏi admin, tài khoản và hồ sơ trên web.
- Khám phá, học thử, thư viện và quản lý bộ/thẻ cá nhân.
- Học mới, ôn tập, Hiragana, ghi chú, tiến độ và reset.
- Đồng bộ phiên, ngôn ngữ và dữ liệu giữa web/app; sử dụng cùng thuật toán backend.
- Responsive, bàn phím và các trạng thái tương tác phù hợp với trình duyệt.

**Đầu ra và điều kiện hoàn thành:** Cùng tài khoản nhìn thấy thư viện và nội dung riêng đúng trên cả hai nền tảng. Có thể tạo nội dung trên web, học trên app và tiếp tục trên web mà không nhân lượt hoặc ghi đè tiến độ. Người học không được truy cập chức năng quản trị.

**Cần chốt khi lập plan nhỏ:** Mức tái sử dụng của code web admin, bố cục web học, thứ tự đưa feature lên web và hành vi khi nhiều tab cùng mở. Những hợp đồng backend đã ổn định được dùng lại; thay đổi cần thiết phải được kiểm tra tương thích với app.

### PH06 Tích hợp và phát hành

Nghiệm thu giao diện Anh/Việt, bản nghĩa thay thế và tiến độ khi đổi ngôn ngữ rồi tiếp tục phiên trên thiết bị khác.

**Mục tiêu:** Xác nhận toàn bộ hành trình từ admin tạo nội dung đến học trên app/web đã hoạt động và có thể vận hành.

**Phụ thuộc:** PH02, PH04 và PH05 hoàn thành đầu ra tương ứng.

**Phạm vi chính:**

- Kiểm tra hành trình liên nền tảng, quyền dữ liệu và các lỗi tích hợp còn lại.
- Hoàn thiện nội dung khởi đầu, danh tính sản phẩm và cấu hình build theo môi trường.
- Chuẩn bị migration/rollout, backup/khôi phục, bootstrap admin và xử lý tác vụ lỗi.
- Build, ký và phân phối theo môi trường/tài khoản đã xác định.
- Tài liệu chạy dự án, vận hành và kiểm tra sau triển khai.

**Đầu ra và điều kiện hoàn thành:** Có release candidate cùng kết quả kiểm tra thực tế. Các hành trình cốt lõi qua, không còn lỗi chặn về quyền, lưu lượt học, nội dung riêng hay xóa tài khoản. Các phụ thuộc môi trường, ký và phân phối được đáp ứng hoặc ghi rõ phần chưa hoàn tất. Build thành công không tự đồng nghĩa đã phát hành thành công.

**Cần chốt khi lập plan nhỏ:** Môi trường đích, hạ tầng worker/hosting, thông tin ký, kênh phân phối và thứ tự rollout. Thay đổi hosted hoặc publish chỉ thực hiện trong nhiệm vụ triển khai có phạm vi tương ứng.

## 5 Nguyên tắc xuyên suốt

- Mỗi phase bao gồm phần backend cần thiết cho tính năng của nó; PH01 không phải giai đoạn hoàn thiện trước toàn bộ API cho mọi feature.
- Giữ một nguồn dữ liệu và quy tắc nghiệp vụ dùng chung cho app/web. Không cài lại lịch ôn khác nhau trên từng client.
- Kiểm tra quyền tại backend; chỉ dùng publishable key trong mobile/browser. Không commit env thật hoặc khóa đặc quyền.
- UI chỉ công bố chức năng đã nối được backend; xử lý rõ đang tải, rỗng, lỗi, đang lưu và chưa lưu.
- Mỗi plan nhỏ xác định kiểm thử phù hợp với rủi ro thực tế. Ưu tiên code inspection, static analysis và test tự động theo hướng dẫn dự án; không tự xác minh bằng screenshot.
- Flutter chạy lệnh trong `app/`, Yarn trong `web/`, Supabase CLI tại root; mọi lệnh shell theo quy ước `rtk` của repository.
- Cập nhật trạng thái phase theo kết quả đã xác nhận, không theo số file hoặc màn hình đã tạo.

## 6 Theo dõi hoàn thành

| Mốc | Hành trình cần chứng minh |
|---|---|
| Sau PH01 | Tài khoản và dữ liệu mẫu hợp lệ; quyền nền được kiểm tra trên local/test |
| Sau PH02 | Admin tạo bộ có Kanji, Hiragana và ảnh rồi xuất bản được |
| Sau PH03 | Người dùng đăng ký, thêm bộ, học mới và quay lại ôn trên app |
| Sau PH04 | Bộ riêng, ghi chú, đồng bộ, reset và quản lý/xóa tài khoản hoạt động đúng |
| Sau PH05 | Cùng tài khoản học và quản lý nội dung liên tục trên app/web |
| Sau PH06 | Release candidate được kiểm tra và có hướng dẫn vận hành/phát hành |

PH01 có [kế hoạch triển khai riêng](./phase-1/phase-01-backend-plan.md). Bắt đầu triển khai từ PH01.1 sau khi xác nhận Supabase local khởi động được.
