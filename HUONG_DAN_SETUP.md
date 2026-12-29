# Hướng dẫn Cài đặt & Sử dụng: Hệ thống Quản trị Lớp học số (Google Sheets + Vercel)

Hệ thống được thiết kế theo mô hình **100% dữ liệu & backend nằm trên Google Sheets** (không cần Google Cloud, không tốn phí duy trì, không dùng dữ liệu mẫu), còn **giao diện web (Frontend) chạy siêu mượt trên Vercel** (tối ưu font tiếng Việt Be Vietnam Pro, tốc độ tải tức thì nhờ SWR cache + Optimistic UI, tương thích điện thoại và máy tính).

---

## Tổng quan 10 tab dữ liệu trên Google Sheets

File Google Sheet lớp **11C1** hiện tại:
- **Spreadsheet ID:** `1aGG8knmMOf3f_eZOKnl78rFss5NAh1l68a-J5RMVSEY`
- **Link mở nhanh:** https://docs.google.com/spreadsheets/d/1aGG8knmMOf3f_eZOKnl78rFss5NAh1l68a-J5RMVSEY/edit

Toàn bộ dữ liệu lớp được tổ chức rõ ràng thành **10 tab** (tự động khởi tạo chuẩn xác bằng 1 click qua hàm `setupSheets()`):

| Tab | Vai trò | Ghi chú |
|---|---|---|
| `CauHinh` | Thông tin trường/lớp **11C1**, GVCN, lịch ngày học (`termStartDate`, `termEndDate`, `autoWeek`), công thức tính điểm, tài khoản GVCN | Đổi trực tiếp trên Sheet hoặc trên Web |
| `HocSinh` | Danh sách 48 học sinh thật (19 cột chuẩn Excel: `id`, `name`, `dob`, `gender`, `to`, `tag`, `pin`, `fatherName`, `motherName`, `fatherPhone`, `motherPhone`, `studentPhone`, `cong`, `tru`, `cp`, `kp`, `tre`, `doan`, `note`) | Mã PIN mặc định là 4 số cuối Mã học sinh; giữ nguyên số 0 đầu của SĐT |
| `LichSuDiem` | Nhật ký chi tiết từng lần cộng/trừ điểm, điểm danh kèm người thực hiện & tuần tự tính | GVCN có nút **Hoàn tác** để tự trả lại điểm nếu bấm nhầm |
| `PhanHoiPH` | Tin nhắn / đơn xin phép của Phụ huynh và phản hồi của GVCN | Đồng bộ hai chiều giữa Cổng PHHS và GVCN |
| `ThongBao` | Bảng tin, lịch họp phụ huynh, lịch kiểm tra (hỗ trợ ghim lên đầu) | Hiển thị ngoài trang chủ và trong Cổng HS / PHHS |
| `DiemDanh` | Điểm danh từng ngày (`CO_MAT`, `CP`, `KP`, `TRE`) | Cung cấp số liệu thật cho 4 thẻ KPI trên Tổng quan và đánh dấu vắng trên Sơ đồ lớp |
| `SoDoLop` | Cấu hình sơ đồ chỗ ngồi (`cols`, `rows`, `seatsPerDesk`, `seatsJson`) | Tự thiết lập số dãy × số bàn × HS/bàn, kéo thả & hoán đổi vị trí ngồi |
| `GopYHS` | Hòm thư **Điều em muốn nói** của học sinh (6 chủ đề, hỗ trợ **Gửi ẩn danh**) | Nếu ẩn danh, hệ thống lưu `AN_DANH` — bảo vệ danh tính hoàn toàn |
| `CamXucHS` | Check-in **Hôm nay em thế nào?** theo ngày (5 mức cảm xúc + lời nhắn ngắn) | Giúp GVCN nắm bắt kịp thời tâm trạng học sinh mỗi ngày |
| `LuuTruTuan` | **Kho lưu trữ & Backup dữ liệu từng tuần** (điểm 48 HS, xếp hạng tổ, điểm TB, ghi chú chốt tuần) | Hỗ trợ xem lại chi tiết, xuất Excel tuần, khôi phục (Restore) an toàn và tải Backup JSON |

---

## Bước 1: Cập nhật mã Backend (`apps-script/Code.gs`) lên Apps Script

> **Nếu bạn đã tạo sẵn file Sheet và Web App trước đó:** Chỉ cần cập nhật mã và tạo **Phiên bản mới** để **giữ nguyên đường link `/exec` cũ** mà không phải sửa lại trên Vercel!

