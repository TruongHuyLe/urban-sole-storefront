# Urban Sole

Cửa hàng sneaker đa thương hiệu chạy local. Bố cục và luồng duyệt sản phẩm tham khảo adidas Việt Nam. Giao diện dùng font Nunito Sans và thang cỡ chữ từ thư mục urban-sole.

## Chạy trong VS Code

Mở thư mục `D:\DoAn2\adidas-vn-demo` và chạy bằng Node.js 20 trở lên.

```powershell
npm.cmd install
npm.cmd run dev
```

Mở [http://127.0.0.1:5173](http://127.0.0.1:5173). Dùng `npm.cmd run check` để kiểm tra cú pháp.

## Chạy kiểm tra tích hợp

Chạy `npm.cmd test` khi `mongod` có trong PATH. Nếu MongoDB được cài ở vị trí khác, đặt biến môi trường `MONGOD_BIN` thành đường dẫn đến `mongod.exe` trước khi chạy. Bộ kiểm tra khởi động một MongoDB riêng với dữ liệu mẫu và xoá thư mục tạm sau khi kết thúc.

## Danh mục và giá

Website tải danh mục qua `GET /api/products`. Backend đọc collection `storefront_products` trong MongoDB, mặc định ở `mongodb://127.0.0.1:27017/urban_sole`. Nếu dùng kết nối khác, đặt `CONNECT_DB` trong file `.env` ở thư mục dự án hoặc trong môi trường terminal. MongoDB cần chạy trước khi mở trang.

Với cơ sở dữ liệu mới, chạy `npm.cmd run seed:catalog` để thêm các sản phẩm mẫu còn thiếu. Lệnh giữ nguyên các sản phẩm đã có cùng mã.

Chạy `npm.cmd run seed:catalog -- --sync-availability` để đồng bộ kích cỡ và trạng thái còn hàng vào MongoDB mà vẫn giữ giá và thông tin khác của sản phẩm đã có.

`GET /api/product?id=cw2288-111` trả về chi tiết theo mã sản phẩm. Túi hàng và yêu thích vẫn dùng bộ nhớ trình duyệt.

## Tài khoản và đặt hàng

Bấm biểu tượng tài khoản để đăng ký, đăng nhập hoặc đăng xuất. Để đặt hàng, thêm sản phẩm có kích cỡ vào túi, điền thông tin giao hàng và chọn xác nhận COD. Backend lấy lại giá từ MongoDB trước khi ghi đơn và đặt trạng thái thanh toán là `unpaid` cho đến khi thu tiền.

MongoDB lưu tài khoản, phiên đăng nhập và đơn hàng trong `storefront_users`, `storefront_sessions` và `storefront_orders`. Phiên có hiệu lực tối đa 7 ngày. Bản chạy local hỗ trợ thanh toán khi nhận hàng.

[Danh mục](public/catalog.js) và [dữ liệu bổ sung](public/sport-products.js) có 50 mẫu, mỗi hãng 10 mẫu gồm adidas, Nike, New Balance, ASICS và PUMA. Có thể kết hợp lọc theo nhu cầu, thương hiệu và đối tượng hoặc ưu đãi.

Giá VND là giá tham khảo từ adidas Việt Nam, Nike Việt Nam, Supersports và Online Sneaker Store. Phần chi tiết hiển thị mã, màu, mô tả và ảnh sản phẩm. Danh mục giữ các cỡ đã có và dùng hệ EU cho mẫu được bổ sung cỡ. Yêu thích và túi hàng được lưu trên thiết bị.

## Extract Design

Đã chạy `npx designlang https://example.com --screenshots`. [Báo cáo](design-extract-output/example-com-design-language.md) ghi ba màu `#eeeeee`, `#000000`, `#0000ee`. Kết quả được lưu làm tài liệu tham khảo. [Mở bản xem trước của báo cáo](design-extract-output/example-com-preview.html).
