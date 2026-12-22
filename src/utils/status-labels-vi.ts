/**
 * Từ điển Việt hóa 100% nhãn trạng thái đơn đặt phòng, giao dịch thanh toán,
 * hoàn tiền, dịch vụ lưu trú và vai trò vận hành.
 * Tuyệt đối không hiển thị mã từ khóa tiếng Anh thô (PAYMENT_PENDING, PAYMENT_EXPIRED,
 * PAYMENT_FAILED, PAYMENT_REVIEW, REFUND_PENDING, UNKNOWN_RECONCILE...) ra giao diện.
 */

const BOOKING_STATUS_VI_MAP: Record<string, string> = {
  PAYMENT_PENDING: 'Chờ thanh toán (20 phút)',
  PAYMENT_FAILED: 'Đã gửi đơn • Chưa thanh toán',
  PAYMENT_EXPIRED: 'Hết hạn thanh toán',
  PAYMENT_REVIEW: 'Cần đối soát / Bồi hoàn',
  CANCELLATION_PENDING: 'Chờ xác nhận hủy',
  PENDING: 'Đã thanh toán • Chờ duyệt',
  CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đang lưu trú',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy bỏ',
  REJECTED: 'Đã từ chối',
  NO_SHOW: 'Vắng mặt (Đang giữ phòng)',
  CLOSED_NO_SHOW: 'Đã đóng vắng mặt',
  REFUND_PENDING: 'Đang chờ hoàn tiền',
  REFUNDED: 'Đã hoàn tiền',
  PAID_REQUIRES_REVIEW: 'Cần đối soát / Bồi hoàn',
  UNKNOWN_RECONCILE: 'Đang đối soát kết quả hoàn tiền',
};

const PAYMENT_STATUS_VI_MAP: Record<string, string> = {
  PENDING: 'Đang chờ thanh toán (20 phút)',
  PAYMENT_PENDING: 'Đang chờ thanh toán (20 phút)',
  PAID: 'Đã thanh toán thành công',
  FAILED: 'Đã gửi đơn • Chưa hoàn tất thanh toán',
  PAYMENT_FAILED: 'Đã gửi đơn • Chưa hoàn tất thanh toán',
  EXPIRED: 'Đã hết hạn thanh toán (20 phút)',
  PAYMENT_EXPIRED: 'Đã hết hạn thanh toán (20 phút)',
  PAID_REQUIRES_REVIEW: 'Đã thu • Cần đối soát bồi hoàn',
  PAYMENT_REVIEW: 'Cần đối soát / Bồi hoàn',
  REFUND_PENDING: 'Đang chờ hoàn tiền',
  REFUNDED: 'Đã hoàn tiền thành công',
  UNKNOWN_RECONCILE: 'Đang đối soát kết quả hoàn tiền',
  CANCELLED_UNPAID: 'Đã hủy bỏ (Chưa thanh toán)',
};

const SERVICE_REQUEST_STATUS_VI_MAP: Record<string, string> = {
  PENDING: 'Đang chờ lễ tân xác nhận',
  CONFIRMED: 'Sẵn sàng phục vụ',
  IN_PROGRESS: 'Đang phục vụ tại phòng',
  COMPLETED: 'Đã phục vụ hoàn tất',
  CANCELLED: 'Đã hủy bỏ',
  FAILED: 'Không thể thực hiện',
  PAYMENT_PENDING: 'Chờ thanh toán (20 phút)',
  PAYMENT_FAILED: 'Chưa hoàn tất thanh toán',
  PAYMENT_EXPIRED: 'Đã hết hạn thanh toán',
  AWAITING_RECEPTION_CONFIRMATION: 'Đã thanh toán • Chờ lễ tân xác nhận',
  READY_TO_SERVE: 'Sẵn sàng phục vụ',
};

const REFUND_PROVIDER_MODE_VI_MAP: Record<string, string> = {
  MOCK: 'Mô phỏng đối soát nội bộ',
  VNPAY_SANDBOX: 'Cổng hoàn tiền VNPay (Thử nghiệm)',
  VNPAY_LIVE: 'Cổng hoàn tiền VNPay trực tuyến',
  MANUAL_TEST: 'Đối soát chứng từ hoàn tiền thủ công',
};