1. Mở file Google Sheet của lớp → chọn menu **Tiện ích mở rộng (Extensions) → Apps Script**.
2. Mở file **`apps-script/Code.gs`** trong thư mục dự án, bấm `Ctrl + A` rồi `Ctrl + C` để copy toàn bộ mã mới nhất.
3. Quay lại trình soạn thảo Apps Script, dán đè toàn bộ nội dung file `Code.gs` (hoặc `Mã.gs`) rồi bấm **Lưu (`Ctrl + S`)**.
4. *(Chỉ cần chạy nếu tạo file Sheet mới hoàn toàn)*: Trên thanh công cụ Apps Script, ở ô chọn hàm bên cạnh nút **Chạy (Run)**, chọn **`setupSheets`** (không chọn `onOpen`) rồi bấm **Chạy**. Lần đầu Google sẽ yêu cầu xác nhận quyền: chọn Gmail của bạn → **Nâng cao** → **Đi tới dự án** → **Cho phép**.

---

## Bước 2: Triển khai / Cập nhật Web App API (`/exec`)

### Trường hợp A: Đã có bản triển khai từ trước (khuyên dùng — giữ nguyên URL `/exec`)
1. Bấm nút **Triển khai (Deploy)** ở góc trên bên phải → chọn **Quản lý các bản triển khai (Manage deployments)**.
2. Bấm biểu tượng **bút chì (Chỉnh sửa / Edit)** ở bản triển khai đang hoạt động.
3. Ở mục **Phiên bản (Version)**, chọn **Phiên bản mới (New version)**.
4. Kiểm tra lại:
   - **Thực thi dưới dạng (Execute as):** **`Tôi (Me)`**
   - **Người có quyền truy cập (Who has access):** **`Bất kỳ ai (Anyone)`**
5. Bấm **Triển khai (Deploy)**. Link `/exec` vẫn giữ nguyên như cũ!

### Trường hợp B: Triển khai lần đầu tiên
1. Bấm **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**.
2. Chọn loại **Ứng dụng web (Web app)**, đặt *Thực thi dưới dạng* là **Tôi (Me)** và *Người có quyền truy cập* là **Bất kỳ ai (Anyone)**.
3. Bấm **Triển khai** và copy đường link kết thúc bằng **`/exec`**.

*(Bảo mật: Dù chọn "Bất kỳ ai" để frontend Vercel gọi được API, mọi dữ liệu đều được bảo vệ bằng đăng nhập, chữ ký token HMAC-SHA256 và kiểm tra quyền hạn GVCN / Cấp lớp / Cấp tổ ngay trong `Code.gs`.)*

---

## Bước 3: Kiểm tra thông tin lớp & mật khẩu quản trị trên Sheet

1. Mở tab **`CauHinh`** trong Google Sheet và rà soát cột **`Value`**:
   - `adminEmail`: Email đăng nhập của GVCN (mặc định `thoaimyn80@gmail.com`).
   - `adminPassword`: Mật khẩu đăng nhập trang web (mặc định `Admin@123` — **nên đổi ngay sang mật khẩu riêng khác mật khẩu Gmail của bạn**).
2. Mở tab **`HocSinh`**:
   - Toàn bộ 48 học sinh thật đã có sẵn đầy đủ Họ tên, Mã HS, Ngày sinh, Tên/SĐT Cha Mẹ, SĐT HS và Mã PIN 4 số (4 số cuối Mã HS).
   - Nếu sau này thêm học sinh trực tiếp trên Sheet mà bỏ trống cột `pin`, hãy bấm menu **`🎓 Quản trị Lớp học → 2. Cấp mã PIN cho học sinh chưa có PIN`**.

---

## Bước 4: Chạy thử trên máy & Deploy lên Vercel

### A. Chạy trên máy tính (tùy chọn)
1. Tạo file `.env.local` ở thư mục gốc dự án:
   ```env
   VITE_GAS_API_URL=https://script.google.com/macros/s/DÁN_LINK_EXEC_CỦA_BẠN/exec
   ```
2. Chạy trong PowerShell:
   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

