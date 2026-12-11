# Danh sách test thủ công — Chấm công & Tính lương

Hướng dẫn: test theo thứ tự từ trên xuống (các phần sau phụ thuộc dữ liệu phần trước).
Đánh dấu `[x]` khi test xong, ghi chú bug ngay bên dưới mục đó nếu có.

---

## 0. Đăng nhập & tài khoản

- [ ] Đăng nhập đúng tài khoản/mật khẩu → vào được Tổng quan
- [ ] Đăng nhập sai mật khẩu → báo lỗi rõ ràng, không crash
- [ ] Đổi mật khẩu lần đầu (nếu tài khoản mới tạo) → bắt buộc đổi, không cho bỏ qua
- [ ] Đăng xuất → quay lại màn hình đăng nhập, không còn thấy dữ liệu cũ
- [ ] Đăng nhập lại sau khi đăng xuất → vào lại bình thường

---

## 1. Thông tin đơn vị

- [ ] Vào trang, xem thông tin hiện có
- [ ] Sửa tên công ty, địa chỉ, MST → bấm Lưu → tải lại trang (hoặc chuyển tab rồi quay lại) → dữ liệu vẫn còn
- [ ] Để trống 1 trường bắt buộc rồi lưu → xem phản ứng (có báo lỗi không, hay lưu rỗng)

---

## 2. Nhân viên

- [ ] Thêm 1 nhân viên mới — điền đầy đủ: họ tên, ngày sinh, ngày vào làm, loại hợp đồng, số người phụ thuộc
- [ ] Mã nhân viên tự sinh đúng thứ tự (NV00x)
- [ ] Sửa thông tin 1 nhân viên đã có → lưu → kiểm tra đã cập nhật
- [ ] Tìm kiếm theo mã → đúng kết quả
- [ ] Tìm kiếm theo tên (có dấu, không dấu) → đúng kết quả
- [ ] Đánh dấu 1 nhân viên **nghỉ việc** → kiểm tra có còn hiện trong danh sách chấm công/bảng lương tháng tiếp theo không (không nên còn)
- [ ] Mở modal **Phụ cấp** của 1 nhân viên → thêm khoản "Lương chính" với ngày hiệu lực
- [ ] Thêm thêm 1-2 khoản phụ cấp khác (cơm, điện thoại, đi lại...) cùng nhân viên đó
- [ ] Thử thêm 2 khoản cùng loại, cùng ngày hiệu lực → phải báo lỗi trùng
- [ ] Xóa 1 khoản phụ cấp → kiểm tra mất khỏi danh sách
- [ ] **Xuất Excel** danh sách nhân viên → mở file ra xem, hộp thoại lưu file có hiện đúng vị trí không (test lại bug dialog vừa sửa)
- [ ] **Tải mẫu Excel** → mở file mẫu, kiểm tra có đúng cột tiêu đề
- [ ] Điền vài dòng vào mẫu rồi **Nhập từ Excel** → kiểm tra nhân viên mới xuất hiện đúng
- [ ] Nhập lại file có trùng mã nhân viên cũ → kiểm tra có ghi đè đúng hay báo lỗi hợp lý

---

## 3. Danh mục phụ cấp

- [ ] Xem danh sách loại phụ cấp mặc định (PC_COM, PC_DI_LAI...)
- [ ] Thêm 1 loại phụ cấp mới, chọn "Miễn thuế" có/không
- [ ] Ngừng dùng 1 loại → kiểm tra có còn chọn được khi thêm phụ cấp cho nhân viên không (không nên còn)
- [ ] Kích hoạt lại → kiểm tra chọn được lại

---

## 4. Chấm công (lưới theo tháng)

- [ ] Chọn đúng tháng/năm hiện tại → thấy đủ danh sách nhân viên đang làm
- [ ] Nhập mã chấm công cho vài ngày của 1 nhân viên (ví dụ: gõ "8" cho ngày công, "PN" cho phép)
- [ ] Bấm **Lưu thay đổi** → tải lại trang → dữ liệu còn nguyên
- [ ] Gõ 1 mã **không tồn tại** (ví dụ "ZZZ") → lưu → kiểm tra có báo lỗi rõ ràng dòng nào sai không
- [ ] Đổi sang tháng khác → quay lại tháng cũ → dữ liệu không bị lẫn giữa các tháng
- [ ] **Xuất Excel** bảng chấm công tháng hiện tại
- [ ] Sửa vài ô trong file Excel vừa xuất, rồi **Nhập lại** → kiểm tra cập nhật đúng, các ô không sửa vẫn giữ nguyên
- [ ] Thử nhập file có mã nhân viên không tồn tại → báo lỗi đúng dòng, không làm hỏng các dòng khác