const ROLE_VI_MAP: Record<string, string> = {
  ADMIN: 'Quản trị viên hệ thống',
  MANAGER: 'Quản lý khách sạn',
  RECEPTIONIST: 'Nhân viên lễ tân',
  EMPLOYEE: 'Nhân viên lễ tân',
  STAFF: 'Nhân viên khách sạn',
  HOUSEKEEPING: 'Nhân viên buồng phòng',
  CUSTOMER: 'Khách hàng',
  SYSTEM: 'Hệ thống tự động',
};

const BENEFIT_STATUS_VI_MAP: Record<string, string> = {
  PENDING_APPROVAL: 'Đang chờ phê duyệt',
  APPROVED: 'Đang khả dụng',
  SETTLED: 'Đã tất toán đầy đủ',
  REVOKED: 'Đã thu hồi do hủy đơn',
  EXPIRED: 'Đã hết hiệu lực',
  REQUESTED: 'Đã ghi nhận yêu cầu hoàn tiền',
  PROCESSING: 'Đang xử lý hoàn tiền',
  SIMULATED_SUCCEEDED: 'Đã hoàn tiền (Mô phỏng)',
  SANDBOX_ACCEPTED: 'VNPay đã tiếp nhận hoàn tiền',
  SANDBOX_SETTLED: 'Đã hoàn tiền qua VNPay',
  MANUAL_TEST_VERIFIED: 'Đã xác nhận hoàn tiền qua chứng từ',
  SUCCEEDED: 'Đã hoàn tiền thành công',
  FAILED: 'Hoàn tiền chưa thành công',
  UNKNOWN_RECONCILE: 'Đang chờ đối soát tự động khi mạng ổn định',
};

function sanitizeFallbackVi(raw: string | null | undefined, fallback: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return fallback;
  // Tuyệt đối không để lọt chuỗi ENUM_UPPER_SNAKE_CASE tiếng Anh ra màn hình
  if (/^[A-Z0-9_]+$/.test(clean)) {
    return fallback;
  }
  return clean;
}

export function translateBookingStatusVi(status?: string | null): string {
  if (!status) return 'Đang cập nhật';
  const key = String(status).trim().toUpperCase();
  return BOOKING_STATUS_VI_MAP[key] || sanitizeFallbackVi(status, 'Trạng thái xử lý khác');
}

export function translatePaymentStatusVi(status?: string | null): string {
  if (!status) return 'Chưa ghi nhận thanh toán';
  const key = String(status).trim().toUpperCase();
  return PAYMENT_STATUS_VI_MAP[key] || sanitizeFallbackVi(status, 'Đang cập nhật thanh toán');
}

export function translateServiceRequestStatusVi(status?: string | null): string {
  if (!status) return 'Đang chờ xử lý';
  const key = String(status).trim().toUpperCase();
  return SERVICE_REQUEST_STATUS_VI_MAP[key] || sanitizeFallbackVi(status, 'Đang xử lý dịch vụ');
}

export function translateRefundModeVi(mode?: string | null): string {
  if (!mode) return 'Đối soát tự động qua hệ thống';
  const key = String(mode).trim().toUpperCase();
  return REFUND_PROVIDER_MODE_VI_MAP[key] || 'Đối soát hoàn tiền tự động';
}

export function translateRoleVi(role?: string | null): string {
  if (!role) return 'Hệ thống';
  const key = String(role).trim().toUpperCase();
  return ROLE_VI_MAP[key] || sanitizeFallbackVi(role, 'Nhân sự vận hành');
}

export function translateBenefitStatusVi(status?: string | null): string {
  if (!status) return 'Đang xử lý';
  const key = String(status).trim().toUpperCase();
  return BENEFIT_STATUS_VI_MAP[key] || sanitizeFallbackVi(status, 'Đang đối soát');
}

const WORK_TASK_STATUS_VI_MAP: Record<string, string> = {
  OPEN: 'Mở mới',
  PENDING: 'Đang chờ tiếp nhận',
  ASSIGNED: 'Đã phân công',
  ACCEPTED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy bỏ',
  HANDED_OVER: 'Đã bàn giao',
};

export function translateWorkTaskStatusVi(status?: string | null): string {
  if (!status) return 'Đang mở';
  const key = String(status).trim().toUpperCase();
  return WORK_TASK_STATUS_VI_MAP[key] || sanitizeFallbackVi(status, 'Đang xử lý tác vụ');
}
