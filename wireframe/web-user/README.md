# Nihongo Cards · Mockup web người học

Mở `wireframe/web-user/index.html` trong trình duyệt, hoặc chạy từ thư mục gốc của repo.

```sh
rtk proxy open wireframe/web-user/index.html
```

Mockup dùng giao diện web responsive theo [hệ thiết kế Planz](../../docs/www.planz.ai-DESIGN.md) và dùng chung 34 màn, 11 tình huống review cùng dữ liệu với [mockup app](../app/README.md). Màn mặc định là Trang chủ của Minh Anh. Mở **Review** để chọn màn, tình huống, chuyển sang khách hoặc reset dữ liệu. Có thể mở trực tiếp màn bằng URL hash, ví dụ `index.html#/library?scope=archived`.

Dùng tài khoản mẫu `demo@nihongo.test` / `demo1234`. Thao tác tài khoản, ảnh và lịch ôn là giả lập. Dữ liệu chỉ tồn tại trong bộ nhớ của trang và được khởi tạo lại khi tải lại.

Chọn English hoặc Tiếng Việt trong Cài đặt chung hoặc khi xem với tư cách khách. Bản mẫu lưu lựa chọn theo trình duyệt.

## Kiểm tra

```sh
rtk proxy node --test wireframe/app/mock.test.cjs
rtk proxy node wireframe/app/dom.test.cjs --web
rtk proxy node wireframe/app/dom.test.cjs
```

Kiểm thử DOM cần Node 22+ và Chrome. Có thể đặt `CHROME_PATH` khi Chrome ở vị trí khác mặc định.