---

## 5. Giờ vào / ra

- [ ] Chọn 1 ngày cụ thể → nhập giờ vào/ra cho vài nhân viên → lưu
- [ ] Đổi ngày khác rồi quay lại → dữ liệu ngày cũ còn nguyên
- [ ] Xóa giờ (để trống cả 2 ô) → lưu → kiểm tra bản ghi bị xóa đúng (không còn hiện nữa)

---

## 6. Tạm ứng / Hoa hồng

- [ ] Chọn tháng, nhập tạm ứng cho 1-2 nhân viên
- [ ] Nhập doanh số + % hoa hồng cho 1 nhân viên kinh doanh
- [ ] Lưu → đổi tháng → quay lại → dữ liệu còn nguyên
- [ ] Nhập ghi chú có dấu tiếng Việt → lưu → hiển thị đúng không bị lỗi font/encoding

---

## 7. Tăng ca

- [ ] Thêm 1 bản ghi tăng ca (chọn nhân viên, số giờ, ghi chú)
- [ ] Thêm bản ghi thứ 2 **cùng 1 nhân viên, cùng tháng** → phải cho phép (không báo trùng)
- [ ] Xóa 1 bản ghi → kiểm tra mất đúng dòng, không ảnh hưởng dòng khác

---

## 8. Hợp đồng lao động

- [ ] Chọn 1 nhân viên, thêm hợp đồng mới (số HĐ, loại, ngày ký, ngày hiệu lực, thời hạn)
- [ ] **Đính kèm file** (chọn 1 file PDF/ảnh bất kỳ) → kiểm tra hộp thoại chọn file có hiện ra ngay, không bị ẩn phía sau (đây là bug vừa sửa, ưu tiên test kỹ)
- [ ] Đính kèm file khác đè lên → kiểm tra file cũ có bị thay đúng không
- [ ] Mở **Xem phụ lục** → thêm 1 phụ lục (số phụ lục, ngày ký, ngày hiệu lực, ghi chú)
- [ ] Xóa phụ lục → kiểm tra mất đúng
- [ ] Xóa cả hợp đồng → kiểm tra phụ lục bên trong cũng mất theo

---

## 9. Bảng lương — phần quan trọng nhất

- [ ] Chọn tháng đã có đủ dữ liệu chấm công/phụ cấp → kiểm tra bảng lương hiện ra, không có dòng đỏ báo lỗi
- [ ] Nếu có dòng đỏ: đọc kỹ thông báo lỗi, xem thiếu phụ cấp gì rồi bổ sung ở mục 2 (Phụ cấp) → **Chạy thử lại**
- [ ] Đối chiếu thủ công 1 nhân viên: tự tính tay (hoặc so với SALARY_MATA.xlsm cũ nếu tiện) — Lương công, BH, Thuế TNCN, Thực nhận có khớp không
- [ ] Thử 1 nhân viên **thử việc** (employment_type = Thử việc, hoặc mới vào < 30 ngày) → kiểm tra lương tính theo tỷ lệ thử việc đúng
- [ ] Thử 1 nhân viên có **tạm ứng** → kiểm tra số tạm ứng trừ đúng vào thực nhận
- [ ] Bấm **Khóa kỳ lương** → kiểm tra chuyển trạng thái "đã khóa", không sửa được chấm công/tạm ứng tháng đó nữa (thử vào lại mục 4, 6 xem có bị chặn không)
- [ ] Bấm **Mở khóa kỳ** → kiểm tra sửa lại được
- [ ] Khóa lại → bấm **Xuất phiếu lương** → mở file Excel, kiểm tra mỗi nhân viên có đúng 1 sheet, đủ thông tin công ty + người ký

---

## 10. Cấu hình công thức lương

- [ ] Vào tab **Tham số** → xem danh sách, thêm 1 giá trị mới cho tham số đã có (ví dụ CONG_CHUAN) với ngày hiệu lực tương lai
- [ ] Vào tab **Bậc thuế** → xem biểu thuế hiện tại, thử thêm 1 biểu mới với ngày hiệu lực khác
- [ ] Vào tab **Công thức lương** → xem danh sách khoản lương hiện tại
- [ ] Sửa 1 công thức nhỏ (ví dụ đổi tên hiển thị) → bấm **Kiểm tra/Chạy thử** → xem phản hồi
- [ ] Cố ý gõ sai công thức (tham chiếu biến không tồn tại) → Chạy thử → phải báo lỗi rõ, không crash app
- [ ] Sửa đúng → **Lưu thành phiên bản mới** → vào lại Bảng lương xem đã áp dụng công thức mới chưa
- [ ] Kiểm tra kỳ lương đã khóa trước đó **không bị đổi số liệu** dù công thức mới đã thay đổi (đây là điểm quan trọng — lịch sử phải giữ nguyên)