### B. Deploy lên Vercel (Miễn phí)
1. Đẩy mã nguồn dự án lên GitHub (Private hoặc Public).
2. Đăng nhập [vercel.com](https://vercel.com) → **Add New... → Project** → chọn repo.
3. Trong mục **Environment Variables**, thêm biến:
   - **Key:** `VITE_GAS_API_URL`
   - **Value:** *(Dán link `/exec` ở Bước 2)*
4. Bấm **Deploy**. (Nếu chưa cài biến môi trường, lần đầu mở web sẽ hiện màn hình hướng dẫn dán nhanh link `/exec` trực tiếp trên trình duyệt.)

---

## Bước 5: Phân quyền 3 vai trò & các tính năng nổi bật

### 1. Giáo viên Chủ nhiệm (GVCN) — Toàn quyền lớp
- Đăng nhập bằng `adminEmail` và `adminPassword` (trong tab `CauHinh`).
- **Tổng quan (Pro Analytics Glass):** Chỉ số sức khỏe lớp học, 4 thẻ KPI kính mờ (*Tổng số học sinh*, *Có mặt hôm nay*, *Vắng mặt*, *Ban cán sự lớp*), biểu đồ thi đua tổ 3 chế độ (Cột Điểm TB / Cộng-Trừ / Radar đa chiều), Donut phân bổ xếp loại & chuyên cần, Area xu hướng rèn luyện và Nhịp cảm xúc.
- **Tuần học & Sao lưu (Backup / Restore):** Cài đặt **Từ ngày → Đến ngày** để tự động tính tổng số tuần & tuần hiện tại, chốt tuần và lưu bản sao lưu trọn bộ điểm lên tab `LuuTruTuan` (có tùy chọn reset điểm sang tuần mới), xem lại/xuất Excel từng tuần, khôi phục (Restore) an toàn có tự động backup trước khi ghi đè, và tải Backup toàn hệ thống `.JSON` về máy.
- **Tổ & Chức vụ (Kéo thả):** Kéo thả trực tiếp học sinh để gán vào **Ban cán sự cấp lớp** (`Lớp trưởng`, `Lớp phó học tập`, `Lớp phó lao động`, `Lớp phó văn thể mỹ`, `Bí thư Chi đoàn`, `Thủ quỹ`) và chia vào **Tổ 1 → Tổ 6** cùng 2 vị trí **Tổ trưởng / Tổ phó** (hỗ trợ cả chạm để chọn trên điện thoại).
- **Sơ đồ lớp học (Tự setup kéo thả):** Tùy chỉnh số dãy, số bàn/dãy, số HS/bàn (mặc định 4 dãy × 6 bàn × 2 HS = 48 chỗ), kéo thả xếp chỗ & tự động hoán đổi vị trí, tự xếp theo tổ hoặc ngẫu nhiên, đảo góc nhìn GV/HS, hiển thị trạng thái vắng hôm nay và hỗ trợ in sơ đồ.
- **Góp ý & Cảm xúc HS:** Theo dõi biểu đồ cảm xúc trong ngày (*Rất vui → Mệt mỏi*), đọc hòm thư **Điều em muốn nói** (tôn trọng trạng thái ẩn danh), lọc theo chủ đề và gửi lời hồi âm riêng cho học sinh.
- **Điểm danh, Chấm điểm tức thì (`+1`/`-1`), Nhật ký & Hoàn tác, Phản hồi PHHS, Bảng tin, Cấu hình.**

### 2. Ban cán sự lớp & Ban cán sự tổ — Đăng nhập riêng, phân quyền chặt chẽ
- Chọn tab **Ban cán sự** tại màn hình đăng nhập → chọn tên mình (có hiển thị chức vụ & phạm vi quản lý) → nhập **Mã PIN 4 số** cá nhân.
- **Lớp trưởng, Lớp phó (Học tập / Lao động / Văn thể mỹ), Bí thư Chi đoàn, Thủ quỹ** (*Phạm vi: Cả lớp*):
  - Quản lý điểm danh hôm nay, chấm điểm `+1`/`-1`, ghi nhận vi phạm/khen thưởng, xem nhật ký và sắp xếp Sơ đồ lớp cho **cả lớp**.
  - Không thể xem hòm thư riêng tư của GVCN, không thể sửa cấu hình lớp, đổi cơ cấu tổ/chức vụ hay xóa học sinh.
- **Tổ trưởng, Tổ phó** (*Phạm vi: Chỉ tổ mình*):
  - Chỉ nhìn thấy và thao tác điểm danh, chấm điểm, xem nhật ký cho **đúng các bạn trong Tổ mình phụ trách** (được khóa chặt ở cả giao diện lẫn backend `Code.gs`).

### 3. Học sinh & Phụ huynh (HS / PHHS)
- Chọn tab **Học sinh / PHHS**, chọn tổ & tên học sinh, nhập **Mã PIN 4 số**.
- **Tab Kết quả Rèn luyện & PHHS:** Xem điểm rèn luyện, thứ hạng, nhật ký chi tiết, nhận xét GVCN, bảng tin lớp và gửi đơn xin phép/phản hồi PHHS.
- **Tab 💌 Điều em muốn nói & Cảm xúc:**
  - Chọn 1 trong 6 chủ đề (*Học tập, Bạn bè, Gia đình, Tâm lý và cảm xúc, Ý kiến đóng góp, Khác*), viết tâm sự, bật tùy chọn **Gửi ẩn danh** nếu muốn và gửi trực tiếp tới GVCN.
  - Check-in nhanh **😊 HÔM NAY EM THẾ NÀO?** với 5 biểu cảm (*Rất vui, Vui vẻ, Bình thường, Buồn, Mệt mỏi*) và lời nhắn tùy chọn.
