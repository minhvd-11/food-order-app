# Daily Lunch Wrapped 2026: ghi chú phát hành

Nhánh `preview/recap-2026`, cập nhật 09/12/2026.

## Có gì mới

- **Trang recap năm `/recap/2026`.** Mỗi người xem lại một năm ăn trưa của chính mình, qua 9 phần:
  1. bìa;
  2. các con số;
  3. món ruột;
  4. hành trình 2026;
  5. thói quen;
  6. tính cách ăn trưa;
  7. giải thưởng;
  8. hẹn gặp lại 2027;
  9. lời chúc.
- **Số liệu từ tháng 1 đến hết tháng 11.** Tháng 12 chưa trọn nên không tính, kể cả trong số liệu cả team. Bìa recap ghi rõ "Số liệu từ 01/01 đến 30/11/2026".
- **Thẻ tính cách úp mặt.** Bấm vào thẻ để lật và xem tính cách ăn trưa của mình.
- **Lối vào.** Link "Recap 2026" trên thanh menu và banner ở trang chủ, chỉ hiện từ 01/12/2026 đến 31/01/2027.
- **Đăng nhập rồi quay lại.** Chưa đăng nhập mà mở recap sẽ được đưa tới trang đăng nhập, xong thì quay về đúng recap. Áp dụng cho cả Google và email.
- **Công cụ nối hồ sơ cho admin (`/admin/link-users`).**
  - Chuyển đơn đã đặt bằng tên khách (chọn tên, không đăng nhập) sang tài khoản Google của cùng người đó.
  - Hiện trước số đơn sẽ chuyển và các ngày bị trùng đơn. Có trùng thì không cho nối.
  - Mỗi lần nối được ghi lại trong log server để có thể hoàn tác bằng tay.
- **Hiệu ứng.** Các phần hiện dần khi cuộn tới và con số đếm lên. Máy bật chế độ giảm chuyển động thì hiển thị ngay, không có chuyển động.
- **Menu trên điện thoại** có thêm dòng "Trang chủ" ở đầu và bỏ dòng "Chế độ tối". Nút đổi giao diện sáng/tối vẫn nằm trên thanh trên cùng.
- **Nhạc nền.** Nút "Bật nhạc nền" ở bìa recap và một nút tròn nổi ở góc dưới bên phải.
  - Đã bật thì nhạc phát tiếp khi chuyển sang trang khác trong web; nút nổi đi theo để tắt hoặc bật lại. Tải lại trang thì nhạc dừng.
  - Nhạc không tự phát: trình duyệt chỉ cho phát sau khi người dùng bấm. File nhạc chỉ được tải khi có người bấm bật.
- **Lời chúc.** Một khối nhỏ ở cuối recap để gửi một câu chúc hoặc cảm nhận, tối đa 100 ký tự.
  - Lời chúc của mọi người bay lên như bong bóng, kèm ảnh đại diện và tên. Bấm "Dừng lại đọc" để dừng lại.
  - Mỗi người một lời chúc mỗi năm. Gửi lại thì thay lời cũ, và sửa hay xoá được lúc nào cũng được.
  - "Đọc tất cả lời chúc" mở danh sách đầy đủ. Admin xoá được lời chúc không phù hợp ngay trong danh sách này.

## Dữ liệu và quyền riêng tư

- Mỗi người chỉ thấy đơn của chính mình. Danh tính lấy từ phiên đăng nhập, không lấy từ đường dẫn.
- Số liệu so với team chỉ là con số tổng hợp ẩn danh:
  - tỉ lệ phần trăm ăn đều, chỉ hiện khi team có từ 5 người trở lên;
  - món cả team chọn nhiều nhất.
- "Tổng giá trị đơn" là tổng giá các đơn đã đặt, **không phải** số tiền đã thanh toán.
- Người có dưới 10 ngày đặt cơm không có phần tính cách, giải thưởng và phần so với team.
- **Lời chúc là công khai** với mọi người mở recap năm đó, kèm tên và ảnh đại diện của người viết. Ngay dưới ô nhập có ghi rõ điều này.
  - Trang không gửi mã người dùng hay email của người khác về trình duyệt.
  - Chỉ ảnh đại diện Google mới được hiển thị. Ảnh từ nguồn khác được thay bằng chữ cái đầu của tên.

## Giới hạn đã biết

- **Đơn đặt bằng tên khách chưa nối** không có trong recap của ai. Trong số liệu team, những hồ sơ này vẫn được tính như một người riêng. Muốn có recap đầy đủ, người đó cần đăng nhập Google một lần rồi nhờ admin nối hồ sơ.
- **Tính cách ăn trưa** được chỉnh ngưỡng theo dữ liệu đến 08/12/2026. Cần chạy lại mô phỏng trên số liệu đã chốt từ tháng 1 đến tháng 11 và chỉnh ngưỡng nếu một kiểu tính cách chiếm quá 40% số người.
- **Tên món** chỉ được gộp khi khác nhau về chữ hoa/thường và khoảng trắng. Món viết khác chữ thì được tính là hai món.
- **Đơn đặt từ 00:00 đến 07:00** (giờ Việt Nam) được tính vào ngày hôm trước, giống cách cả app đang lưu ngày đặt.
- **Nối hồ sơ ngay lúc người đó đang đặt cơm** có thể sinh hai đơn cùng ngày. Nên nối vào lúc không có ai đặt.
- **Lời chúc hiện ngay khi gửi, không qua duyệt.** Không có bộ lọc từ ngữ; admin xoá sau nếu cần.
- **Dung lượng tải.** JavaScript tải lần đầu của trang recap là 201 kB, trong đó khoảng 47 kB là thư viện hiệu ứng. File nhạc tải riêng, chỉ khi bấm bật.
- **Âm lượng trên iPhone/iPad.** iOS không cho web chỉnh âm lượng, nên nhạc bật và tắt ngay, không có hiệu ứng to dần/nhỏ dần.

## Việc còn lại

- Bảng lời chúc `RecapWish` đã được tạo trên DB production và đã bật RLS (09/12/2026). Chỉ còn deploy code.
- Admin kiểm tra tay theo danh sách ở mục Phase 5 của `docs/daily-lunch-wrapped-2026-plan.md`.
- Push nhánh và deploy, khi admin quyết định.
- Nối hồ sơ cho các khách còn lại khi họ đăng nhập Google.
- Chạy lại mô phỏng tính cách trên số liệu tháng 1 đến tháng 11. Số liệu này đã chốt từ 30/11/2026, nên làm được ngay; cần admin đồng ý cho đọc DB.
