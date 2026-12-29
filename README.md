# HTQL11C1 — Hệ thống Quản trị Lớp học số 11C1 (Google Sheets + Vercel)

Ứng dụng quản trị lớp học hiện đại ưu tiên điện thoại (**Mobile-First**) với **Frontend triển khai trên Vercel** (React 19 + TypeScript + Tailwind CSS v4 + Recharts + Inter/Roboto) và **Backend + Cơ sở dữ liệu 100% trên Google Sheets** thông qua Google Apps Script (`apps-script/Code.gs`) — miễn phí hoàn toàn, không cần Google Cloud Console, 100% dữ liệu thật.

## Tính năng chính
- **4 vai trò đăng nhập phân quyền & bảo mật chặt chẽ:**
  - **GVCN:** Đăng nhập bằng Email + Mật khẩu quản trị (tự đổi trong Cài đặt); toàn quyền quản trị lớp, xem Mã HS/SĐT Cha-Mẹ-HS và quản lý mật khẩu riêng từng Ban cán sự & từng Phụ huynh.
  - **Ban cán sự (phân quyền cấp lớp & cấp tổ):** Đăng nhập bằng Mã HS + **Mật khẩu riêng từng BCS** (do GVCN cấp). Lớp trưởng / Lớp phó / Bí thư / Thủ quỹ quản lý **cả lớp**; Tổ trưởng / Tổ phó chỉ quản lý **đúng tổ mình** (bảo vệ cả ở Frontend lẫn Google Apps Script).
  - **Học sinh:** Đăng nhập bằng Mã học sinh cá nhân (ẩn công khai) để xem điểm rèn luyện, gửi **Điều em muốn nói** (có chế độ ẩn danh) và check-in cảm xúc mỗi ngày.
  - **Phụ huynh:** Chọn tên con + nhập **Mã Phụ huynh** do GVCN thiết lập để theo dõi rèn luyện và gửi phản hồi / xin phép nghỉ.
- **Responsive ưu tiên điện thoại (Mobile-First):** Thanh Bottom Navigation kính mờ cố định, thẻ học sinh & nhật ký dạng card dễ bấm 1 tay, sơ đồ lớp chuyển từng dãy, toàn bộ modal dạng bottom-sheet mượt mà.
- **Kéo thả Tổ & Phân công Chức vụ:** Kéo thả (hoặc chạm chọn trên điện thoại) học sinh vào Ban cán sự cấp lớp, các Tổ và vị trí Tổ trưởng / Tổ phó, kèm quản lý mật khẩu riêng từng BCS.
- **Sơ đồ lớp học tự setup kéo thả:** Tùy chỉnh linh hoạt số dãy × số bàn × HS/bàn, kéo thả/chạm đổi chỗ tự động, tự xếp theo tổ/ngẫu nhiên, đổi dãy tự cập nhật tổ, đảo góc nhìn GV/HS và in ấn.
- **Điều em muốn nói & Cảm xúc hôm nay:** Hòm thư 6 chủ đề có chế độ **Gửi ẩn danh** và check-in 5 mức cảm xúc mỗi ngày đồng bộ về hộp thư GVCN.
- **Giao diện Aurora Glassmorphism & Pro Analytics:** Sidebar kính tối obsidian, 4 thẻ KPI kính mờ, Chỉ số Sức khỏe Lớp học, biểu đồ thi đua tổ 3 chế độ (Cột / Cộng-Trừ / Radar), Donut phân bổ, Area xu hướng thời gian thực và Nhịp cảm xúc.
- **Tuần học tự động & Kho Sao lưu (Backup/Restore):** Thiết lập khoảng ngày học (Từ ngày → Đến ngày) để tự động tính số tuần & tuần hiện tại, chốt/lưu dữ liệu từng tuần lên tab `LuuTruTuan`, xuất Excel tuần, khôi phục an toàn và tải Backup `.JSON` toàn bộ lớp **11C1**.

## Cài đặt & Triển khai
Xem hướng dẫn chi tiết từng bước (10 tab Google Sheet, cập nhật `Code.gs`, deploy Vercel) trong file [HUONG_DAN_SETUP.md](./HUONG_DAN_SETUP.md).