---

## 11. Người dùng & phân quyền

- [ ] Thêm 1 tài khoản mới, vai trò "Nhân viên" (STAFF)
- [ ] Ghi lại mật khẩu tạm được cấp
- [ ] Đăng xuất, đăng nhập bằng tài khoản mới → bắt buộc đổi mật khẩu
- [ ] Sau khi đổi mật khẩu, kiểm tra **sidebar chỉ hiện các mục được cấp quyền xem** (mặc định tài khoản mới không có quyền gì — sidebar nên gần như trống)
- [ ] Đăng xuất, đăng nhập lại bằng admin → vào **Phân quyền** của tài khoản vừa tạo → tick "Xem" + "Sửa" cho vài module (ví dụ Chấm công, Nhân viên)
- [ ] Đăng nhập lại bằng tài khoản STAFF đó → kiểm tra đúng các mục đã cấp quyền hiện ra, mục khác thì ẩn
- [ ] Thử vào 1 module có quyền "Xem" nhưng không có "Sửa" → kiểm tra có bị chặn khi lưu/sửa không
- [ ] **Đặt lại mật khẩu** cho tài khoản STAFF từ màn hình admin → đăng nhập thử bằng mật khẩu mới
- [ ] **Khóa** tài khoản STAFF → thử đăng nhập bằng tài khoản đó → phải bị từ chối
- [ ] Thử khóa tài khoản ADMIN duy nhất đang hoạt động (nếu chỉ còn 1 admin) → phải bị chặn, báo lỗi rõ

---

## 12. Ngày lễ & nghỉ phép

- [ ] Thêm 1 ngày lễ mới
- [ ] Thêm trùng đúng 1 ngày đã có → phải báo lỗi trùng
- [ ] Xóa 1 ngày lễ
- [ ] Vào tab Quy tắc nghỉ phép → xem danh sách mặc định, thử thêm/xóa 1 mức

---

## 13. Cài đặt hệ thống

- [ ] Vào tab **Sao lưu phụ** → chọn 1 thư mục bất kỳ trên máy (ví dụ ổ D) → kiểm tra hộp thoại chọn thư mục hiện đúng
- [ ] Sau khi chọn, đóng app rồi mở lại (hoặc đợi qua ngày) → kiểm tra có file sao lưu mới xuất hiện trong thư mục đã chọn không
- [ ] Bỏ thiết lập thư mục phụ → kiểm tra quay về "Chưa thiết lập"
- [ ] Vào tab **Nhật ký hoạt động** → kiểm tra các thao tác nhạy cảm đã làm ở trên (xóa nhân viên, khóa kỳ lương, tạo công thức mới, xóa hợp đồng...) có xuất hiện đúng trong danh sách, đúng thời gian

---

## 14. Sao lưu / Khôi phục

- [ ] Bấm **Tạo bản sao lưu ngay** → kiểm tra xuất hiện file mới trong danh sách
- [ ] Ghi chú lại 1 vài số liệu hiện tại (ví dụ số nhân viên) rồi **xóa thử 1 nhân viên** bất kỳ (không quan trọng)
- [ ] Chọn bản sao lưu vừa tạo → bấm **Khôi phục** → xác nhận → kiểm tra nhân viên vừa xóa đã quay lại đúng
- [ ] Đóng app giữa chừng khi đang nhập liệu dở (không lưu) → mở lại → kiểm tra app không báo hỏng dữ liệu, mở lại bình thường

---

## Ghi chú chung khi test

- Mỗi khi thấy lỗi: chụp màn hình + ghi rõ **đang ở trang nào, bấm gì, mong đợi gì, thực tế ra sao** — gửi lại để tôi sửa nhanh.
- Ưu tiên test theo đúng thứ tự 1 → 14 vì dữ liệu các mục sau phụ thuộc mục trước (ví dụ Bảng lương cần có Nhân viên + Chấm công + Phụ cấp trước).
- Nếu muốn test lại từ đầu với dữ liệu sạch, báo tôi để xóa dữ liệu demo và seed lại.
