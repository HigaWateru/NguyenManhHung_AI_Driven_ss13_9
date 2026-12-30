# Báo cáo Bài 09 - Tách phần lịch ra file riêng

## 1. Các đường API và trường hợp chưa có test (trước khi refactor)

| STT | Đường API | Trường hợp chưa có test trước đó | Đã bổ sung? |
| --- | --- | --- | --- |
| 1 | `GET /api/rooms` | Không truyền `?date` (không kèm `bookedSlots`); truyền `?date` bỏ qua các lịch đã hủy | Có (ca #1) |
| 2 | `POST /api/bookings` | Lặp hằng tuần với `weeks > 12` (vd: `13`); tất cả tuần lặp đều trùng giờ kể cả khi `skipConflicts: true` | Có (ca #2) |
| 3 | `POST /api/bookings/:id/cancel` | Dùng HTTP method `POST` (chỉ mới test `PATCH`) và gọi `PATCH` với body rỗng `""` | Có (ca #3) |
| 4 | `PATCH /api/bookings/:id/cancel` | Hủy lại một lịch tương lai đã ở trạng thái `cancelled` | Có (ca #4) |
| 5 | `PATCH /api/bookings/:id/cancel` | `scope: "following"` khi toàn bộ các buổi chưa hủy từ ngày đó trở đi đều đã bắt đầu/đã qua | Có (ca #5) |
| 6 | `PATCH /api/bookings/:id/reschedule` | Gửi JSON hỏng `{bad` và gọi đường `/api/*` không tồn tại | Có (ca #6) |
| 7 | `GET /api/bookings` | Không truyền `?owner` (kiểm tra thứ tự sắp xếp khi trả toàn bộ lịch) | Chưa chọn (chỉ kiểm ngầm trong `safety.api.test.js`) |
| 8 | `PATCH /api/bookings/:id/cancel` | Gửi `scope` khác `"single"` / `"following"` (hiện mặc định rơi về `"single"`) | Chưa chọn (ghi nhận ở mục 3) |

**6 trường hợp đã chọn bổ sung** được viết trong [`tests/bookings-characterization.api.test.js`](./tests/bookings-characterization.api.test.js) và **commit trước khi refactor**:
- `899e24a` `chore: starting point`
- `6272d89` `test: add characterization tests for uncovered booking routes` (commit test TRƯỚC)
- `44c94a6` `refactor: extract booking routes into server/bookings.js` (commit refactor SAU, không chạm file test)

## 2. Hành vi lạ ghi nhận được (giữ nguyên, KHÔNG sửa trong commit refactor)

| STT | Mô tả hành vi hiện tại | Ghi chú |
| --- | --- | --- |
| 1 | `PATCH /api/bookings/:id/cancel` trên lịch tương lai đã hủy vẫn trả `200` với `cancelledIds: []` thay vì `409`. | Đã khóa hành vi bằng characterization test #4, giữ nguyên khi tách file. |
| 2 | `POST /api/bookings` chấp nhận ngày quá khứ (như `2020-01-01`) trả `201`. | Không sửa để không phá hành vi và fixture hiện có. |
| 3 | `PATCH /api/bookings/:id/cancel` không báo lỗi khi `scope` không hợp lệ (âm thầm fallback về `'single'`). | Giữ nguyên logic gốc khi tách sang `server/bookings.js`. |
| 4 | `POST /api/bookings` với body `null` trả `400 {"error":"Thông tin chưa hợp lệ"}` thay vì `"Dữ liệu không hợp lệ"` do `JSON.parse(raw) || {}`. | Giữ nguyên logic gốc khi tách file. |
| 5 | `PATCH /api/bookings/:id/reschedule` không kiểm tra giới hạn `roomId` / trùng `owner`, và trên UI lần tải đầu ô chọn `Phòng` từng hiển thị trống thoáng qua trước khi tương tác dù DOM đã chọn `Phòng Sen`. | Chỉ ghi nhận, không sửa trong bài refactor. |

## 3. So sánh số test trước và sau & danh sách file đổi

| Mốc | Số lượng test | Pass / Fail | Tệp bằng chứng |
| --- | --- | --- | --- |
| Ban đầu (`899e24a`) | 27 | `27 pass / 0 fail` | [`evidence/baseline-tests.txt`](./evidence/baseline-tests.txt) |
| Sau khi thêm test giữ hành vi (`6272d89`) | 33 | `33 pass / 0 fail` | [`evidence/characterization-tests.txt`](./evidence/characterization-tests.txt) |
| Sau khi tách `server/bookings.js` (`44c94a6`) | 33 | `33 pass / 0 fail` | [`evidence/post-refactor-tests.txt`](./evidence/post-refactor-tests.txt) |

**Danh sách file đổi trong commit refactor `44c94a6`** (xem [`evidence/refactor-git-diff-stat.txt`](./evidence/refactor-git-diff-stat.txt)):

```text
 server/bookings.js | 230 +++++++++++++++++++++++++++++++++++++++++++++++++++++
 server/index.js    | 206 +----------------------------------------------
 2 files changed, 233 insertions(+), 203 deletions(-)
```

- **Số file test bị sửa trong commit refactor:** `0`.

## 4. Kết quả kiểm thử trực tiếp trên web (`http://localhost:5190`)

Chi tiết log tại [`evidence/web-ui-check.txt`](./evidence/web-ui-check.txt) và ảnh chụp màn hình sau khi tải lại trang tại [`evidence/web-ui-verification.png`](./evidence/web-ui-verification.png):

1. Đặt 1 lịch đơn (`Phòng Sen`, `"Họp kiểm thử đơn"`, `10/04/2027`, `09:00–10:00`) -> thông báo `"Đã đặt phòng"`.
2. Đặt 1 chuỗi lặp (`Phòng Trúc`, `"Họp kiểm thử chuỗi"`, `12/04/2027`, `14:00–15:00`, lặp `3` tuần) -> thông báo `"Đã đặt 3 buổi hằng tuần"`.
3. Sang tab `Lịch của tôi`: thấy đủ lịch đơn và 3 buổi của chuỗi lặp đều ở trạng thái `"Đã đặt"`.
4. Hủy 1 lịch đơn (`"Họp kiểm thử đơn"` -> `Xác nhận hủy`) -> chuyển sang `"Đã hủy"`.
5. Hủy cả chuỗi lặp (bấm `Hủy lịch` ở buổi `12/04/2027` -> `Hủy các buổi còn lại`) -> cả 3 buổi (`12/04/2027`, `19/04/2027`, `26/04/2027`) chuyển sang `"Đã hủy"`.
6. Tải lại trang và mở lại `Lịch của tôi`: cả 4 lịch đã hủy vẫn giữ trạng thái `"Đã hủy"`, 2 lịch mẫu vẫn là `"Đã đặt"`.
