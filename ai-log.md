# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Liệt kê các đường API và trường hợp chưa có test trong `starter-booking-app`, chọn ít nhất 3 trường hợp và viết test giữ hành vi hiện tại trong file test mới rồi commit trước khi refactor. | Liệt kê 8 nhóm thiếu test, chọn 6 trường hợp đưa vào `tests/bookings-characterization.api.test.js` (`GET /api/rooms`, `weeks > 12` & full conflict, `POST` cancel & empty body, hủy lịch đã hủy, `following` toàn quá khứ, `reschedule` JSON hỏng & `404`). | Chạy `npm test` (`33/33` pass) và kiểm tra `git log --oneline` thấy commit `6272d89` đứng trước commit refactor. |
| 2 | Tách toàn bộ các đường `/api/bookings*` từ `server/index.js` sang `server/bookings.js`, không sửa bất kỳ file test nào và không sửa hành vi lạ đang có. | Tạo `server/bookings.js` xuất `handleBookingRoutes` và rút gọn `server/index.js` chỉ còn phục vụ tĩnh, `/api/health`, `/api/rooms` và ủy quyền `/api/bookings*`. | Kiểm tra `git status --short` trước khi commit (chỉ `server/index.js` và `server/bookings.js`), chạy `npm test` (`33/33` pass) và xem `git show --stat HEAD`. |
| 3 | Chạy web tại `http://localhost:5190` để kiểm thử thực tế: đặt lịch đơn, đặt chuỗi lặp, hủy 1 lịch, hủy cả chuỗi lặp và tải lại trang. | Hoàn thành cả 6 bước trên giao diện thật, lưu ảnh màn hình `evidence/web-ui-verification.png` và log `evidence/web-ui-check.txt`. | Xem trực tiếp ảnh chụp sau khi tải lại trang: `"Họp kiểm thử đơn"` và 3 buổi `"Họp kiểm thử chuỗi"` đều giữ trạng thái `"Đã hủy"`. |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Không có lệch phạm vi trong commit refactor (`server/index.js` và `server/bookings.js`, `0` file test bị sửa). Khi kiểm thử UI phát hiện vài chi tiết hiển thị nhỏ (ô `<select>` Phòng trống thoáng qua khi tải đầu, 3 nút trong modal hủy chuỗi bị xuống 2 dòng).
- Phát hiện bằng cách nào: Quan sát trực tiếp quá trình kiểm thử giao diện web ở bước 3 và đọc `git show --stat HEAD` ở bước 2.
- Đã xử lý và kiểm lại ra sao: Giữ đúng kỷ luật refactor — không sửa lẫn các lỗi hành vi hay hiển thị trong commit tách file; ghi lại đầy đủ vào mục "Hành vi lạ ghi nhận được" trong `answers.md`.
