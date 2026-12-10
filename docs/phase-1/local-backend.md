# Dựng backend local cho PH02

Chạy tại root với Supabase CLI 2.117.0, Docker và Postman CLI. Chỉ dùng reset trên DB thử nghiệm có thể xóa vì lệnh xóa dữ liệu hiện tại. Để chạy song song với môi trường đang dùng, sao chép repo rồi đổi project ID và các cổng trong `supabase/config.toml` của bản sao.

```sh
rtk proxy supabase start
rtk proxy supabase db reset --local
rtk proxy supabase status
```

Chạy script sau khi dựng local. Script lấy URL và publishable key từ CLI, tạo hoặc đăng nhập ba tài khoản Auth, cấp quyền admin theo UUID rồi nạp demo và chạy pgTAP cùng advisors.

```sh
rtk proxy python3 supabase/bootstrap_demo.py
```

| Vai trò | Email thử nghiệm |
| --- | --- |
| **Admin dùng cho PH02** | `admin@ph014.example.test` |
| Learner A | `learner-a@ph014.example.test` |
| Learner B | `learner-b@ph014.example.test` |

Nhập mật khẩu riêng tại prompt. Khi chạy lại, dùng mật khẩu hiện tại. Sau reset, script tạo lại tài khoản và lấy UUID mới.

## Dùng email riêng làm Admin local

Trong Supabase Studio local (`http://127.0.0.1:55323`), vào **Authentication → Users**, tạo user bằng email riêng và sao chép **User UID**. Mở **SQL Editor → New query**, thay `UUID_CUA_USER` bằng UID vừa sao chép rồi bấm **Run**.

```sql
update public.account_access
set role = 'admin'
where user_id = 'UUID_CUA_USER'
  and status = 'active'
returning user_id, role, status;
```

Kết quả phải trả đúng một hàng với `role = admin` và `status = active`. Sau khi reset DB local, tạo lại user và chạy SQL với UID mới.

## Smoke test Auth và Data API

Đăng nhập cả ba tài khoản qua `POST /auth/v1/token?grant_type=password` với header `apikey` là publishable key, `Content-Type: application/json` và body chứa `email` cùng `password`. Dùng Postman environment JSON tạm với cấu trúc `{"name":"PH01 runtime","values":[{"key":"base_url","value":"http://127.0.0.1:55321","enabled":true}]}`. Thêm các biến `publishable_key`, `admin_id`, `learner_id` (UUID của A) và access token thật vào `admin_token`, `learner_token`, `other_token` tương ứng. Chỉ lưu file ngoài repo và xóa sau khi chạy.

```sh
rtk proxy postman collection run postman/collections/ph01-local --no-report-events \
  -e /path/to/local-runtime.json -i guest -i learner-a -i learner-b -i admin
```

Dùng SQL Editor local đổi trạng thái tài khoản admin theo đúng UUID:

```sql
update public.account_access set status = 'locked'
where user_id = 'ADMIN_UUID' and role = 'admin';
```

```sh
rtk proxy postman collection run postman/collections/ph01-local --no-report-events \
  -e /path/to/local-runtime.json -i inactive-admin
```

Đổi lần lượt sang `deleting` và chạy lại cùng lệnh với token admin ban đầu. Sau đó đặt lại `active` dù bước kiểm thử có lỗi. Dùng tài khoản admin trên cho PH02.

Kết quả nghiệm thu trên stack local riêng gồm 133/133 pgTAP, 34/34 assertions Postman với tài khoản active và 7/7 cho mỗi trạng thái `locked` và `deleting`. Advisors và Postman lint đều không báo vấn đề.
