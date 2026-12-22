Tạo các phần lõi cho 1 modules ở phía nest
nest g module users
nest g service users --no-spec
nest g controller users --no-spec

frontend/src/
│
├── app/
│   │
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── dashboard/
│   │   ├── bookings/
│   │   ├── hotels/
│   │   ├── room-types/
│   │   ├── rooms/
│   │   ├── tours/
│   │   ├── schedules/
│   │   ├── staff/
│   │   └── profile/
│   │
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── dashboard/
│   └── ui/
│
├── features/
│   ├── users/
│   ├── bookings/
│   ├── hotels/
│   ├── rooms/
│   ├── tours/
│   ├── schedules/
│   └── staff/
│
├── services/
│   └── api/
│
├── types/
│
└── lib/



Dashboard tổng quan

Quản lý booking
- xem booking
- đối chiếu booking
- xác nhận
- đổi trạng thái
- check-in/check-out sau này

Quản lý khách sạn

Quản lý loại phòng

Quản lý phòng

Quản lý nhân viên

Quản lý tour

Quản lý lịch/lịch trình

Quản lý dữ liệu cần thiết cho vận hành

Báo cáo/thống kê về sau



Luồng hoạt động 
┌──────────────────────────────┐
│      NEXT.JS DASHBOARD       │
│        Frontend :3000        │
└──────────────┬───────────────┘
               │ HTTP / REST
               ▼
┌──────────────────────────────┐
│          NESTJS API          │
│         Backend :3001        │
└──────────────┬───────────────┘
               │ TypeORM
               ▼
┌──────────────────────────────┐
│            MySQL             │
│      hotel_booking_db        │
└──────────────────────────────┘

khung giao diện dashboard mẫu

┌──────────────────────────────────────────────┐
│ Sidebar │ Header                             │
│         ├────────────────────────────────────│
│         │                                    │
│         │           page content             │
│         │                                    │
└──────────────────────────────────────────────┘
mỗi lần viết layout 
/dashboard
/bookings
/hotels
/rooms
/staff

components/ui là nơi để
Button
Input
Select
Textarea
Modal
Dialog
Table
Badge
Card
Pagination
Dropdown
DatePicker

components/dashboard/ chứa các component thuộc khung dashboard
components/dashboard/
├── Sidebar.tsx
├── Header.tsx
├── UserMenu.tsx
├── Breadcrumb.tsx
└── DashboardShell.tsx

features nơi chứa các tính năng và nghiệp vụ xử lý
features/bookings/
├── components/
│   ├── BookingTable.tsx
│   ├── BookingFilters.tsx
│   ├── BookingStatusBadge.tsx
│   └── BookingDetailModal.tsx
│
├── hooks/
├── types.ts
└── utils.ts

features/hotels/
├── components/
│   ├── HotelTable.tsx
│   ├── HotelForm.tsx
│   └── HotelStatusBadge.tsx
└── ...

phần api Đây là phần cực kỳ quan trọng khi frontend bắt đầu có nhiều module.
services/api/
services/api/
├── client.ts
├── users.api.ts
├── hotels.api.ts
├── bookings.api.ts
├── rooms.api.ts
└── staff.api.ts

còn users.api.ts chỉ việc chịu trách nhiệm cho
getUsers()
getUser()
createUser()
updateUser()

và types/Chứa TypeScript type/interface dùng chung.
types/
├── user.ts
├── booking.ts
├── hotel.ts
├── room.ts
└── api.ts


và lib/ Chứa helper dùng chung nhưng không thuộc business module cụ thể.
lib/
├── format-date.ts
├── format-money.ts
├── cn.ts
└── constants.ts
không cần bận tâm điều này vì cái này để 1 nơi khác rồi việc của mìn xây dựng dashboard cho nhân viên và quản lý và admin để quản lý phòng khách sạn và tour các thứ khác thôi và phần backend api nữa là đủ ha ! Và xây dựng làm sao cho đơn giản nhát để sau này app bên phía khách hàng nó còn dễ dàng gọi api và kết nối và thậm chí truyền dữ liệu về phần database và hiển thị dữ liệu đó vào trong dashboard này là được bạn nha!
Website khách hàng
→ tìm khách sạn
→ tìm phòng
→ đặt phòng
→ checkout
→ thanh toán
→ giao diện chuyến đi cá nhân

Thiếu hỗ trợ Hủy một phần hóa đơn nhiều phòng (Partial Ticket Cancellation) và Trả phòng sớm (Early Checkout / Shortened Stay Refund):

Với hóa đơn đoàn nhiều phòng (VE001..VE004), chưa có API/UI cho phép khách hủy lẻ 1–2 vé (VD: hủy VE004, giữ VE001..VE003 và hoàn tiền một phần 03 đúng phần allocatedPayableAmount của VE004).
Khi khách đã CHECKED_IN (VD: đặt 4 đêm nhưng có việc đột xuất xin trả phòng sớm ở đêm thứ 2) hoặc vừa quá checkInAt nhưng gặp sự cố bất khả kháng: UI/API CancellationsService chặn cứng now >= checkInAt và chặn trạng thái CHECKED_IN. Dù Admin có API POST /payments/:bookingId/refund (payments.controller.ts), nhưng trên Frontend chưa có giao diện nào gọi API hoàn tiền linh hoạt này, và trang /approvals (approvals.service.ts) khi Quản lý duyệt đề xuất REFUND cũng chỉ đổi cột approval_requests.status = 'APPROVED' chứ chưa tự động kích hoạt lệnh hoàn tiền VNPay hay ghi nhận hoàn tiền.

Đơn đặt tại quầy / qua điện thoại (WALK_IN / PHONE) bị kẹt giữa luồng Thanh toán & Hủy đơn:

bookings.service.ts tạo đơn WALK_IN / PHONE ở trạng thái CONFIRMED nhưng không có bản ghi thu tiền trong payment_transactions cũng không ghi vào Folio.
Nếu khách gọi điện đặt (PHONE) rồi gọi lại báo hủy trước giờ đến: Lễ tân không hủy trực tiếp bằng updateStatus được (vì state machine chặn CONFIRMED -> CANCELLED), phải gửi sang CancellationsService như một đơn hoàn tiền VNPay với refundAmount = estimatedTotal (dù khách chưa hề trả tiền qua VNPay!).

Luồng Sửa đổi đơn sau thanh toán (Booking Amendments) bị đứt đoạn ở bước Thanh toán phụ thu & Hủy sửa đổi:

Backend booking-amendments.service.ts khi acceptAmendment có deltaVnd > 0 chỉ trả về { paymentPurpose: 'AMENDMENT_SURCHARGE', payableAmountVnd }, chưa tạo PaymentTransaction và URL thanh toán VNPay cho khoản phụ thu đó.
Ngược lại, khi PaymentFinalizerService nhận IPN AMENDMENT_SURCHARGE và bắn Outbox event 'amendment.surcharge_paid.v1', trong workers.service.ts chưa có case 'amendment.surcharge_paid.v1' để gọi commitAmendmentOnce()!
Nếu khách giảm số đêm/số phòng (deltaVnd < 0), chưa có nhánh tạo lệnh hoàn tiền phần chênh lệch giảm; và cũng chưa có API hủy yêu cầu sửa đổi (cancelAmendment) (trong khi đang có Amendment treo thì khách bị chặn không cho hủy đơn gốc bởi AMENDMENT_IN_PROGRESS), đồng thời Frontend chưa gắn UI cho