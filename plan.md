Cấu trúc hệ thống sẽ bao gồm: Electron Client (cho học sinh) + Node.js Server (xử lý logic) + Admin Dashboard (cho bạn theo dõi).

Giai đoạn 1: Khởi tạo và Thiết kế Kiến trúc (Tuần 1)
Chốt Tech Stack:

Client: Electron.js (HTML/CSS/JS thuần hoặc dùng React/Vue nếu bạn rành).

Backend: Node.js với Express và Socket.io (xử lý Real-time WebSocket).

Database (Tuỳ chọn): SQLite hoặc Redis (để lưu trạng thái online tạm thời, chưa cần Database phức tạp vội).

Thiết kế luồng dữ liệu (Flow):

Học sinh mở App -> Nhập tên -> App kết nối WebSocket lên Server.

Server ghi nhận "Đang online & Active".

Học sinh click chuột ra ngoài App -> App bắn event blur qua Socket.

Server nhận event -> Bắn tiếp event cảnh báo xuống Admin Dashboard.

Giai đoạn 2: Xây dựng Core Client với Electron.js (Tuần 1 - 2)
Đây là phần cốt lõi đặt trên máy học sinh.

Setup: Chạy npm init và cài đặt electron.

Nhúng Google Meet: Sử dụng thẻ <webview> của Electron để load trang meet.google.com. Việc này giúp cách ly môi trường học với các tab khác.

Bắt sự kiện Focus/Blur:

JavaScript
const { app, BrowserWindow } = require('electron');
// ... khởi tạo cửa sổ win ...
win.on('blur', () => {
    // Gửi tín hiệu qua Socket: Học sinh đã rời khỏi màn hình App
    socket.emit('student-unfocused', { studentId: '123' });
});
win.on('focus', () => {
    // Gửi tín hiệu: Học sinh đã quay lại
    socket.emit('student-focused', { studentId: '123' });
});
Khóa điều hướng: Chặn các event mở tab mới (ví dụ window.open hay target="_blank") để ép học sinh chỉ thao tác trong Meet.

Giai đoạn 3: Phát triển Backend Server (Tuần 2)
Setup Server: Tạo một server Node.js cơ bản.

Cấu hình Socket.io: Lắng nghe các event student-focused, student-unfocused, và disconnect (khi học sinh tắt hẳn App hoặc rớt mạng).

Deploy: Bạn có thể tự dựng một con VPS chạy Ubuntu hoặc RHEL 9, setup Nginx làm Reverse Proxy để đẩy traffic HTTPS vào con Node.js này. Có thể tận dụng luôn các kiến thức về Load Balancing nếu muốn mở rộng hệ thống sau này.

Giai đoạn 4: Xây dựng Admin Dashboard (Tuần 3)
Giao diện: Một trang web đơn giản (chỉ bạn mới có link và mật khẩu truy cập).

Chức năng:

Hiển thị danh sách học sinh đang trong lớp.

Gắn màu sắc trạng thái: Xanh (Đang học nghiêm túc), Vàng (Mất focus/Chuyển tab < 10 giây), Đỏ (Rời màn hình quá lâu hoặc tắt App).

Có âm thanh "Ping" nhỏ khi có một tài khoản chuyển sang trạng thái Đỏ.

Giai đoạn 5: Đóng gói (Packaging) (Tuần 3 - 4)
Sử dụng electron-builder: Cấu hình file package.json để build ra 2 phiên bản:

.exe cho Windows (build khá dễ và trơn tru).

.dmg cho macOS.

Tối ưu dung lượng: Xóa các thư viện devDependencies không cần thiết trước khi đóng gói để file cài đặt nhẹ nhất có thể.

Giai đoạn 6: Testing & Vận hành thực tế (Tuần 4)
UAT (User Acceptance Testing): Trước khi áp dụng rộng rãi, hãy gửi thử file cài đặt cho nhóm học sinh cấp 2 hiện tại (như nhóm của Nam Khánh, Kim Anh, Minh Tuệ, Thảo Trang) cài đặt thử trên cả máy Win và Mac.

Quan sát hành vi: Xem các bạn nhỏ phản ứng thế nào, App chạy có gây giật lag máy khi bật cam/mic trên Meet không, và đặc biệt là xem tụi nhỏ có tìm ra trick nào để "lách" cái event blur của bạn không.

Viết tài liệu hướng dẫn (FAQ): Tạo một file PDF hoặc một video ngắn 1-2 phút hướng dẫn cách tải app, cách ấn "Run anyway" trên Windows Defender hoặc cách click chuột phải chọn "Open" trên Mac để vượt qua cảnh báo bảo mật.